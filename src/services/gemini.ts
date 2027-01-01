import type { SharedStarterPrompt } from '@/constants/starterPrompts';
import { getLanguagePack, supportsRubyReadings } from '@/languages/registry';
import {
  clearCachedDesignedVoice,
  getDialectVoiceSpec,
  isGemini38TtsModel,
  resolveGeminiVoiceForLanguage,
  VOICE_DESIGN_TIMEOUT_MS,
} from '@/services/geminiVoices';
import {
  buildConversationHistoryContext,
  buildPenpalSystemInstruction,
  buildStarterGreetingPrompt,
  buildTerseReplyMomentumNote,
  GeminiMalformedResponseError,
  getLevelTurnReminder,
  getLocalStarterSchemaForLanguage,
  getTurnResponseSchemaForLanguage,
  type LearnerMemoryContext,
  type LocalStarterAngle,
  normalizeSegments,
  parseExpressionNotes,
  parseGeminiTurnResponse,
  parseLocalStarterResponse,
} from '@/services/penpalPrompt';
import type {
  GeminiTurnResponse,
  KeyPhrase,
  LanguageCode,
  LocalContextSnapshot,
  NativeLanguageCode,
  PenpalExpression,
  ProficiencyLevel,
  TurnMessage,
} from '@/types/penpal';
import {
  base64ToUint8Array,
  parseSampleRateFromMimeType,
  pcm16ToWavBytes,
} from '@/utils/audioWav';
import {
  buildAntiRepetitionPromptNote,
  detectPenpalReplyRepetition,
  type RepetitionDetectionResult,
} from '@/utils/replyRepetition';
import { getGeminiTtsFailoverModels } from '@/utils/syncMerge';
import { getVoiceCharacterCue } from '@/utils/voiceSelection';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;
const REWRITE_REQUEST_TIMEOUT_MS = 12_000;
const STARTER_GENERATION_TIMEOUT_MS = 7_500;
export const TTS_ATTEMPT_TIMEOUT_MS = 12_000;
export const TTS_TOTAL_DEADLINE_MS = 18_000;
const CHAT_MAX_OUTPUT_TOKENS = 2048;
const REWRITE_MAX_OUTPUT_TOKENS = 1024;
const CHAT_RETRY_DELAY_MS = 900;
const STICKY_TTS_TTL_MS = 10 * 60 * 1000;

const stickyTtsModelByLanguage = new Map<
  LanguageCode,
  { model: string; expiresAt: number }
>();

export function clearStickyTtsModel(language?: LanguageCode): void {
  if (language) {
    stickyTtsModelByLanguage.delete(language);
  } else {
    stickyTtsModelByLanguage.clear();
  }
}

interface GeminiErrorBody {
  error?: {
    message?: string;
    status?: string;
    code?: number;
  };
}

interface GeminiGenerateContentResponse {
  candidates?: {
    content?: {
      parts?: {
        text?: string;
        inlineData?: {
          mimeType?: string;
          data?: string;
        };
      }[];
    };
  }[];
  error?: GeminiErrorBody['error'];
}

interface CallGenerateContentOptions {
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
}

class GeminiApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
  }
}

function createAbortError(message = 'Request cancelled.'): Error {
  const err = new Error(message);
  err.name = 'AbortError';
  return err;
}

function isRetryableStatus(status: number): boolean {
  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

export function isGeminiTimeoutError(err: unknown): boolean {
  if (err instanceof GeminiApiError && err.status === 408) {
    return true;
  }
  if (err instanceof Error) {
    if (err.name === 'TimeoutError') return true;
    if (/timed out|took too long/i.test(err.message)) return true;
  }
  return false;
}

function isModelNotFoundError(status: number, err: unknown): boolean {
  if (status !== 404 || !(err instanceof Error)) {
    return false;
  }
  return /models\/|model\b.*\bnot found/i.test(err.message);
}

function sleepMs(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(createAbortError());
    };
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function raceWithAbortSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

function buildApiErrorMessage(status: number, body: GeminiErrorBody | null): string {
  const apiMessage = body?.error?.message;
  if (status === 400 && apiMessage?.toLowerCase().includes('api key')) {
    return 'Your Gemini API key looks invalid. Double-check it in Settings.';
  }
  if (status === 401 || status === 403) {
    return 'Gemini rejected the API key. Check your key permissions in Google AI Studio.';
  }
  if (status === 408) {
    return 'Gemini took too long to respond. Please try again.';
  }
  if (status === 429) {
    return 'Gemini rate limit reached. Wait a few seconds and try again.';
  }
  if (status === 503) {
    return 'Gemini is momentarily busy. Tap Listen again in a second.';
  }
  return apiMessage
    ? `Gemini error (${status}): ${apiMessage}`
    : `Gemini request failed with status ${status}.`;
}

async function callGenerateContent(
  apiKey: string,
  model: string,
  payload: Record<string, unknown>,
  options?: CallGenerateContentOptions,
): Promise<GeminiGenerateContentResponse> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiApiError(401, 'Add your Gemini API key in Settings to talk with your penpal.');
  }

  const timeoutMs = options?.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const maxRetries = options?.maxRetries ?? 1;
  const retryDelayMs = options?.retryDelayMs ?? CHAT_RETRY_DELAY_MS;
  const callerSignal = options?.signal;
  if (callerSignal?.aborted) {
    throw createAbortError();
  }

  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model.trim())}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (callerSignal?.aborted) {
      throw createAbortError();
    }
    if (attempt > 0) {
      await sleepMs(retryDelayMs, callerSignal);
    }

    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    let callerAborted = false;

    const onCallerAbort = () => {
      callerAborted = true;
      try {
        controller?.abort();
      } catch {
        // Ignore abort cleanup errors on older runtimes.
      }
    };

    if (callerSignal) {
      if (callerSignal.aborted) {
        throw createAbortError();
      }
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }

    const timer =
      controller && timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            try {
              controller.abort();
            } catch {
              // Ignore abort cleanup errors on older runtimes.
            }
          }, timeoutMs)
        : null;

    try {
      const response = await raceWithAbortSignal(
        fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body,
          ...(controller ? { signal: controller.signal } : {}),
        }),
        controller?.signal,
      );

      const data = (await raceWithAbortSignal(
        response.json().catch(() => null),
        controller?.signal,
      )) as GeminiGenerateContentResponse | null;
      if (!response.ok || !data) {
        const apiError = new GeminiApiError(
          response.status,
          buildApiErrorMessage(response.status, data),
        );
        if (attempt < maxRetries && isRetryableStatus(response.status)) {
          continue;
        }
        throw apiError;
      }
      return data;
    } catch (err) {
      if (callerAborted || callerSignal?.aborted) {
        throw createAbortError();
      }
      if (err instanceof GeminiApiError) {
        if (attempt < maxRetries && isRetryableStatus(err.status)) {
          continue;
        }
        throw err;
      }
      if (timedOut || isAbortError(err) || (err instanceof Error && err.name === 'TimeoutError')) {
        const timeoutErr = new GeminiApiError(
          408,
          'Gemini took too long to respond. Please try again.',
        );
        if (attempt < maxRetries) {
          continue;
        }
        throw timeoutErr;
      }
      if (attempt < maxRetries) {
        continue;
      }
      throw err;
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }
  }

  throw new GeminiApiError(503, 'Gemini is momentarily busy. Please try again.');
}

const VALID_REWRITE_MOODS = new Set<PenpalExpression>([
  'happy',
  'surprised',
  'talking',
  'confused',
]);

const REWRITE_SEGMENT_ARRAY_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      text: { type: 'STRING' },
      reading: { type: 'STRING', nullable: true },
    },
    required: ['text'],
  },
};

function getReplyRewriteSchemaForLanguage(language: LanguageCode): Record<string, unknown> {
  const needsSegments = supportsRubyReadings(language);
  return {
    type: 'OBJECT',
    properties: {
      penpalReplyText: { type: 'STRING' },
      ...(needsSegments ? { penpalReplySegments: REWRITE_SEGMENT_ARRAY_SCHEMA } : {}),
      penpalReplyMeaning: { type: 'STRING' },
      keyPhrases: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            text: { type: 'STRING' },
            ...(needsSegments ? { segments: REWRITE_SEGMENT_ARRAY_SCHEMA } : {}),
            meaning: { type: 'STRING' },
          },
          required: ['text', 'meaning'],
        },
      },
      expressionNotes: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            expression: { type: 'STRING' },
            ...(needsSegments ? { segments: REWRITE_SEGMENT_ARRAY_SCHEMA } : {}),
            kind: {
              type: 'STRING',
              enum: ['idiom', 'concept', 'dialect', 'slang', 'accent'],
            },
            literalMeaning: { type: 'STRING', nullable: true },
            explanation: { type: 'STRING' },
            everydayEquivalent: { type: 'STRING', nullable: true },
          },
          required: ['expression', 'kind', 'explanation'],
        },
      },
      penpalMood: {
        type: 'STRING',
        nullable: true,
        enum: ['happy', 'surprised', 'talking', 'confused'],
      },
    },
    required: needsSegments
      ? ['penpalReplyText', 'penpalReplySegments', 'penpalReplyMeaning', 'keyPhrases']
      : ['penpalReplyText', 'penpalReplyMeaning', 'keyPhrases'],
  };
}

function describeRepetitionForRewrite(detection: RepetitionDetectionResult): string {
  const snippet = detection.matchedSnippet ? ` ("${detection.matchedSnippet}")` : '';
  switch (detection.reason) {
    case 'internal_loop':
      return `it repeated the same line/phrase inside the reply itself${snippet}`;
    case 'duplicate_reply':
      return `it nearly duplicated one of your recent replies${snippet}`;
    case 'repeated_question':
      return `it asked the same follow-up question you already asked recently${snippet}`;
    case 'repeated_sentence':
      return `it reused a sentence from one of your earlier replies${snippet}`;
    case 'overused_phrase':
      return `it kept repeating an overused phrase/topic${snippet} across multiple turns`;
    default:
      return `it repeated earlier wording${snippet}`;
  }
}

function parseKeyPhrasesForRewrite(raw: unknown, language: LanguageCode): KeyPhrase[] {
  if (!Array.isArray(raw)) return [];
  const out: KeyPhrase[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
    const meaning = typeof candidate.meaning === 'string' ? candidate.meaning.trim() : '';
    if (!text || !meaning) continue;
    out.push({
      text,
      segments: normalizeSegments(candidate.segments, text, language),
      meaning,
    });
    if (out.length >= 3) break;
  }
  return out;
}

/**
 * Code-level anti-loop safeguard: if Gemini's generated `penpalReplyText` repeats an earlier
 * reply, question, sentence, or overused topic phrase (and the learner didn't ask to repeat),
 * runs ONE lightweight text-only rewrite pass at higher temperature (0.75) while preserving
 * the original verbatim transcription, recast, grammarTip, pronunciationCue, and fluency intact.
 */
async function maybeRewriteRepetitiveReply(params: {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  nativeLanguage?: NativeLanguageCode;
  history: TurnMessage[];
  historyText: string;
  systemInstruction: string;
  parsed: GeminiTurnResponse;
}): Promise<GeminiTurnResponse> {
  const detection = detectPenpalReplyRepetition(
    params.parsed.penpalReplyText,
    params.history,
    {
      learnerText: params.parsed.heardText,
      language: params.language,
    },
  );
  if (!detection.isRepetitive) {
    return params.parsed;
  }

  try {
    const rewriteReason = describeRepetitionForRewrite(detection);
    const rewriteResponse = await callGenerateContent(
      params.apiKey,
      params.model,
      {
        systemInstruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Recent conversation so far:\n${params.historyText}\n\nThe learner just said:\n"${params.parsed.heardText}"\n\nYour draft reply was flagged for repetition because ${rewriteReason}:\n"${params.parsed.penpalReplyText}"\n\nRewrite ONLY the penpal reply so it is 100% FRESH:\n- React directly to what the learner just said with completely different wording and a brand-new follow-up question.\n- Do NOT reuse "${detection.matchedSnippet ?? 'the repeated line'}" or any sentence/question/prop from your previous replies above.\n- Stay in your authentic voice/dialect and keep your reply strictly focused on the learner's topic.\n\n${getLevelTurnReminder(params.level, params.language, params.nativeLanguage)}`,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.75,
          maxOutputTokens: REWRITE_MAX_OUTPUT_TOKENS,
          responseMimeType: 'application/json',
          responseSchema: getReplyRewriteSchemaForLanguage(params.language),
        },
      },
      { timeoutMs: REWRITE_REQUEST_TIMEOUT_MS, maxRetries: 0 },
    );

    const rewriteTextPart = rewriteResponse.candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.text === 'string' && part.text.trim().length > 0,
    )?.text;
    if (!rewriteTextPart) {
      return params.parsed;
    }

    const trimmedJson = rewriteTextPart
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    const candidate = JSON.parse(trimmedJson) as Record<string, unknown>;
    const nextReplyText =
      typeof candidate.penpalReplyText === 'string' ? candidate.penpalReplyText.trim() : '';
    const nextReplyMeaning =
      typeof candidate.penpalReplyMeaning === 'string' ? candidate.penpalReplyMeaning.trim() : '';
    if (!nextReplyText || !nextReplyMeaning) {
      return params.parsed;
    }

    // Only accept the rewrite if it actually changed and isn't an internal self-loop
    if (nextReplyText === params.parsed.penpalReplyText) {
      return params.parsed;
    }
    const recheck = detectPenpalReplyRepetition(nextReplyText, [], {
      language: params.language,
    });
    if (recheck.reason === 'internal_loop') {
      return params.parsed;
    }

    const nextKeyPhrases = parseKeyPhrasesForRewrite(candidate.keyPhrases, params.language);
    const nextExpressionNotes = parseExpressionNotes(candidate.expressionNotes, params.language);
    const nextMood =
      typeof candidate.penpalMood === 'string' &&
      VALID_REWRITE_MOODS.has(candidate.penpalMood.trim().toLowerCase() as PenpalExpression)
        ? (candidate.penpalMood.trim().toLowerCase() as PenpalExpression)
        : params.parsed.penpalMood;

    return {
      ...params.parsed,
      penpalReplyText: nextReplyText,
      penpalReplySegments: normalizeSegments(
        candidate.penpalReplySegments,
        nextReplyText,
        params.language,
      ),
      penpalReplyMeaning: nextReplyMeaning,
      keyPhrases: nextKeyPhrases.length > 0 ? nextKeyPhrases : params.parsed.keyPhrases,
      ...(nextExpressionNotes ? { expressionNotes: nextExpressionNotes } : {}),
      ...(nextMood ? { penpalMood: nextMood } : {}),
    };
  } catch {
    // Never fail the learner's turn if the optional anti-loop rewrite times out or hiccups.
    return params.parsed;
  }
}

export interface SendVoiceTurnParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  history: TurnMessage[];
  audioBase64: string;
  audioMimeType: string;
  scenarioContext?: string;
  nativeLanguage?: NativeLanguageCode;
  learnerMemory?: LearnerMemoryContext;
}

export async function sendVoiceTurnToGemini(
  params: SendVoiceTurnParams,
): Promise<GeminiTurnResponse> {
  const historyText = buildConversationHistoryContext(params.history);
  const systemInstruction = buildPenpalSystemInstruction(
    params.language,
    params.level,
    params.scenarioContext,
    params.nativeLanguage,
    params.learnerMemory,
  );
  const responseSchema = getTurnResponseSchemaForLanguage(params.language);
  const antiRepeatNote = buildAntiRepetitionPromptNote(params.history);
  const terseMomentumNote = buildTerseReplyMomentumNote(params.history);

  const requestPayload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Recent conversation so far:\n${historyText}\n\nNow listen closely and critically to the learner's raw voice recording below. Transcribe VERBATIM what was actually spoken (do NOT autocorrect misspoken words, wrong particles, verb forms, tenses, gender, measure words, or grammar slips into the expected word, and never invent words from mumbling or noise). Keep their exact spoken words in "heardText", put any natural fix in "recast" with a brief friendly "grammarTip" if a grammar/word slip happened, actively listen for non-native accent habits (vowels, tones/pitch, consonant release, regional cadence) and give a concrete native-accent hint in "pronunciationCue" whenever a physical tweak would help them sound more local, be candid in "fluency", and reply in your natural voice/dialect while staying 100% focused on the learner's topic (directly address the exact meaning of what THEY just said, answer any question they asked, and ask a follow-up about THEIR topic — NEVER recite generic persona catchphrases/gimmicks or pivot back to your bio hobbies, signature foods/drinks, or greeting props unless they brought them up). If their spoken reply is very short or terse (e.g. just "yes/no", "good", or a few hesitant words), warmly carry the conversation forward with a quick relatable detail of your own and an easy A-or-B / pick-one follow-up question (or gently offer a fresh related angle if the thread feels tapped out).${terseMomentumNote ? `\n\n${terseMomentumNote}` : ''}${antiRepeatNote ? `\n\n${antiRepeatNote}` : ''}\n\n${getLevelTurnReminder(params.level, params.language, params.nativeLanguage)}`,
          },
          {
            inlineData: {
              mimeType: params.audioMimeType,
              data: params.audioBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
      responseSchema,
    },
  };

  let parsed: GeminiTurnResponse | null = null;
  for (let parseAttempt = 0; parseAttempt < 2; parseAttempt += 1) {
    const response = await callGenerateContent(params.apiKey, params.model, requestPayload, {
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
      maxRetries: parseAttempt === 0 ? 1 : 0,
    });

    const textPart = response.candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.text === 'string' && part.text.trim().length > 0,
    )?.text;

    if (!textPart) {
      if (parseAttempt === 0) continue;
      throw new GeminiMalformedResponseError();
    }

    try {
      parsed = parseGeminiTurnResponse(textPart, params.language);
      break;
    } catch (err) {
      if (err instanceof GeminiMalformedResponseError && parseAttempt === 0) {
        continue;
      }
      throw err;
    }
  }

  if (!parsed) {
    throw new GeminiMalformedResponseError();
  }

  return maybeRewriteRepetitiveReply({
    apiKey: params.apiKey,
    model: params.model,
    language: params.language,
    level: params.level,
    nativeLanguage: params.nativeLanguage,
    history: params.history,
    historyText,
    systemInstruction,
    parsed,
  });
}

export interface SendTextTurnParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  history: TurnMessage[];
  userText: string;
  scenarioContext?: string;
  nativeLanguage?: NativeLanguageCode;
  learnerMemory?: LearnerMemoryContext;
}

export async function sendTextTurnToGemini(
  params: SendTextTurnParams,
): Promise<GeminiTurnResponse> {
  const historyText = buildConversationHistoryContext(params.history);
  const systemInstruction = buildPenpalSystemInstruction(
    params.language,
    params.level,
    params.scenarioContext,
    params.nativeLanguage,
    params.learnerMemory,
  );
  const responseSchema = getTurnResponseSchemaForLanguage(params.language);
  const antiRepeatNote = buildAntiRepetitionPromptNote(params.history, params.userText);
  const terseMomentumNote = buildTerseReplyMomentumNote(params.history, params.userText);

  const requestPayload = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Recent conversation so far:\n${historyText}\n\nThe learner typed this message:\n"${params.userText}"\n\nKeep their exact message verbatim in "heardText" (with segments/readings), offer a gentle natural recast and a brief friendly "grammarTip" if there was a grammar or word-choice slip, reflect their organic fluency vibe (leave "pronunciationCue" null since this was typed), and reply warmly in your natural voice/dialect while staying 100% focused on the learner's topic (directly address the exact meaning of what THEY just said, answer any question they asked, and ask a follow-up about THEIR topic — NEVER recite generic persona catchphrases/gimmicks or pivot back to your bio hobbies, signature foods/drinks, or greeting props unless they brought them up).${terseMomentumNote ? `\n\n${terseMomentumNote}` : ''}${antiRepeatNote ? `\n\n${antiRepeatNote}` : ''}\n\n${getLevelTurnReminder(params.level, params.language, params.nativeLanguage)}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.45,
      maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
      responseSchema,
    },
  };

  let parsed: GeminiTurnResponse | null = null;
  for (let parseAttempt = 0; parseAttempt < 2; parseAttempt += 1) {
    const response = await callGenerateContent(params.apiKey, params.model, requestPayload, {
      timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
      maxRetries: parseAttempt === 0 ? 1 : 0,
    });

    const textPart = response.candidates?.[0]?.content?.parts?.find(
      (part) => typeof part.text === 'string' && part.text.trim().length > 0,
    )?.text;

    if (!textPart) {
      if (parseAttempt === 0) continue;
      throw new GeminiMalformedResponseError();
    }

    try {
      parsed = parseGeminiTurnResponse(textPart, params.language);
      break;
    } catch (err) {
      if (err instanceof GeminiMalformedResponseError && parseAttempt === 0) {
        continue;
      }
      throw err;
    }
  }

  if (!parsed) {
    throw new GeminiMalformedResponseError();
  }

  return maybeRewriteRepetitiveReply({
    apiKey: params.apiKey,
    model: params.model,
    language: params.language,
    level: params.level,
    nativeLanguage: params.nativeLanguage,
    history: params.history,
    historyText,
    systemInstruction,
    parsed,
  });
}

const TTS_CJK_KANA_HANGUL_REGEX =
  /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u{20000}-\u{2a6df}]/gu;
const TTS_CJK_LANGUAGES = new Set<LanguageCode>([
  'ja',
  'ja-TYO',
  'ja-OSA',
  'ja-KYU',
  'zh-TW',
  'zh-HEN',
  'yue',
  'zh-CL',
  'zh-LM',
  'zh-DJ',
]);

/**
 * Normalizes text before sending it to Gemini TTS so autoregressive TTS models see a crisp
 * end-of-utterance stop rather than dangling ellipses/dashes or bare phrases that trigger
 * hallucinated trailing narration (e.g. "...and is left to the reader's own interpretation.").
 */
export function prepareTtsText(text: string, language: LanguageCode): string {
  let cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  // Strip trailing dangling continuators that invite sentence completion by autoregressive TTS.
  cleaned = cleaned.replace(/(?:\.{2,}|[…⋯—–\-,;:、，；：])+$/u, '').trim();
  if (!cleaned) {
    return text.trim();
  }

  // Already ends with terminal sentence punctuation (optionally followed by closing quotes/brackets).
  if (/[.!?。！？][”"'’」』)\]]*$/u.test(cleaned)) {
    return cleaned;
  }

  const period = TTS_CJK_LANGUAGES.has(language) ? '。' : '.';
  return `${cleaned}${period}`;
}

/**
 * Conservative upper bound (seconds) for spoken TTS audio of `text`.
 * Gives plenty of headroom for slow/relaxed accents while catching multi-second hallucinated
 * trailing phrases tacked onto the end of a clip.
 */
export function estimateMaxExpectedTtsSeconds(
  text: string,
  _language: LanguageCode,
  slow: boolean,
): number {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const cjkMatches = cleaned.match(TTS_CJK_KANA_HANGUL_REGEX);
  const cjkChars = cjkMatches ? cjkMatches.length : 0;
  const latinChars = cleaned.replace(TTS_CJK_KANA_HANGUL_REGEX, '').trim().length;

  const baseBufferSec = slow ? 2.2 : 1.7;
  const perCjkSec = slow ? 0.42 : 0.32;
  const perLatinSec = slow ? 0.135 : 0.1;
  const minCeilingSec = slow ? 3.4 : 2.8;

  return Math.max(
    minCeilingSec,
    baseBufferSec + cjkChars * perCjkSec + latinChars * perLatinSec,
  );
}

function decodeTtsAudioResponse(response: GeminiGenerateContentResponse): {
  wavBytes: Uint8Array;
  durationSec: number;
} | null {
  const audioPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.inlineData?.data === 'string',
  )?.inlineData;

  if (!audioPart?.data) {
    return null;
  }

  const rawBytes = base64ToUint8Array(audioPart.data);
  const mimeType = (audioPart.mimeType ?? 'audio/pcm;rate=24000').toLowerCase();
  const sampleRate = parseSampleRateFromMimeType(audioPart.mimeType);

  if (mimeType.includes('wav') || mimeType.includes('mpeg') || mimeType.includes('mp3')) {
    const pcmEstBytes = mimeType.includes('wav')
      ? Math.max(0, rawBytes.byteLength - 44)
      : rawBytes.byteLength;
    return {
      wavBytes: rawBytes,
      durationSec: mimeType.includes('wav') ? pcmEstBytes / (sampleRate * 2) : 0,
    };
  }

  const durationSec = rawBytes.byteLength / (sampleRate * 2);
  return {
    wavBytes: pcm16ToWavBytes(rawBytes, sampleRate, 1, 16),
    durationSec,
  };
}

export interface SynthesizeSpeechParams {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  text: string;
  slow?: boolean;
  onStageChange?: (stage: 'designing_voice' | 'generating') => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function resolveLegacyPrebuiltVoiceName(
  candidateVoiceName: string,
  fallbackPrebuiltVoiceName: string,
): string {
  // Gemini 3.8 designed voice IDs ("voice_...") and extended regional IDs ("yue-hk-concierge-1")
  // are only recognized by Gemini 3.8 TTS; fall back to standard prebuilt voices on non-3.8 models.
  if (candidateVoiceName.startsWith('voice_') || candidateVoiceName.includes('-')) {
    return fallbackPrebuiltVoiceName;
  }
  return candidateVoiceName || fallbackPrebuiltVoiceName;
}

/**
 * Generates natural spoken audio via Gemini TTS using authentic regional & designed dialect voices.
 * On Gemini 3.8 TTS, keeps verbatim text separate from `speechMetadata.style` so regional prosody
 * stays natural and instructions are never spoken aloud.
 *
 * Enforces a per-attempt timeout (`TTS_ATTEMPT_TIMEOUT_MS = 12_000ms`) AND a hard total deadline
 * across failover passes (`TTS_TOTAL_DEADLINE_MS = 18_000ms`, overridable via `timeoutMs`) plus
 * immediate caller `AbortSignal` short-circuiting so Listen never hangs.
 */
export async function synthesizePenpalSpeech(
  params: SynthesizeSpeechParams,
): Promise<Uint8Array> {
  if (params.signal?.aborted) {
    throw createAbortError();
  }

  const hasCustomTimeout =
    typeof params.timeoutMs === 'number' &&
    Number.isFinite(params.timeoutMs) &&
    params.timeoutMs > 0;
  const totalDeadlineMs = hasCustomTimeout ? params.timeoutMs! : TTS_TOTAL_DEADLINE_MS;
  const perAttemptTimeoutMs = Math.min(TTS_ATTEMPT_TIMEOUT_MS, totalDeadlineMs);
  const customDeadlineStart = hasCustomTimeout ? Date.now() + totalDeadlineMs : null;

  const pack = getLanguagePack(params.language);
  const voiceTimeoutMs = hasCustomTimeout
    ? Math.min(VOICE_DESIGN_TIMEOUT_MS, totalDeadlineMs)
    : VOICE_DESIGN_TIMEOUT_MS;
  const resolvedVoice = await resolveGeminiVoiceForLanguage(
    {
      apiKey: params.apiKey,
      ttsModel: params.ttsModel,
      language: params.language,
      fallbackVoiceName: pack.profile.geminiVoiceName,
      slow: params.slow,
      gender: pack.profile.gender,
      onDesigningVoice: () => params.onStageChange?.('designing_voice'),
    },
    {
      signal: params.signal,
      timeoutMs: voiceTimeoutMs,
    },
  );
  if (params.signal?.aborted) {
    throw createAbortError();
  }
  params.onStageChange?.('generating');

  const synthesisDeadline = customDeadlineStart ?? Date.now() + totalDeadlineMs;
  const getAttemptTimeoutMs = (): number => {
    const remainingMs = synthesisDeadline - Date.now();
    if (remainingMs <= 0) return 0;
    return Math.min(perAttemptTimeoutMs, remainingMs);
  };

  const ttsText = prepareTtsText(params.text, params.language);

  const buildPayload = (
    model: string,
    voiceName: string,
    includeLegacyLanguageCode = true,
    seedOverride?: number,
  ): Record<string, unknown> => {
    if (isGemini38TtsModel(model)) {
      return {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: ttsText,
                speechMetadata: {
                  style: resolvedVoice.deliveryStyle,
                },
              },
            ],
          },
        ],
        generationConfig: {
          seed: seedOverride ?? resolvedVoice.voiceSeed,
          responseModalities: ['AUDIO'],
          speechConfig: {
            languageCode: resolvedVoice.languageCode,
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      };
    }

    const legacyVoiceName = resolveLegacyPrebuiltVoiceName(
      voiceName,
      pack.profile.geminiVoiceName,
    );
    const dialectCue = pack.ttsDialectCue || `natural ${pack.profile.languageLabel}`;
    const voiceCharacter = getVoiceCharacterCue(pack.profile.gender);
    const explicitDialectGuard =
      params.language === 'yue'
        ? ' Strictly speak authentic Hong Kong Cantonese (粵語, yue-HK) — never Mandarin.'
        : '';
    const localeHint = resolvedVoice.languageCode ? ` (${resolvedVoice.languageCode})` : '';
    const pacePrompt = params.slow
      ? `Speak ONLY the exact text below verbatim (do not add any extra words) as ${voiceCharacter} at a slightly slower, relaxed pace in ${dialectCue}${localeHint}.${explicitDialectGuard}`
      : `Speak ONLY the exact text below verbatim (do not add any extra words) warmly and naturally as ${voiceCharacter} in ${dialectCue}${localeHint}.${explicitDialectGuard}`;

    return {
      contents: [
        {
          parts: [
            {
              text: `${pacePrompt}\n${ttsText}`,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          ...(includeLegacyLanguageCode && resolvedVoice.languageCode
            ? { languageCode: resolvedVoice.languageCode }
            : {}),
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: legacyVoiceName,
            },
          },
        },
      },
    };
  };

  // Keep a per-language sticky TTS model so a transient 429 in one language never downgrades
  // other languages, while keeping each penpal's timbre steady across consecutive taps.
  const baseCandidates = getGeminiTtsFailoverModels(params.ttsModel);
  const stickyEntry = stickyTtsModelByLanguage.get(params.language);
  const now = Date.now();
  if (stickyEntry && stickyEntry.expiresAt <= now) {
    stickyTtsModelByLanguage.delete(params.language);
  }
  const activeStickyModel =
    stickyEntry && stickyEntry.expiresAt > now && baseCandidates.includes(stickyEntry.model)
      ? stickyEntry.model
      : null;
  const candidateModels = activeStickyModel
    ? [activeStickyModel, ...baseCandidates.filter((m) => m !== activeStickyModel)]
    : baseCandidates;

  let activeVoiceName = resolvedVoice.voiceName;
  let clearedDesignedVoice = false;
  let response: GeminiGenerateContentResponse | null = null;
  let succeededModel = candidateModels[0] ?? params.ttsModel;
  let succeededVoiceName = activeVoiceName;
  let lastError: unknown = null;

  for (let pass = 0; pass < 2 && !response; pass += 1) {
    if (params.signal?.aborted) {
      throw createAbortError();
    }
    if (pass > 0) {
      const remainingBeforePass = synthesisDeadline - Date.now();
      if (remainingBeforePass <= 1_250) {
        break;
      }
      await sleepMs(1100, params.signal);
      if (params.signal?.aborted) {
        throw createAbortError();
      }
    }

    for (const candidateModel of candidateModels) {
      if (params.signal?.aborted) {
        throw createAbortError();
      }

      const attemptTimeoutMs = getAttemptTimeoutMs();
      if (attemptTimeoutMs <= 0) {
        if (!lastError) {
          lastError = new GeminiApiError(
            408,
            'Gemini took too long to respond. Please try again.',
          );
        }
        break;
      }

      const candidateIs38 = isGemini38TtsModel(candidateModel);
      const voiceForCandidate =
        candidateIs38 && !resolvedVoice.isGemini38
          ? getDialectVoiceSpec(params.language).regionalVoiceId || activeVoiceName
          : activeVoiceName;
      try {
        response = await callGenerateContent(
          params.apiKey,
          candidateModel,
          buildPayload(candidateModel, voiceForCandidate),
          { timeoutMs: attemptTimeoutMs, maxRetries: 0, signal: params.signal },
        );
        succeededModel = candidateModel;
        succeededVoiceName = voiceForCandidate;
        stickyTtsModelByLanguage.set(params.language, {
          model: candidateModel,
          expiresAt: Date.now() + STICKY_TTS_TTL_MS,
        });
        break;
      } catch (err) {
        if (params.signal?.aborted || isAbortError(err)) {
          throw createAbortError();
        }
        lastError = err;
        const status = err instanceof GeminiApiError ? err.status : 0;

        // If a cached designed voice for THIS language expired or belonged to another API key
        // (400/404), clear only this language's cache entry and immediately retry with its
        // regional Gemini voice without touching any other language.
        if (
          candidateIs38 &&
          resolvedVoice.isDesignedVoice &&
          !clearedDesignedVoice &&
          activeVoiceName === resolvedVoice.voiceName &&
          (status === 400 || status === 404) &&
          !isModelNotFoundError(status, err)
        ) {
          clearedDesignedVoice = true;
          await clearCachedDesignedVoice(params.language).catch(() => {});
          if (params.signal?.aborted) {
            throw createAbortError();
          }
          activeVoiceName = resolvedVoice.regionalVoiceId || pack.profile.geminiVoiceName;
          const retryTimeoutMs = getAttemptTimeoutMs();
          if (retryTimeoutMs <= 0) {
            break;
          }
          try {
            response = await callGenerateContent(
              params.apiKey,
              candidateModel,
              buildPayload(candidateModel, activeVoiceName),
              { timeoutMs: retryTimeoutMs, maxRetries: 0, signal: params.signal },
            );
            succeededModel = candidateModel;
            succeededVoiceName = activeVoiceName;
            stickyTtsModelByLanguage.set(params.language, {
              model: candidateModel,
              expiresAt: Date.now() + STICKY_TTS_TTL_MS,
            });
            break;
          } catch (retryErr) {
            if (params.signal?.aborted || isAbortError(retryErr)) {
              throw createAbortError();
            }
            lastError = retryErr;
            const retryStatus = retryErr instanceof GeminiApiError ? retryErr.status : 0;
            if (synthesisDeadline - Date.now() <= 0) {
              break;
            }
            if (isRetryableStatus(retryStatus) || retryStatus === 404 || retryStatus === 0) {
              continue;
            }
            throw retryErr;
          }
        }

        // If a legacy non-3.8 TTS model rejects `speechConfig.languageCode` with HTTP 400,
        // retry that candidate once without `languageCode` while keeping the explicit dialect prompt.
        if (
          !candidateIs38 &&
          status === 400 &&
          resolvedVoice.languageCode &&
          !(err instanceof Error && err.message.toLowerCase().includes('api key'))
        ) {
          const retryTimeoutMs = getAttemptTimeoutMs();
          if (retryTimeoutMs <= 0) {
            break;
          }
          try {
            response = await callGenerateContent(
              params.apiKey,
              candidateModel,
              buildPayload(candidateModel, activeVoiceName, false),
              { timeoutMs: retryTimeoutMs, maxRetries: 0, signal: params.signal },
            );
            stickyTtsModelByLanguage.set(params.language, {
              model: candidateModel,
              expiresAt: Date.now() + STICKY_TTS_TTL_MS,
            });
            break;
          } catch (legacyRetryErr) {
            if (params.signal?.aborted || isAbortError(legacyRetryErr)) {
              throw createAbortError();
            }
            lastError = legacyRetryErr;
            const retryStatus =
              legacyRetryErr instanceof GeminiApiError ? legacyRetryErr.status : 0;
            if (synthesisDeadline - Date.now() <= 0) {
              break;
            }
            if (isRetryableStatus(retryStatus) || retryStatus === 404 || retryStatus === 0) {
              continue;
            }
            throw legacyRetryErr;
          }
        }

        if (synthesisDeadline - Date.now() <= 0) {
          break;
        }

        // Fail over to the next Gemini TTS model on transient rate-limit / timeout / high-demand
        // / network errors or if a custom model name isn't found (404).
        if (isRetryableStatus(status) || status === 404 || status === 0) {
          continue;
        }

        // Auth/config errors (401/403/invalid key) won't improve with failover or retries.
        throw err;
      }
    }

    if (synthesisDeadline - Date.now() <= 0) {
      break;
    }
  }

  if (params.signal?.aborted) {
    throw createAbortError();
  }

  if (!response) {
    if (lastError instanceof Error) {
      throw lastError;
    }
    if (synthesisDeadline - Date.now() <= 0) {
      throw new GeminiApiError(408, 'Gemini took too long to respond. Please try again.');
    }
    throw new Error('Gemini voice is temporarily unavailable. Tap Listen to try again.');
  }

  const primaryDecoded = decodeTtsAudioResponse(response);
  if (!primaryDecoded) {
    throw new Error('Gemini TTS did not return audio data.');
  }

  // Tail-hallucination guard: if Gemini TTS returned audio substantially longer than the text
  // warrants (e.g. tacked on hallucinated narration like "...and is left to the reader's own
  // interpretation."), retry ONCE with a shifted seed on the same voice and keep the shorter clip.
  const maxExpectedSec = estimateMaxExpectedTtsSeconds(
    ttsText,
    params.language,
    Boolean(params.slow),
  );
  const retryBudgetMs = getAttemptTimeoutMs();
  if (
    primaryDecoded.durationSec > maxExpectedSec &&
    isGemini38TtsModel(succeededModel) &&
    retryBudgetMs >= 3_000 &&
    !params.signal?.aborted
  ) {
    try {
      const altSeed = ((resolvedVoice.voiceSeed + 97) % 2_000_000_000) + 1;
      const retryResponse = await callGenerateContent(
        params.apiKey,
        succeededModel,
        buildPayload(succeededModel, succeededVoiceName, true, altSeed),
        { timeoutMs: retryBudgetMs, maxRetries: 0, signal: params.signal },
      );
      const retryDecoded = decodeTtsAudioResponse(retryResponse);
      if (
        retryDecoded &&
        retryDecoded.durationSec >= 0.25 &&
        retryDecoded.durationSec < primaryDecoded.durationSec
      ) {
        return retryDecoded.wavBytes;
      }
    } catch {
      // Keep the primary clip safely if the optional tail-hallucination retry hiccups.
    }
  }

  return primaryDecoded.wavBytes;
}

export interface GenerateStarterGreetingParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  localContext?: LocalContextSnapshot | null;
  nativeLanguage?: NativeLanguageCode;
  excludeTexts?: readonly string[];
  starterPrompt?: SharedStarterPrompt;
  angle?: LocalStarterAngle;
}

export async function generateStarterGreetingWithGemini(
  params: GenerateStarterGreetingParams,
): Promise<Omit<TurnMessage, 'id' | 'createdAt'> | null> {
  if (!params.apiKey.trim()) {
    return null;
  }

  const prompt = buildStarterGreetingPrompt({
    language: params.language,
    level: params.level,
    localContext: params.localContext,
    nativeLanguage: params.nativeLanguage,
    excludeTexts: params.excludeTexts,
    starterPrompt: params.starterPrompt,
    angle: params.angle,
  });

  const response = await callGenerateContent(
    params.apiKey,
    params.model,
    {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 768,
        responseMimeType: 'application/json',
        responseSchema: getLocalStarterSchemaForLanguage(params.language),
      },
    },
    { timeoutMs: STARTER_GENERATION_TIMEOUT_MS, maxRetries: 0 },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;
  if (!textPart) {
    return null;
  }

  return parseLocalStarterResponse(textPart, params.language);
}

export interface GenerateLocalStarterParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  localContext: LocalContextSnapshot;
  nativeLanguage?: NativeLanguageCode;
  excludeTexts?: readonly string[];
  starterPrompt?: SharedStarterPrompt;
  angle?: LocalStarterAngle;
}

export async function generateLocalStarterGreetingWithGemini(
  params: GenerateLocalStarterParams,
): Promise<Omit<TurnMessage, 'id' | 'createdAt'> | null> {
  if (!params.apiKey.trim() || !params.localContext?.city?.trim()) {
    return null;
  }
  return generateStarterGreetingWithGemini(params);
}

export async function testGeminiConnection(apiKey: string, model: string): Promise<string> {
  const response = await callGenerateContent(
    apiKey,
    model,
    {
      contents: [
        {
          parts: [{ text: 'Reply with only the single word: OK' }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 64,
        temperature: 0,
      },
    },
    { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 1 },
  );

  const reply = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return reply || 'Connected';
}
