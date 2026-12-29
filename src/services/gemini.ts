import { PENPALS } from '@/constants/penpals';
import {
  buildConversationHistoryContext,
  buildPenpalSystemInstruction,
  GEMINI_TURN_RESPONSE_SCHEMA,
  parseGeminiTurnResponse,
} from '@/services/penpalPrompt';
import type {
  GeminiTurnResponse,
  LanguageCode,
  ProficiencyLevel,
  TurnMessage,
} from '@/types/penpal';
import {
  base64ToUint8Array,
  parseSampleRateFromMimeType,
  pcm16ToWavBytes,
} from '@/utils/audioWav';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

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

function buildApiErrorMessage(status: number, body: GeminiErrorBody | null): string {
  const apiMessage = body?.error?.message;
  if (status === 400 && apiMessage?.toLowerCase().includes('api key')) {
    return 'Your Gemini API key looks invalid. Double-check it in Settings.';
  }
  if (status === 401 || status === 403) {
    return 'Gemini rejected the API key. Check your key permissions in Google AI Studio.';
  }
  if (status === 429) {
    return 'Gemini rate limit reached. Wait a few seconds and try talking again.';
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
    throw new Error('Add your Gemini API key in Settings to talk with your penpal.');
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
    throw new Error(buildApiErrorMessage(response.status, data));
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
}

export async function sendVoiceTurnToGemini(
  params: SendVoiceTurnParams,
): Promise<GeminiTurnResponse> {
  const historyText = buildConversationHistoryContext(params.history);
  const systemInstruction = buildPenpalSystemInstruction(
    params.language,
    params.level,
    params.scenarioContext,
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
            text: `Recent conversation so far:\n${historyText}\n\nNow listen closely to the learner's new voice message below. Write down faithfully what they said (preserving any mixed English), offer a gentle recast only if helpful, and reply warmly in character.`,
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
      temperature: 0.7,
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
}

export async function sendTextTurnToGemini(
  params: SendTextTurnParams,
): Promise<GeminiTurnResponse> {
  const historyText = buildConversationHistoryContext(params.history);
  const systemInstruction = buildPenpalSystemInstruction(
    params.language,
    params.level,
    params.scenarioContext,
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
            text: `Recent conversation so far:\n${historyText}\n\nThe learner typed this message:\n"${params.userText}"\n\nKeep their exact message in "heardText" (with segments/Furigana), offer a gentle natural recast only if helpful, and reply warmly in character.`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.7,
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
}

/**
 * Generates natural spoken audio via Gemini TTS and wraps returned PCM into a playable WAV file.
 */
export async function synthesizePenpalSpeech(
  params: SynthesizeSpeechParams,
): Promise<Uint8Array> {
  const penpal = PENPALS[params.language];
  const dialectCue =
    params.language === 'zh-HEN'
      ? 'authentic warm Henan dialect (河南话 / Luoyang-Zhengzhou accent)'
      : params.language === 'zh-LM'
        ? 'bold, expressive, cheeky northern urban street-slang Mandarin (流氓中文 / 江湖 street-banter tone with relaxed erhua 儿化音 and playful swagger)'
        : `natural ${penpal.languageLabel}`;
  const pacePrompt = params.slow
    ? `Speak clearly and gently at a slightly slower, relaxed pace in ${dialectCue}:`
    : `Speak warmly and naturally like a friendly penpal in ${dialectCue}:`;

  const response = await callGenerateContent(params.apiKey, params.ttsModel, {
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
            voiceName: penpal.geminiVoiceName,
          },
        },
      },
    },
  });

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
      maxOutputTokens: 16,
      temperature: 0,
    },
  });

  const reply = response.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return reply || 'Connected';
}
