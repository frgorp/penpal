import AsyncStorage from '@react-native-async-storage/async-storage';

import type { LanguageCode, PenpalGender } from '@/types/penpal';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VOICE_CACHE_STORAGE_KEY = 'penpal.designedVoices.v1';
const VOICE_DESIGN_MODEL = 'gemini-3.8-flash-tts';

export interface DialectVoiceSpec {
  /** BCP-47 language code passed to Gemini TTS speechConfig / Voice Design. */
  languageCode: string;
  /** Regional voice from Google's Extended Voice Library (instant, zero setup). */
  regionalVoiceId: string;
  /**
   * Optional Gemini 3.8 Voice Design prompt (`type: "prompted"`) for regional dialects
   * not present in the prebuilt library (e.g., Henan dialect, Taiwanese Mandarin, Cajun).
   * Keep prompts strictly descriptive, natural English to pass safety filters reliably.
   */
  voiceDesignPrompt?: string;
  /** Friendly dynamic delivery style passed in `speechMetadata.style` (separate from immutable accent). */
  deliveryStyle: string;
  /** Slower, extra-clear delivery style used for seedling level / 0.75x slow playback. */
  slowDeliveryStyle: string;
  gender: 'male' | 'female';
}

export const DIALECT_VOICE_SPECS: Record<LanguageCode, DialectVoiceSpec> = {
  ja: {
    languageCode: 'ja-JP',
    regionalVoiceId: 'ja-jp-advisor-6', // Osaka/Kansai Japanese male (closest to Kyoto)
    deliveryStyle:
      'warm, relaxed everyday Kansai-Kyoto Japanese conversation with gentle natural pitch accent',
    slowDeliveryStyle: 'warm, gentle, unhurried and clearly articulated Kyoto Japanese',
    gender: 'male',
  },
  fr: {
    languageCode: 'fr-FR',
    regionalVoiceId: 'fr-fr-advisor-12', // Paris French female, engaging and empathic
    deliveryStyle: 'warm, lively, expressive native French conversation with natural liaisons',
    slowDeliveryStyle: 'warm, clear, gentle and unhurried native French pacing',
    gender: 'female',
  },
  'zh-TW': {
    languageCode: 'zh-TW',
    regionalVoiceId: 'zh-cn-techagent-1',
    voiceDesignPrompt:
      'A warm, expressive 28-year-old native speaker from Taipei, Taiwan, speaking with a clear, unmistakable Taiwanese Mandarin accent, soft non-retroflex consonants, gentle rising sentence-final particles, and melodic Taipei cadence.',
    deliveryStyle:
      'clear, unmistakable Taipei Taiwanese Mandarin accent with soft consonants, melodic cadence, and gentle friendly warmth',
    slowDeliveryStyle:
      'clear, slow, unmistakably Taiwanese Mandarin cadence with gentle rising particles',
    gender: 'female',
  },
  'zh-HEN': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'zh-cn-concierge-1',
    voiceDesignPrompt:
      'A warm, expressive 38-year-old native speaker from Luoyang, Henan province in China, speaking with a strong, thick, unmistakable Henan dialect (Zhongyuan Mandarin) accent, distinctive Central Plains rising-falling tone contours, earthy regional vowel pronunciation, and lively local storytelling rhythm.',
    deliveryStyle:
      'strong, thick, unmistakable Luoyang Henan dialect accent with pronounced Central Plains tone contours, earthy local rhythm, and cheerful warmth',
    slowDeliveryStyle:
      'clear, unhurried, unmistakable Henan regional dialect accent with distinct Central Plains tone contours',
    gender: 'male',
  },
  yue: {
    languageCode: 'yue-HK',
    regionalVoiceId: 'yue-hk-concierge-1', // Native male Cantonese voice
    deliveryStyle:
      'lively, unmistakably authentic Hong Kong Cantonese colloquial cadence with crisp Cantonese tones and warm local charm',
    slowDeliveryStyle:
      'clear, unhurried, authentic Hong Kong Cantonese with distinct Cantonese tone contours',
    gender: 'male',
  },
  'zh-LM': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'zh-cn-concierge-1',
    voiceDesignPrompt:
      'A lively, expressive 32-year-old native speaker from Beijing, China, speaking with a strong, unmistakable Beijing northern Mandarin accent, prominent erhua r-colored endings, brisk street-casual cadence, and warm humor.',
    deliveryStyle:
      'strong, unmistakable Beijing northern Mandarin accent with prominent erhua endings, playful punchy street banter, and lively rhythm',
    slowDeliveryStyle:
      'clear, relaxed northern Beijing Mandarin accent with natural erhua endings and warm humor',
    gender: 'male',
  },
  'zh-CL': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'zh-cn-concierge-1',
    voiceDesignPrompt:
      'A poised, deeply resonant 45-year-old male classical Chinese storyteller speaking Mandarin with dramatic historical recitation cadence, deliberate poetic pauses, and warm scholarly gravitas.',
    deliveryStyle:
      'dramatic, deeply resonant classical Chinese storyteller cadence with measured poetic pauses and scholarly gravitas',
    slowDeliveryStyle:
      'slow, deeply resonant classical Chinese recitation with poised poetic pauses',
    gender: 'male',
  },
  ko: {
    languageCode: 'ko-KR',
    regionalVoiceId: 'ko-kr-advisor-7', // Seoul Korean female, clear and friendly
    deliveryStyle: 'warm, expressive everyday Seoul Korean conversation with natural intonation',
    slowDeliveryStyle: 'warm, gentle, clearly articulated Seoul Korean',
    gender: 'female',
  },
  es: {
    languageCode: 'es-419',
    regionalVoiceId: 'es-419-assistant-1', // Mexican Spanish female, approachable
    deliveryStyle: 'warm, expressive Mexico City Spanish with lively natural intonation',
    slowDeliveryStyle: 'warm, clear, unhurried Mexican Spanish pacing',
    gender: 'female',
  },
  de: {
    languageCode: 'de-DE',
    regionalVoiceId: 'de-de-advisor-6', // German male, warm and engaging
    deliveryStyle: 'warm, friendly, natural everyday Berlin German chat',
    slowDeliveryStyle: 'clear, warm, unhurried German pronunciation',
    gender: 'male',
  },
  'en-US': {
    languageCode: 'en-US',
    regionalVoiceId: 'Kore',
    deliveryStyle: 'warm, natural everyday American conversation',
    slowDeliveryStyle: 'warm, clear, relaxed American English pacing',
    gender: 'female',
  },
  'en-GB': {
    languageCode: 'en-GB',
    regionalVoiceId: 'en-gb-advisor-8', // Winchester British English male
    deliveryStyle:
      'unmistakable crisp London British English accent with warm dry wit and natural non-rhotic phrasing',
    slowDeliveryStyle: 'crisp, clear, unmistakable British English pacing',
    gender: 'male',
  },
  'en-CAJ': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-advisor-4', // Gulf Coast male
    voiceDesignPrompt:
      'A warm, cheerful 40-year-old native speaker from Lafayette, Louisiana, speaking with a thick, unmistakable Cajun southern Louisiana accent, melodic French-inflected consonants, relaxed bayou drawl, and lively storytelling cadence.',
    deliveryStyle:
      'thick, unmistakable Lafayette Cajun Louisiana accent with cheerful bayou drawl and warm storytelling charm',
    slowDeliveryStyle:
      'clear, relaxed, unmistakable Cajun southern Louisiana accent and storytelling cadence',
    gender: 'male',
  },
};

interface CachedDesignedVoice {
  voiceId: string;
  model: string;
  promptHash: string;
  expireTime?: string;
}

type DesignedVoiceCacheMap = Partial<Record<LanguageCode, CachedDesignedVoice>>;

let memoryCache: DesignedVoiceCacheMap | null = null;
const inflightCreations = new Map<string, Promise<string | null>>();

export function simpleStringHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

export function isGemini38TtsModel(ttsModel: string): boolean {
  return ttsModel.trim().toLowerCase().startsWith('gemini-3.8-');
}

export function getDialectVoiceSpec(language: LanguageCode): DialectVoiceSpec {
  return DIALECT_VOICE_SPECS[language];
}

function isCacheEntryValid(
  entry: CachedDesignedVoice | undefined,
  ttsModel: string,
  promptHash: string,
): boolean {
  if (!entry?.voiceId) return false;
  const modelsCompatible =
    entry.model === ttsModel || (isGemini38TtsModel(entry.model) && isGemini38TtsModel(ttsModel));
  if (!modelsCompatible || entry.promptHash !== promptHash) return false;
  if (entry.expireTime) {
    const expiresAt = Date.parse(entry.expireTime);
    // Refresh 1 hour before expiration to avoid mid-session failures.
    if (Number.isFinite(expiresAt) && expiresAt - Date.now() < 60 * 60 * 1000) {
      return false;
    }
  }
  return true;
}

async function loadCache(): Promise<DesignedVoiceCacheMap> {
  if (memoryCache) return memoryCache;
  try {
    const raw = await AsyncStorage.getItem(VOICE_CACHE_STORAGE_KEY);
    if (raw) {
      memoryCache = JSON.parse(raw) as DesignedVoiceCacheMap;
      return memoryCache;
    }
  } catch {
    // Ignore cache read failures.
  }
  memoryCache = {};
  return memoryCache;
}

async function persistCache(cache: DesignedVoiceCacheMap): Promise<void> {
  memoryCache = cache;
  try {
    await AsyncStorage.setItem(VOICE_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore cache write failures.
  }
}

export async function clearCachedDesignedVoice(language: LanguageCode): Promise<void> {
  const cache = await loadCache();
  if (cache[language]) {
    const next = { ...cache };
    delete next[language];
    await persistCache(next);
  }
}

async function createPromptedVoice(params: {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  spec: DialectVoiceSpec;
}): Promise<CachedDesignedVoice | null> {
  if (!params.spec.voiceDesignPrompt) return null;

  const endpoint = `${GEMINI_API_BASE}/voices?key=${encodeURIComponent(params.apiKey.trim())}`;
  // Prompted Voice Design must target gemini-3.8-flash-tts; the resulting voice_... ID works
  // across both gemini-3.8-flash-tts and gemini-3.8-flash-lite-tts.
  const voiceCreationModel = VOICE_DESIGN_MODEL;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      store: true,
      voice: {
        model: voiceCreationModel,
        type: 'prompted',
        display_name: `Penpal ${params.language}`,
        gender: params.spec.gender,
        language_code: params.spec.languageCode,
        prompted: {
          input: params.spec.voiceDesignPrompt,
        },
      },
    }),
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json().catch(() => null)) as {
    id?: string;
    expire_time?: string;
    expireTime?: string;
  } | null;

  if (!data?.id) {
    return null;
  }

  return {
    voiceId: data.id,
    model: voiceCreationModel,
    promptHash: simpleStringHash(params.spec.voiceDesignPrompt),
    expireTime: data.expire_time ?? data.expireTime,
  };
}

export interface ResolvedGeminiVoice {
  voiceName: string;
  regionalVoiceId: string;
  languageCode: string;
  deliveryStyle: string;
  isDesignedVoice: boolean;
  isGemini38: boolean;
}

/**
 * Resolves the best authentic dialect voice for a Penpal language:
 * - On Gemini 3.8 TTS: uses cached Prompted Voice Design for regional dialects (Henan, Taiwan,
 *   Street/Classical Chinese, Cajun) and Google's Extended Regional Library voices for Cantonese,
 *   Kansai Japanese, British English, French, Korean, Mexican Spanish, and German.
 * - On legacy TTS models or if Voice Design is unavailable: falls back smoothly to regional/prebuilt voices.
 */
export async function resolveGeminiVoiceForLanguage(params: {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  fallbackVoiceName: string;
  slow?: boolean;
  gender?: PenpalGender;
  onDesigningVoice?: () => void;
}): Promise<ResolvedGeminiVoice> {
  const spec = getDialectVoiceSpec(params.language);
  const ttsModel = params.ttsModel.trim();
  const is38 = isGemini38TtsModel(ttsModel);
  const deliveryStyle = params.slow ? spec.slowDeliveryStyle : spec.deliveryStyle;

  if (!is38) {
    return {
      voiceName: params.fallbackVoiceName,
      regionalVoiceId: params.fallbackVoiceName,
      languageCode: spec.languageCode,
      deliveryStyle,
      isDesignedVoice: false,
      isGemini38: false,
    };
  }

  const regionalFallback = spec.regionalVoiceId || params.fallbackVoiceName;

  if (spec.voiceDesignPrompt && params.apiKey.trim()) {
    const promptHash = simpleStringHash(spec.voiceDesignPrompt);
    const cache = await loadCache();
    const cached = cache[params.language];

    if (isCacheEntryValid(cached, ttsModel, promptHash) && cached) {
      return {
        voiceName: cached.voiceId,
        regionalVoiceId: regionalFallback,
        languageCode: spec.languageCode,
        deliveryStyle,
        isDesignedVoice: true,
        isGemini38: true,
      };
    }

    params.onDesigningVoice?.();
    const dedupeKey = `${params.language}:${VOICE_DESIGN_MODEL}:${promptHash}`;
    let pending = inflightCreations.get(dedupeKey);
    if (!pending) {
      pending = createPromptedVoice({
        apiKey: params.apiKey,
        ttsModel: VOICE_DESIGN_MODEL,
        language: params.language,
        spec,
      })
        .then(async (created) => {
          if (created) {
            const latest = await loadCache();
            await persistCache({ ...latest, [params.language]: created });
            return created.voiceId;
          }
          return null;
        })
        .catch(() => null)
        .finally(() => {
          inflightCreations.delete(dedupeKey);
        });
      inflightCreations.set(dedupeKey, pending);
    }

    const designedVoiceId = await pending;
    if (designedVoiceId) {
      return {
        voiceName: designedVoiceId,
        regionalVoiceId: regionalFallback,
        languageCode: spec.languageCode,
        deliveryStyle,
        isDesignedVoice: true,
        isGemini38: true,
      };
    }
  }

  return {
    voiceName: regionalFallback,
    regionalVoiceId: regionalFallback,
    languageCode: spec.languageCode,
    deliveryStyle,
    isDesignedVoice: false,
    isGemini38: true,
  };
}
