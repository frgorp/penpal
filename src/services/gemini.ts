import { getLanguagePack } from '@/languages/registry';
import {
  clearCachedDesignedVoice,
  getDialectVoiceSpec,
  isGemini38TtsModel,
  resolveGeminiVoiceForLanguage,
} from '@/services/geminiVoices';
import {
  buildConversationHistoryContext,
  buildPenpalSystemInstruction,
  getLevelTurnReminder,
  getTurnResponseSchemaForLanguage,
  type LearnerMemoryContext,
  parseGeminiTurnResponse,
} from '@/services/penpalPrompt';
import type {
  GeminiTurnResponse,
  LanguageCode,
  NativeLanguageCode,
  ProficiencyLevel,
  TurnMessage,
} from '@/types/penpal';
import {
  base64ToUint8Array,
  parseSampleRateFromMimeType,
  pcm16ToWavBytes,
} from '@/utils/audioWav';
import { getGeminiTtsFailoverModels } from '@/utils/syncMerge';
import { getVoiceCharacterCue } from '@/utils/voiceSelection';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_REQUEST_TIMEOUT_MS = 20_000;
const CHAT_MAX_OUTPUT_TOKENS = 2048;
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
}

class GeminiApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
  }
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

function isAbortError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === 'AbortError' || err.name === 'TimeoutError')
  );
}

function isModelNotFoundError(status: number, err: unknown): boolean {
  if (status !== 404 || !(err instanceof Error)) {
    return false;
  }
  return /models\/|model\b.*\bnot found/i.test(err.message);
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model.trim())}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const body = JSON.stringify(payload);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (attempt > 0) {
      await sleepMs(retryDelayMs);
    }

    const controller =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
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
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body,
        ...(controller ? { signal: controller.signal } : {}),
      });

      const data = (await response.json().catch(() => null)) as
        | GeminiGenerateContentResponse
        | null;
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
      if (err instanceof GeminiApiError) {
        if (attempt < maxRetries && isRetryableStatus(err.status)) {
          continue;
        }
        throw err;
      }
      if (timedOut || isAbortError(err)) {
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
    }
  }

  throw new GeminiApiError(503, 'Gemini is momentarily busy. Please try again.');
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

  const response = await callGenerateContent(
    params.apiKey,
    params.model,
    {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Recent conversation so far:\n${historyText}\n\nNow listen closely and critically to the learner's raw voice recording below. Transcribe VERBATIM what was actually spoken (do NOT autocorrect misspoken words, wrong particles, verb forms, tenses, gender, measure words, or grammar slips into the expected word, and never invent words from mumbling or noise). Keep their exact spoken words in "heardText", put any natural fix in "recast" with a brief friendly "grammarTip" if a grammar/word slip happened, actively listen for non-native accent habits (vowels, tones/pitch, consonant release, regional cadence) and give a concrete native-accent hint in "pronunciationCue" whenever a physical tweak would help them sound more local, be candid in "fluency", and reply in character.\n\n${getLevelTurnReminder(params.level, params.language, params.nativeLanguage)}`,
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
    },
    { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 1 },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

  if (!textPart) {
    throw new Error('Gemini did not return a text response for your voice message.');
  }

  return parseGeminiTurnResponse(textPart, params.language);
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

  const response = await callGenerateContent(
    params.apiKey,
    params.model,
    {
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Recent conversation so far:\n${historyText}\n\nThe learner typed this message:\n"${params.userText}"\n\nKeep their exact message verbatim in "heardText" (with segments/readings), offer a gentle natural recast and a brief friendly "grammarTip" if there was a grammar or word-choice slip, reflect their organic fluency vibe (leave "pronunciationCue" null since this was typed), and reply warmly in character.\n\n${getLevelTurnReminder(params.level, params.language, params.nativeLanguage)}`,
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
    },
    { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 1 },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

  if (!textPart) {
    throw new Error('Gemini did not return a response.');
  }

  return parseGeminiTurnResponse(textPart, params.language);
}

export interface SynthesizeSpeechParams {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  text: string;
  slow?: boolean;
  onStageChange?: (stage: 'designing_voice' | 'generating') => void;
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
 */
export async function synthesizePenpalSpeech(
  params: SynthesizeSpeechParams,
): Promise<Uint8Array> {
  const pack = getLanguagePack(params.language);
  const resolvedVoice = await resolveGeminiVoiceForLanguage({
    apiKey: params.apiKey,
    ttsModel: params.ttsModel,
    language: params.language,
    fallbackVoiceName: pack.profile.geminiVoiceName,
    slow: params.slow,
    gender: pack.profile.gender,
    onDesigningVoice: () => params.onStageChange?.('designing_voice'),
  });
  params.onStageChange?.('generating');

  const buildPayload = (
    model: string,
    voiceName: string,
    includeLegacyLanguageCode = true,
  ): Record<string, unknown> => {
    if (isGemini38TtsModel(model)) {
      return {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: params.text,
                speechMetadata: {
                  style: resolvedVoice.deliveryStyle,
                },
              },
            ],
          },
        ],
        generationConfig: {
          seed: resolvedVoice.voiceSeed,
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
      ? `Speak clearly and gently as ${voiceCharacter} at a slightly slower, relaxed pace in ${dialectCue}${localeHint}.${explicitDialectGuard}`
      : `Speak warmly and naturally as ${voiceCharacter} in ${dialectCue}${localeHint}.${explicitDialectGuard}`;

    return {
      contents: [
        {
          parts: [
            {
              text: `${pacePrompt}\n${params.text}`,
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
  let lastError: unknown = null;

  for (let pass = 0; pass < 2 && !response; pass += 1) {
    if (pass > 0) {
      await sleepMs(1100);
    }

    for (const candidateModel of candidateModels) {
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
          { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 0 },
        );
        stickyTtsModelByLanguage.set(params.language, {
          model: candidateModel,
          expiresAt: Date.now() + STICKY_TTS_TTL_MS,
        });
        break;
      } catch (err) {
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
          activeVoiceName = resolvedVoice.regionalVoiceId || pack.profile.geminiVoiceName;
          try {
            response = await callGenerateContent(
              params.apiKey,
              candidateModel,
              buildPayload(candidateModel, activeVoiceName),
              { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 0 },
            );
            stickyTtsModelByLanguage.set(params.language, {
              model: candidateModel,
              expiresAt: Date.now() + STICKY_TTS_TTL_MS,
            });
            break;
          } catch (retryErr) {
            lastError = retryErr;
            const retryStatus = retryErr instanceof GeminiApiError ? retryErr.status : 0;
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
          try {
            response = await callGenerateContent(
              params.apiKey,
              candidateModel,
              buildPayload(candidateModel, activeVoiceName, false),
              { timeoutMs: DEFAULT_REQUEST_TIMEOUT_MS, maxRetries: 0 },
            );
            stickyTtsModelByLanguage.set(params.language, {
              model: candidateModel,
              expiresAt: Date.now() + STICKY_TTS_TTL_MS,
            });
            break;
          } catch (legacyRetryErr) {
            lastError = legacyRetryErr;
            const retryStatus =
              legacyRetryErr instanceof GeminiApiError ? legacyRetryErr.status : 0;
            if (isRetryableStatus(retryStatus) || retryStatus === 404 || retryStatus === 0) {
              continue;
            }
            throw legacyRetryErr;
          }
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
  }

  if (!response) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Gemini voice is temporarily unavailable. Tap Listen to try again.');
  }

  const audioPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.inlineData?.data === 'string',
  )?.inlineData;

  if (!audioPart?.data) {
    throw new Error('Gemini TTS did not return audio data.');
  }

  const rawBytes = base64ToUint8Array(audioPart.data);
  const mimeType = (audioPart.mimeType ?? 'audio/pcm;rate=24000').toLowerCase();

  // If Gemini already returned WAV or MP3 bytes, pass through directly; otherwise wrap PCM in WAV.
  if (mimeType.includes('wav') || mimeType.includes('mpeg') || mimeType.includes('mp3')) {
    return rawBytes;
  }

  const sampleRate = parseSampleRateFromMimeType(audioPart.mimeType);
  return pcm16ToWavBytes(rawBytes, sampleRate, 1, 16);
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
