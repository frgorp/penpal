import { getLanguagePack } from '@/languages/registry';
import {
  clearCachedDesignedVoice,
  isGemini38TtsModel,
  resolveGeminiVoiceForLanguage,
} from '@/services/geminiVoices';
import {
  buildConversationHistoryContext,
  buildPenpalSystemInstruction,
  GEMINI_TURN_RESPONSE_SCHEMA,
  getLevelTurnReminder,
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
const STICKY_TTS_TTL_MS = 10 * 60 * 1000;
let stickyTtsModel: { model: string; expiresAt: number } | null = null;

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

class GeminiApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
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
): Promise<GeminiGenerateContentResponse> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiApiError(401, 'Add your Gemini API key in Settings to talk with your penpal.');
  }

  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(model.trim())}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => null)) as GeminiGenerateContentResponse | null;
  if (!response.ok || !data) {
    throw new GeminiApiError(response.status, buildApiErrorMessage(response.status, data));
  }
  return data;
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
  );

  const response = await callGenerateContent(params.apiKey, params.model, {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Recent conversation so far:\n${historyText}\n\nNow listen closely and critically to the learner's raw voice recording below. Transcribe VERBATIM what was actually spoken (do NOT autocorrect misspoken words, wrong particles, verb forms, tenses, gender, measure words, or grammar slips into the expected word, and never invent words from mumbling or noise). Keep their exact spoken words in "heardText", put any natural fix in "recast" with a brief friendly "grammarTip" if a grammar/word slip happened, actively listen for non-native accent habits (vowels, tones/pitch, consonant release, regional cadence) and give a concrete native-accent hint in "pronunciationCue" whenever a physical tweak would help them sound more local, be candid in "fluency", and reply in character.\n\n${getLevelTurnReminder(params.level)}`,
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
      responseMimeType: 'application/json',
      responseSchema: GEMINI_TURN_RESPONSE_SCHEMA,
    },
  });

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
  );

  const response = await callGenerateContent(params.apiKey, params.model, {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Recent conversation so far:\n${historyText}\n\nThe learner typed this message:\n"${params.userText}"\n\nKeep their exact message verbatim in "heardText" (with segments/readings), offer a gentle natural recast and a brief friendly "grammarTip" if there was a grammar or word-choice slip, reflect their organic fluency vibe (leave "pronunciationCue" null since this was typed), and reply warmly in character.\n\n${getLevelTurnReminder(params.level)}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.45,
      responseMimeType: 'application/json',
      responseSchema: GEMINI_TURN_RESPONSE_SCHEMA,
    },
  });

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

  const buildPayload = (model: string, voiceName: string): Record<string, unknown> => {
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

    const dialectCue = pack.ttsDialectCue || `natural ${pack.profile.languageLabel}`;
    const voiceCharacter = getVoiceCharacterCue(pack.profile.gender);
    const pacePrompt = params.slow
      ? `Speak clearly and gently as ${voiceCharacter} at a slightly slower, relaxed pace in ${dialectCue}:`
      : `Speak warmly and naturally as ${voiceCharacter} in ${dialectCue}:`;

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
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        },
      },
    };
  };

  // Stick to one consistent Gemini 3.8 TTS model across phrases so the penpal's timbre never
  // ping-pongs between flash-lite-tts and flash-tts on consecutive taps.
  const baseCandidates = getGeminiTtsFailoverModels(params.ttsModel);
  const candidateModels =
    stickyTtsModel &&
    stickyTtsModel.expiresAt > Date.now() &&
    baseCandidates.includes(stickyTtsModel.model)
      ? [
          stickyTtsModel.model,
          ...baseCandidates.filter((m) => m !== stickyTtsModel?.model),
        ]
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
      try {
        response = await callGenerateContent(
          params.apiKey,
          candidateModel,
          buildPayload(candidateModel, activeVoiceName),
        );
        stickyTtsModel = {
          model: candidateModel,
          expiresAt: Date.now() + STICKY_TTS_TTL_MS,
        };
        break;
      } catch (err) {
        lastError = err;
        const status = err instanceof GeminiApiError ? err.status : 0;

        // If a cached designed voice expired or belonged to another API key (400/404), clear it
        // and immediately retry with the language's regional Gemini voice.
        if (
          resolvedVoice.isDesignedVoice &&
          !clearedDesignedVoice &&
          (status === 400 || status === 404)
        ) {
          clearedDesignedVoice = true;
          await clearCachedDesignedVoice(params.language).catch(() => {});
          activeVoiceName = resolvedVoice.regionalVoiceId;
          try {
            response = await callGenerateContent(
              params.apiKey,
              candidateModel,
              buildPayload(candidateModel, activeVoiceName),
            );
            break;
          } catch (retryErr) {
            lastError = retryErr;
            const retryStatus = retryErr instanceof GeminiApiError ? retryErr.status : 0;
            if (!isRetryableStatus(retryStatus)) {
              throw retryErr;
            }
            continue;
          }
        }

        // Fail over to the next Gemini TTS model on transient rate-limit / high-demand errors
        // or if a custom model name isn't found (404).
        if (isRetryableStatus(status) || status === 404) {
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
  const response = await callGenerateContent(apiKey, model, {
    contents: [
      {
        parts: [{ text: 'Reply with only the single word: OK' }],
      },
    ],
    generationConfig: {
      maxOutputTokens: 64,
      temperature: 0,
    },
  });

  const reply = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return reply || 'Connected';
}
