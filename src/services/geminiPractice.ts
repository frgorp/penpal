import {
  type BlindAudioTranscript,
  buildBlindAudioTranscriptPrompt,
  buildEchoCoachFromTranscriptPrompt,
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  buildReplySparksPrompt,
  GEMINI_BLIND_TRANSCRIPT_SCHEMA,
  GEMINI_ECHO_COACH_SCHEMA,
  GEMINI_LEVEL_CHECK_SCHEMA,
  GEMINI_REPLY_SPARKS_SCHEMA,
  type LevelCheckSampleInput,
  parseBlindAudioTranscript,
  parseEchoCoachResponse,
  parseLevelCheckResponse,
  parseReplySparksResponse,
} from '@/services/practicePrompt';
import type {
  EchoCoachResponse,
  LanguageCode,
  LevelCheckAssessment,
  LevelCheckPrompt,
  NativeLanguageCode,
  ProficiencyLevel,
  ReplySpark,
  TurnMessage,
} from '@/types/penpal';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const PRACTICE_REQUEST_TIMEOUT_MS = 20_000;
const PRACTICE_RETRY_DELAY_MS = 850;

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
      }[];
    };
  }[];
  error?: GeminiErrorBody['error'];
}

interface CallPracticeGeminiOptions {
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
}

class PracticeGeminiApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'PracticeGeminiApiError';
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

function isAuthOrKeyError(err: unknown): boolean {
  if (!(err instanceof PracticeGeminiApiError)) {
    return false;
  }
  return (
    err.status === 401 ||
    err.status === 403 ||
    (err.status === 400 && err.message.toLowerCase().includes('api key'))
  );
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractFirstTextPart(response: GeminiGenerateContentResponse): string | undefined {
  return response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;
}

function isValidJsonObjectText(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return false;
  try {
    const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as unknown;
    return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  } catch {
    return false;
  }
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
    return 'Gemini rate limit reached. Wait a few seconds and try talking again.';
  }
  return apiMessage
    ? `Gemini error (${status}): ${apiMessage}`
    : `Gemini request failed with status ${status}.`;
}

async function callPracticeGemini(
  apiKey: string,
  model: string,
  missingKeyMessage: string,
  payload: Record<string, unknown>,
  options?: CallPracticeGeminiOptions,
): Promise<GeminiGenerateContentResponse> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new PracticeGeminiApiError(401, missingKeyMessage);
  }

  const timeoutMs = options?.timeoutMs ?? PRACTICE_REQUEST_TIMEOUT_MS;
  const maxRetries = options?.maxRetries ?? 1;
  const retryDelayMs = options?.retryDelayMs ?? PRACTICE_RETRY_DELAY_MS;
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
        const apiError = new PracticeGeminiApiError(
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
      if (err instanceof PracticeGeminiApiError) {
        if (attempt < maxRetries && isRetryableStatus(err.status)) {
          continue;
        }
        throw err;
      }
      if (timedOut || isAbortError(err)) {
        const timeoutErr = new PracticeGeminiApiError(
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

  throw new PracticeGeminiApiError(503, 'Gemini is momentarily busy. Please try again.');
}

export interface EvaluateSpokenPracticeParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  targetText: string;
  targetMeaning: string;
  mode: 'echo' | 'recall';
  audioBase64: string;
  audioMimeType: string;
  nativeLanguage?: NativeLanguageCode;
}

/**
 * Evaluates a learner's spoken practice clip using a 2-stage blind audio-first pipeline:
 * 1. Blind verbatim transcription & acoustic audit WITHOUT `targetText` so Gemini cannot snap
 *    or fake-praise garbled/silent audio.
 * 2. Cheap text-only coaching pass comparing the blind transcript & acoustic observations
 *    against `targetText` / `targetMeaning`.
 * Falls back gracefully to the hardened single-pass multimodal prompt if Stage 1 fails or
 * returns an empty/unparseable response.
 */
export async function evaluateSpokenPracticeWithGemini(
  params: EvaluateSpokenPracticeParams,
): Promise<EchoCoachResponse> {
  const missingKeyMessage =
    'Add your Gemini API key in Settings to get voice coaching from your penpal.';

  // Stage 1: Blind audio-first verbatim transcription + acoustic audit (no targetText).
  let blindTranscript: BlindAudioTranscript | null = null;
  try {
    const blindPrompt = buildBlindAudioTranscriptPrompt(
      params.language,
      params.nativeLanguage,
    );
    const stage1Response = await callPracticeGemini(
      params.apiKey,
      params.model,
      missingKeyMessage,
      {
        contents: [
          {
            role: 'user',
            parts: [
              { text: blindPrompt },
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
          temperature: 0.1,
          maxOutputTokens: 512,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_BLIND_TRANSCRIPT_SCHEMA,
        },
      },
    );

    const stage1Text = extractFirstTextPart(stage1Response);
    if (stage1Text && isValidJsonObjectText(stage1Text)) {
      blindTranscript = parseBlindAudioTranscript(stage1Text);
    }
  } catch (err) {
    if (isAuthOrKeyError(err)) {
      throw err;
    }
    blindTranscript = null;
  }

  // Stage 2: Text-only coaching pass comparing blind ground truth against targetText.
  if (blindTranscript) {
    const stage2Prompt = buildEchoCoachFromTranscriptPrompt(
      params.language,
      params.targetText,
      params.targetMeaning,
      params.mode,
      blindTranscript,
      params.nativeLanguage,
    );

    const stage2Response = await callPracticeGemini(
      params.apiKey,
      params.model,
      missingKeyMessage,
      {
        contents: [
          {
            role: 'user',
            parts: [{ text: stage2Prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_ECHO_COACH_SCHEMA,
        },
      },
    );

    const stage2Text = extractFirstTextPart(stage2Response);
    if (stage2Text) {
      return parseEchoCoachResponse(stage2Text, params.language);
    }
  }

  // Graceful fallback: hardened single-pass multimodal prompt when Stage 1 fails or returns empty.
  const prompt = buildEchoCoachPrompt(
    params.language,
    params.targetText,
    params.targetMeaning,
    params.mode,
    params.nativeLanguage,
  );

  const response = await callPracticeGemini(
    params.apiKey,
    params.model,
    missingKeyMessage,
    {
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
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
        temperature: 0.25,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_ECHO_COACH_SCHEMA,
      },
    },
  );

  const textPart = extractFirstTextPart(response);
  if (!textPart) {
    throw new Error('Gemini did not return spoken feedback for your practice recording.');
  }

  return parseEchoCoachResponse(textPart, params.language);
}

export interface GenerateReplySparksParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  history: TurnMessage[];
  scenarioContext?: string;
  nativeLanguage?: NativeLanguageCode;
}

export async function generateReplySparksWithGemini(
  params: GenerateReplySparksParams,
): Promise<ReplySpark[]> {
  const prompt = buildReplySparksPrompt(
    params.language,
    params.level,
    params.history,
    params.scenarioContext,
    params.nativeLanguage,
  );

  const response = await callPracticeGemini(
    params.apiKey,
    params.model,
    'Add your Gemini API key in Settings to generate live reply ideas.',
    {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_REPLY_SPARKS_SCHEMA,
      },
    },
  );

  const textPart = extractFirstTextPart(response);
  if (!textPart) {
    throw new Error('Gemini did not return reply ideas for this conversation.');
  }

  return parseReplySparksResponse(textPart, params.language);
}

export interface AssessLevelCheckParams {
  apiKey: string;
  model: string;
  language: LanguageCode;
  prompts: LevelCheckPrompt[];
  samples: LevelCheckSampleInput[];
  nativeLanguage?: NativeLanguageCode;
}

/**
 * Evaluates a learner's 1-minute organic voice check-in (1 to 3 escalating voice clips
 * and/or text responses) with Gemini multimodal audio understanding to suggest the most
 * comfortable starting conversation level.
 */
export async function assessLevelCheckWithGemini(
  params: AssessLevelCheckParams,
): Promise<LevelCheckAssessment> {
  const instruction = buildLevelCheckPrompt(
    params.language,
    params.prompts,
    params.nativeLanguage,
  );

  const parts: Record<string, unknown>[] = [{ text: instruction }];

  params.samples.forEach((sample, index) => {
    const header = `Response ${index + 1} (${sample.tier} prompt — "${sample.promptText}"):`;
    if (sample.audioBase64 && sample.audioBase64.trim().length > 0) {
      parts.push({ text: header });
      parts.push({
        inlineData: {
          mimeType: sample.audioMimeType || 'audio/mp4',
          data: sample.audioBase64.trim(),
        },
      });
    } else if (sample.spokenText && sample.spokenText.trim().length > 0) {
      parts.push({ text: `${header}\nLearner responded: "${sample.spokenText.trim()}"` });
    } else {
      parts.push({ text: `${header} (skipped)` });
    }
  });

  const response = await callPracticeGemini(
    params.apiKey,
    params.model,
    'Add your Gemini API key in Settings for voice check-in assessment.',
    {
      contents: [
        {
          role: 'user',
          parts,
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
        responseSchema: GEMINI_LEVEL_CHECK_SCHEMA,
      },
    },
  );

  const textPart = extractFirstTextPart(response);
  if (!textPart) {
    throw new Error('Gemini did not return an assessment for your voice check-in.');
  }

  return parseLevelCheckResponse(textPart);
}
