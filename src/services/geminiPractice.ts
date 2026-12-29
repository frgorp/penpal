import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  buildReplySparksPrompt,
  GEMINI_ECHO_COACH_SCHEMA,
  GEMINI_LEVEL_CHECK_SCHEMA,
  GEMINI_REPLY_SPARKS_SCHEMA,
  type LevelCheckSampleInput,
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
  missingKeyMessage: string,
  payload: Record<string, unknown>,
): Promise<GeminiGenerateContentResponse> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(missingKeyMessage);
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

export async function evaluateSpokenPracticeWithGemini(
  params: EvaluateSpokenPracticeParams,
): Promise<EchoCoachResponse> {
  const prompt = buildEchoCoachPrompt(
    params.language,
    params.targetText,
    params.targetMeaning,
    params.mode,
    params.nativeLanguage,
  );

  const response = await callGenerateContent(
    params.apiKey,
    params.model,
    'Add your Gemini API key in Settings to get voice coaching from your penpal.',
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
        responseMimeType: 'application/json',
        responseSchema: GEMINI_ECHO_COACH_SCHEMA,
      },
    },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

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

  const response = await callGenerateContent(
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
        responseMimeType: 'application/json',
        responseSchema: GEMINI_REPLY_SPARKS_SCHEMA,
      },
    },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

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

  const response = await callGenerateContent(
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
        responseMimeType: 'application/json',
        responseSchema: GEMINI_LEVEL_CHECK_SCHEMA,
      },
    },
  );

  const textPart = response.candidates?.[0]?.content?.parts?.find(
    (part) => typeof part.text === 'string' && part.text.trim().length > 0,
  )?.text;

  if (!textPart) {
    throw new Error('Gemini did not return an assessment for your voice check-in.');
  }

  return parseLevelCheckResponse(textPart);
}
