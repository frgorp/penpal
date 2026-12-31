import type { LanguageCode, PenpalGender } from '@/types/penpal';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VOICE_CACHE_STORAGE_KEY = 'penpal.designedVoices.v1';
const VOICE_DESIGN_MODEL = 'gemini-3.8-flash-tts';

/** Cooldown after a failed Prompted Voice Design (`POST /v1beta/voices`) call before retrying. */
export const VOICE_DESIGN_FAILURE_COOLDOWN_MS = 5 * 60 * 1000;
/** Default timeout for on-demand Prompted Voice Design during Listen. */
export const VOICE_DESIGN_TIMEOUT_MS = 15_000;
/** Extended timeout for silent background voice pre-warming. */
export const VOICE_DESIGN_PREWARM_TIMEOUT_MS = 25_000;

interface VoiceCacheStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

let voiceCacheStoragePromise: Promise<VoiceCacheStorage | null> | null = null;

/**
 * Lazily loads AsyncStorage so this module stays cleanly importable in pure Node (`npm test`)
 * while still persisting designed voices on iOS, Android, and Web.
 */
async function getVoiceCacheStorage(): Promise<VoiceCacheStorage | null> {
  if (!voiceCacheStoragePromise) {
    voiceCacheStoragePromise = import('@react-native-async-storage/async-storage')
      .then((mod) => {
        const candidate = (mod?.default ?? mod) as Partial<VoiceCacheStorage> | undefined;
        if (
          candidate &&
          typeof candidate.getItem === 'function' &&
          typeof candidate.setItem === 'function'
        ) {
          return candidate as VoiceCacheStorage;
        }
        return null;
      })
      .catch(() => null);
  }
  return voiceCacheStoragePromise;
}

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
      'warm, relaxed young Japanese man having an everyday Kansai-Kyoto conversation with gentle natural pitch accent',
    slowDeliveryStyle:
      'warm, gentle young Japanese man speaking unhurried, clearly articulated Kyoto Japanese',
    gender: 'male',
  },
  'ja-TYO': {
    languageCode: 'ja-JP',
    regionalVoiceId: 'Aoede', // Bright, natural multilingual Gemini 3.8 female voice (unique across all packs)
    voiceDesignPrompt:
      'A warm, bright 24-year-old Japanese woman from Tokyo with a clear, friendly feminine voice, speaking authentic modern Tokyo Japanese (Hyojungo) with crisp standard Tokyo pitch accent, natural subtle vowel devoicing on desu and suki, and breezy Shimokitazawa conversational ease.',
    deliveryStyle:
      'warm, bright young Tokyo woman speaking crisp everyday modern Tokyo Japanese with clean standard pitch accent and friendly city ease',
    slowDeliveryStyle:
      'warm, clear young Tokyo woman speaking unhurried standard Tokyo Japanese with distinct pitch accent and gentle cadence',
    gender: 'female',
  },
  'ja-OSA': {
    languageCode: 'ja-JP',
    regionalVoiceId: 'Puck', // Upbeat, lively multilingual Gemini 3.8 male voice (unique across all packs)
    voiceDesignPrompt:
      'A warm, upbeat, witty 26-year-old Japanese man from Osaka with an expressive friendly masculine voice, speaking unmistakable authentic Osaka-ben (Kansai dialect) with genuine Kansai pitch contours, fuller voiced vowels than Tokyo, lively conversational rhythm, and cheerful Tenma neighborhood warmth.',
    deliveryStyle:
      'lively, warm young Osaka man speaking unmistakable authentic Osaka-ben with cheerful Kansai pitch contours, full voiced vowels, and friendly banter timing',
    slowDeliveryStyle:
      'clear, friendly young Osaka man speaking unhurried authentic Osaka-ben with distinct Kansai melody and warm energy',
    gender: 'male',
  },
  'ja-KYU': {
    languageCode: 'ja-JP',
    regionalVoiceId: 'Leda', // Warm, youthful multilingual Gemini 3.8 female voice (unique across all packs)
    voiceDesignPrompt:
      'A warm, sunny 25-year-old Japanese woman from Fukuoka in Kyushu with a gentle, approachable feminine voice, speaking unmistakable authentic Hakata-ben (Kyushu dialect) with melodic Fukuoka intonation, smooth long vowels, cozy rising question endings, and friendly seaside hospitality.',
    deliveryStyle:
      'warm, sunny young woman from Fukuoka speaking authentic Hakata-ben Kyushu Japanese with gentle melodic intonation and welcoming hospitality',
    slowDeliveryStyle:
      'gentle, clear young Fukuoka woman speaking unhurried Hakata-ben Kyushu Japanese with soft melodic phrasing',
    gender: 'female',
  },
  fr: {
    languageCode: 'fr-FR',
    regionalVoiceId: 'fr-fr-advisor-12', // French female, engaging and empathic
    deliveryStyle:
      'warm, lively, expressive modern French woman from Lyon speaking natural everyday French with smooth liaisons',
    slowDeliveryStyle:
      'warm, clear, gentle modern French woman from Lyon speaking natural everyday French at an unhurried native pace',
    gender: 'female',
  },
  'zh-TW': {
    languageCode: 'zh-TW',
    regionalVoiceId: 'zh-cn-techagent-1', // Mandarin female extended voice
    voiceDesignPrompt:
      'A warm, expressive 28-year-old Taiwanese woman from Taipei with a gentle, clear feminine voice, speaking with an unmistakable Taipei Taiwanese Mandarin accent, soft non-retroflex consonants, gentle rising sentence-final particles, and melodic Taipei cadence.',
    deliveryStyle:
      'warm, friendly young Taiwanese woman speaking with an unmistakable Taipei Mandarin accent, soft consonants, and melodic cadence',
    slowDeliveryStyle:
      'gentle, clear young Taiwanese woman speaking unhurried Taipei Mandarin with soft rising particles',
    gender: 'female',
  },
  'zh-HEN': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'zh-cn-concierge-1', // Mandarin male extended voice
    voiceDesignPrompt:
      'A warm, cheerful 38-year-old male storyteller from Luoyang in Henan province, speaking Mandarin with a clear Henan regional accent, distinctive Central Plains rising-falling tone contours, and friendly conversational warmth.',
    deliveryStyle:
      'warm, cheerful Henan man with a friendly masculine voice speaking Luoyang Henan regional accent with pronounced Central Plains tone contours and earthy conversational warmth',
    slowDeliveryStyle:
      'clear, friendly Henan man speaking unhurried Henan regional accent with distinct Central Plains tone contours',
    gender: 'male',
  },
  yue: {
    languageCode: 'yue-HK',
    regionalVoiceId: 'yue-hk-concierge-1', // Native male Cantonese voice
    deliveryStyle:
      'lively, warm Hong Kong Cantonese man speaking authentic colloquial Cantonese with crisp tones and local charm',
    slowDeliveryStyle:
      'clear, friendly Hong Kong Cantonese man speaking unhurried Cantonese with distinct tone contours',
    gender: 'male',
  },
  'zh-LM': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'Fenrir', // Lively, energetic multilingual Gemini 3.8 male studio voice (distinct from zh-HEN/zh-CL/zh-DJ)
    voiceDesignPrompt:
      'A lively, expressive 32-year-old Chinese man from Beijing with a crisp, playful masculine voice, speaking with a strong, unmistakable Beijing northern Mandarin accent, prominent erhua r-colored endings, brisk street-casual cadence, and warm humor.',
    deliveryStyle:
      'lively, playful Beijing man with a crisp masculine voice speaking unmistakable northern Beijing Mandarin with prominent erhua endings and warm street humor',
    slowDeliveryStyle:
      'clear, relaxed Beijing man speaking northern Beijing Mandarin with natural erhua endings and friendly humor',
    gender: 'male',
  },
  'zh-DJ': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'Charon', // Deep, charismatic multilingual Gemini 3.8 male studio voice (unique across all 17 packs)
    voiceDesignPrompt:
      'A dead-serious, absurdly pompous 30-year-old Chinese man from Beijing with a thick, rich, resonant masculine baritone voice, speaking unmistakable Beijing Jingpianzi Mandarin with heavy natural erhua r-colored endings, dramatic Beijing swallowed syllables, smug imperious Chinese short-drama CEO cadence, half-second theatrical pauses, booming fourth-tone drops on punchlines, and joyful soap-opera comedy.',
    deliveryStyle:
      'dead-serious, absurdly theatrical Beijing man with a rich, resonant baritone voice speaking thick unmistakable Beijing Jingpianzi Mandarin with heavy erhua r-coloring, dramatic swallowed syllables, smug imperious short-drama CEO pauses, and booming fourth-tone punchlines',
    slowDeliveryStyle:
      'clear, resonant, hilariously pompous Beijing man with a rich baritone voice speaking unhurried thick Beijing Mandarin with natural erhua r-coloring, dramatic theatrical pauses, and booming fourth-tone drops',
    gender: 'male',
  },
  'zh-CL': {
    languageCode: 'zh-CN',
    regionalVoiceId: 'Orus', // Firm, resonant multilingual Gemini 3.8 male studio voice (distinct from zh-HEN/zh-LM)
    voiceDesignPrompt:
      'A poised, deeply resonant 45-year-old male classical Chinese storyteller with a rich, deep masculine voice, speaking Mandarin with dramatic historical recitation cadence, deliberate poetic pauses, and warm scholarly gravitas.',
    deliveryStyle:
      'poised, deeply resonant male classical Chinese friend speaking with measured poetic cadence and warm scholarly gravitas',
    slowDeliveryStyle:
      'slow, deeply resonant male classical Chinese speaker with poised, clear pronunciation',
    gender: 'male',
  },
  ko: {
    languageCode: 'ko-KR',
    regionalVoiceId: 'ko-kr-advisor-7', // Seoul Korean female, clear and friendly
    deliveryStyle:
      'warm, expressive Seoul Korean woman having a friendly everyday conversation with natural intonation',
    slowDeliveryStyle:
      'warm, gentle Seoul Korean woman speaking clearly articulated, unhurried Seoul Korean',
    gender: 'female',
  },
  es: {
    languageCode: 'es-419',
    regionalVoiceId: 'es-419-assistant-1', // Mexican Spanish female, approachable
    deliveryStyle:
      'warm, expressive Mexico City woman speaking lively natural Mexican Spanish',
    slowDeliveryStyle:
      'warm, clear Mexico City woman speaking at an unhurried Mexican Spanish pace',
    gender: 'female',
  },
  de: {
    languageCode: 'de-DE',
    regionalVoiceId: 'de-de-advisor-6', // German male, warm and engaging
    deliveryStyle:
      'warm, friendly Berlin German man having a natural, casual everyday chat',
    slowDeliveryStyle:
      'warm, relaxed Berlin German man keeping a casual friendly neighborhood tone while speaking slowly and clearly',
    gender: 'male',
  },
  'en-US': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-podcaster-2', // 27-year-old East Coast American female
    deliveryStyle:
      'warm, friendly young Brooklyn woman speaking natural everyday American English',
    slowDeliveryStyle:
      'warm, clear young American woman speaking at a relaxed, unhurried pace',
    gender: 'female',
  },
  'en-GB': {
    languageCode: 'en-GB',
    regionalVoiceId: 'en-gb-advisor-8', // Winchester British English male
    deliveryStyle:
      'warm, witty London British man with an unmistakable crisp British English accent and natural non-rhotic phrasing',
    slowDeliveryStyle:
      'crisp, clear British English man speaking at an unhurried London pace',
    gender: 'male',
  },
  'en-CAJ': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-advisor-4', // Louisiana / Gulf Coast male, relaxed
    voiceDesignPrompt:
      'A warm, cheerful 40-year-old Louisiana man from Lafayette with a rich, friendly masculine baritone voice, speaking with a thick, unmistakable Cajun southern Louisiana accent, melodic French-inflected consonants, relaxed bayou drawl, and lively storytelling cadence.',
    deliveryStyle:
      'warm, cheerful Cajun Louisiana man with a rich masculine voice speaking with an unmistakable Lafayette bayou drawl and friendly conversational charm',
    slowDeliveryStyle:
      'clear, relaxed Cajun Louisiana man speaking with an unmistakable southern Louisiana accent and friendly conversational cadence',
    gender: 'male',
  },
  'en-TX': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-advisor-5', // Dallas / Inland Southern male, warm and engaging
    voiceDesignPrompt:
      'A warm, easygoing 36-year-old Texas man from Austin with a friendly masculine baritone voice, speaking with a thick, unmistakable Texas southern drawl, relaxed stretched diphthongs, warm Hill Country cadence, and neighborly hospitality.',
    deliveryStyle:
      'warm, easygoing Texas man with a friendly masculine voice speaking with an unmistakable Austin Texas drawl, relaxed stretched vowels, and neighborly charm',
    slowDeliveryStyle:
      'clear, unhurried Texas man speaking with a warm, unmistakable Texas drawl and friendly Hill Country cadence',
    gender: 'male',
  },
  'en-VAL': {
    languageCode: 'en-US',
    regionalVoiceId: 'Zephyr', // Bright, breezy multilingual Gemini 3.8 female voice (unique across all packs)
    voiceDesignPrompt:
      'A bright, bubbly, warm 23-year-old California woman from Sherman Oaks in the San Fernando Valley with an expressive feminine voice, speaking authentic modern Valley Girl Southern California English with unmistakable California vowel fronting, playful expressive uptalk intonation, crisp quotative like rhythm, gentle relaxed vocal fry on low sentence endings, and sunny friendly warmth.',
    deliveryStyle:
      'bright, bubbly, friendly young California woman from the San Fernando Valley speaking authentic Valley Girl English with expressive uptalk, fronted California vowels, and sunny conversational warmth',
    slowDeliveryStyle:
      'warm, clear young Southern California woman speaking unhurried, friendly Valley Girl English with distinct California vowel glides and gentle melodic intonation',
    gender: 'female',
  },
  'en-STR': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-training-5', // California / West Coast male, deep, velvety, and unhurried
    voiceDesignPrompt:
      'A cool, laid-back 30-year-old man from Los Angeles with a smooth, friendly masculine voice, speaking with a relaxed West Coast urban street cadence, easy rhythmic groove, natural blended contractions, and warm neighborhood charm.',
    deliveryStyle:
      'cool, laid-back Los Angeles man with a smooth masculine voice speaking relaxed West Coast urban street English with an easy rhythmic flow and friendly charm',
    slowDeliveryStyle:
      'clear, relaxed Los Angeles man speaking unhurried West Coast urban street English with smooth friendly rhythm',
    gender: 'male',
  },
  'en-MOB': {
    languageCode: 'en-US',
    regionalVoiceId: 'en-us-storyteller-13', // New York / East Coast male, low intimate storyteller
    voiceDesignPrompt:
      'A charismatic, gravelly-warm 44-year-old Italian-American man from Brooklyn, New York with a bold masculine voice, speaking with a thick, unmistakable old-school New York outer-borough accent, non-rhotic dropped r endings, rounded aw vowels in coffee and talk, brisk punchy street cadence, and playful classic cinema storyteller charm.',
    deliveryStyle:
      'charismatic, gravelly-warm old-school Brooklyn New York man with a bold masculine voice, thick New York accent, punchy wiseguy cadence, and friendly neighborhood charm',
    slowDeliveryStyle:
      'clear, relaxed old-school Brooklyn New York man speaking with a thick New York accent and warm neighborhood conversational rhythm',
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

interface FailedVoiceDesignEntry {
  failedAt: number;
  apiKeyHash: string;
}

interface InflightVoiceDesign {
  promise: Promise<string | null>;
  abort: () => void;
  waiters: number;
  hasUncancellableWaiter: boolean;
}

let memoryCache: DesignedVoiceCacheMap | null = null;
const inflightCreations = new Map<string, InflightVoiceDesign>();
const failedVoiceDesignByLanguage = new Map<LanguageCode, FailedVoiceDesignEntry>();

function abortableSleepMs(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) return Promise.resolve(false);
  if (ms <= 0) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (completed: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      resolve(completed);
    };
    const onAbort = () => finish(false);
    const timer = setTimeout(() => finish(true), ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    const err = new Error('Aborted');
    err.name = 'AbortError';
    return Promise.reject(err);
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const onAbort = () => {
      if (settled) return;
      settled = true;
      const err = new Error('Aborted');
      err.name = 'AbortError';
      reject(err);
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

export function simpleStringHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

export function isVoiceDesignInCooldown(
  language: LanguageCode,
  apiKey?: string,
  nowMs: number = Date.now(),
): boolean {
  const entry = failedVoiceDesignByLanguage.get(language);
  if (!entry) return false;
  if (nowMs - entry.failedAt >= VOICE_DESIGN_FAILURE_COOLDOWN_MS) {
    return false;
  }
  if (apiKey !== undefined && entry.apiKeyHash !== simpleStringHash(apiKey.trim())) {
    return false;
  }
  return true;
}

export function clearVoiceDesignCooldown(language?: LanguageCode): void {
  if (language) {
    failedVoiceDesignByLanguage.delete(language);
  } else {
    failedVoiceDesignByLanguage.clear();
  }
}

export function computeVoiceSeed(language: LanguageCode): number {
  let hash = 2166136261;
  const key = `penpal-voice-v1:${language}`;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  // Keep within positive 31-bit signed int range accepted by Gemini generationConfig.seed
  return (hash % 2_000_000_000) + 1;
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
    const storage = await getVoiceCacheStorage();
    const raw = storage ? await storage.getItem(VOICE_CACHE_STORAGE_KEY) : null;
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
    const storage = await getVoiceCacheStorage();
    if (storage) {
      await storage.setItem(VOICE_CACHE_STORAGE_KEY, JSON.stringify(cache));
    }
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

type CreatePromptedVoiceResult =
  | { status: 'created'; voice: CachedDesignedVoice }
  | { status: 'aborted' }
  | { status: 'failed' };

async function createPromptedVoice(params: {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  spec: DialectVoiceSpec;
  signal?: AbortSignal;
  timeoutMs: number;
}): Promise<CreatePromptedVoiceResult> {
  if (!params.spec.voiceDesignPrompt) return { status: 'failed' };
  if (params.signal?.aborted) return { status: 'aborted' };

  const endpoint = `${GEMINI_API_BASE}/voices?key=${encodeURIComponent(params.apiKey.trim())}`;
  // Prompted Voice Design must target gemini-3.8-flash-tts; the resulting voice_... ID works
  // across both gemini-3.8-flash-lite-tts and gemini-3.8-flash-tts.
  const voiceCreationModel = VOICE_DESIGN_MODEL;
  const effectiveTimeoutMs =
    Number.isFinite(params.timeoutMs) && params.timeoutMs > 0
      ? params.timeoutMs
      : VOICE_DESIGN_TIMEOUT_MS;
  const deadline = Date.now() + effectiveTimeoutMs;

  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (params.signal?.aborted) {
      return { status: 'aborted' };
    }

    if (attempt > 0) {
      const remainingBeforeRetry = deadline - Date.now();
      if (remainingBeforeRetry <= 1_100) {
        return { status: 'failed' };
      }
      const slept = await abortableSleepMs(900, params.signal);
      if (!slept || params.signal?.aborted) {
        return { status: 'aborted' };
      }
    }

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      return { status: 'failed' };
    }

    const attemptController =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    let callerAborted = false;
    let timedOut = false;

    const onCallerAbort = () => {
      callerAborted = true;
      try {
        attemptController?.abort();
      } catch {
        // Ignore abort cleanup errors on older runtimes.
      }
    };

    if (params.signal) {
      if (params.signal.aborted) {
        return { status: 'aborted' };
      }
      params.signal.addEventListener('abort', onCallerAbort, { once: true });
    }

    const timer =
      attemptController && remainingMs > 0
        ? setTimeout(() => {
            timedOut = true;
            try {
              attemptController.abort();
            } catch {
              // Ignore abort cleanup errors on older runtimes.
            }
          }, remainingMs)
        : null;

    try {
      const fetchPromise = fetch(endpoint, {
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
        ...(attemptController ? { signal: attemptController.signal } : {}),
      });
      response = await raceWithSignal(fetchPromise, attemptController?.signal);

      if (response.ok) {
        const data = (await raceWithSignal(
          response.json().catch(() => null),
          attemptController?.signal,
        )) as {
          id?: string;
          expire_time?: string;
          expireTime?: string;
        } | null;

        if (!data?.id) {
          return { status: 'failed' };
        }

        return {
          status: 'created',
          voice: {
            voiceId: data.id,
            model: voiceCreationModel,
            promptHash: simpleStringHash(params.spec.voiceDesignPrompt),
            expireTime: data.expire_time ?? data.expireTime,
          },
        };
      }
    } catch {
      if (callerAborted || params.signal?.aborted) {
        return { status: 'aborted' };
      }
      if (timedOut) {
        return { status: 'failed' };
      }
      return { status: 'failed' };
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
      params.signal?.removeEventListener('abort', onCallerAbort);
    }

    if (callerAborted || params.signal?.aborted) {
      return { status: 'aborted' };
    }
    if (timedOut || (response.status !== 429 && response.status < 500)) {
      break;
    }
  }

  return { status: 'failed' };
}

/**
 * Shared cached + deduplicated Prompted Voice Design lookup/creation helper with a 5-minute
 * negative-cache cooldown on failed/timed-out calls so repeat taps never burn failing retries.
 * External caller aborts bail cleanly without recording a failure cooldown.
 */
async function getOrCreateDesignedVoiceId(params: {
  apiKey: string;
  ttsModel: string;
  language: LanguageCode;
  spec: DialectVoiceSpec;
  onDesigningVoice?: () => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<string | null> {
  if (params.signal?.aborted) return null;

  const prompt = params.spec.voiceDesignPrompt;
  const trimmedKey = params.apiKey.trim();
  if (!prompt || !trimmedKey) return null;

  const promptHash = simpleStringHash(prompt);
  const cache = await loadCache();
  if (params.signal?.aborted) return null;

  const cached = cache[params.language];
  if (isCacheEntryValid(cached, params.ttsModel, promptHash) && cached) {
    return cached.voiceId;
  }

  if (isVoiceDesignInCooldown(params.language, trimmedKey)) {
    return null;
  }

  const callerTimeoutMs =
    typeof params.timeoutMs === 'number' &&
    Number.isFinite(params.timeoutMs) &&
    params.timeoutMs > 0
      ? params.timeoutMs
      : VOICE_DESIGN_TIMEOUT_MS;

  params.onDesigningVoice?.();
  const apiKeyHash = simpleStringHash(trimmedKey);
  const dedupeKey = `${params.language}:${VOICE_DESIGN_MODEL}:${promptHash}:${apiKeyHash}`;
  let entry = inflightCreations.get(dedupeKey);
  const reusedExistingEntry = Boolean(entry);
  if (!entry) {
    const sharedController =
      typeof AbortController !== 'undefined' ? new AbortController() : null;
    const createdEntry: InflightVoiceDesign = {
      waiters: 0,
      hasUncancellableWaiter: false,
      abort: () => {
        if (inflightCreations.get(dedupeKey) === createdEntry) {
          inflightCreations.delete(dedupeKey);
        }
        try {
          sharedController?.abort();
        } catch {
          // Ignore abort cleanup errors.
        }
      },
      promise: createPromptedVoice({
        apiKey: trimmedKey,
        ttsModel: VOICE_DESIGN_MODEL,
        language: params.language,
        spec: params.spec,
        signal: sharedController?.signal,
        timeoutMs: callerTimeoutMs,
      })
        .then(async (result) => {
          if (result.status === 'created') {
            failedVoiceDesignByLanguage.delete(params.language);
            const latest = await loadCache();
            await persistCache({ ...latest, [params.language]: result.voice });
            return result.voice.voiceId;
          }
          if (result.status === 'aborted') {
            return null;
          }
          failedVoiceDesignByLanguage.set(params.language, {
            failedAt: Date.now(),
            apiKeyHash,
          });
          return null;
        })
        .catch(() => {
          if (!sharedController?.signal.aborted) {
            failedVoiceDesignByLanguage.set(params.language, {
              failedAt: Date.now(),
              apiKeyHash,
            });
          }
          return null;
        })
        .finally(() => {
          if (inflightCreations.get(dedupeKey) === createdEntry) {
            inflightCreations.delete(dedupeKey);
          }
        }),
    };
    inflightCreations.set(dedupeKey, createdEntry);
    entry = createdEntry;
  }

  const activeEntry = entry;
  activeEntry.waiters += 1;
  if (!params.signal) {
    activeEntry.hasUncancellableWaiter = true;
  }

  return new Promise<string | null>((resolve) => {
    let settled = false;
    let waiterTimer: ReturnType<typeof setTimeout> | null = null;

    const finishWaiter = (value: string | null, reason: 'done' | 'aborted' | 'timeout') => {
      if (settled) return;
      settled = true;
      if (waiterTimer !== null) {
        clearTimeout(waiterTimer);
        waiterTimer = null;
      }
      params.signal?.removeEventListener('abort', onCallerAbort);
      activeEntry.waiters = Math.max(0, activeEntry.waiters - 1);
      if (reason === 'aborted' && activeEntry.waiters === 0 && !activeEntry.hasUncancellableWaiter) {
        activeEntry.abort();
      }
      resolve(value);
    };

    const onCallerAbort = () => finishWaiter(null, 'aborted');

    if (params.signal) {
      if (params.signal.aborted) {
        finishWaiter(null, 'aborted');
        return;
      }
      params.signal.addEventListener('abort', onCallerAbort, { once: true });
    }

    // If this caller joined an existing slower background prewarm, bound its own wait cleanly.
    // When this caller created the entry, createPromptedVoice enforces callerTimeoutMs directly
    // so cooldown is guaranteed to be recorded before the caller resumes.
    if (reusedExistingEntry) {
      waiterTimer = setTimeout(() => {
        finishWaiter(null, 'timeout');
      }, callerTimeoutMs);
    }

    activeEntry.promise.then(
      (voiceId) => finishWaiter(voiceId, 'done'),
      () => finishWaiter(null, 'done'),
    );
  });
}

/**
 * Silently pre-warms and caches a Prompted Voice Design ID in the background when a learner
 * switches to a designed-voice dialect, eliminating the cold-start wait on the first Listen tap.
 * Deduplicated with active Listen taps, respects the 5-minute failure cooldown, uses a 25s timeout,
 * and never throws.
 */
export async function prewarmDesignedVoiceForLanguage(
  apiKey: string,
  language: LanguageCode,
  ttsModel: string = VOICE_DESIGN_MODEL,
): Promise<void> {
  try {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) return;
    const effectiveModel = ttsModel.trim() || VOICE_DESIGN_MODEL;
    if (!isGemini38TtsModel(effectiveModel)) return;
    const spec = getDialectVoiceSpec(language);
    if (!spec?.voiceDesignPrompt) return;

    await getOrCreateDesignedVoiceId({
      apiKey: trimmedKey,
      ttsModel: effectiveModel,
      language,
      spec,
      timeoutMs: VOICE_DESIGN_PREWARM_TIMEOUT_MS,
    });
  } catch {
    // Silent background pre-warm must never throw unhandled errors.
  }
}

export interface ResolvedGeminiVoice {
  voiceName: string;
  regionalVoiceId: string;
  languageCode: string;
  deliveryStyle: string;
  voiceSeed: number;
  isDesignedVoice: boolean;
  isGemini38: boolean;
}

export interface ResolveGeminiVoiceOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Resolves the best authentic dialect voice for a Penpal language:
 * - On Gemini 3.8 TTS: uses cached Prompted Voice Design for regional dialects (Henan, Taiwan,
 *   Street/Classical Chinese, Cajun, Texas, Southside, Brooklyn) and Google's Extended Regional
 *   Library voices for Cantonese, Kansai Japanese, British English, French, Korean, Mexican Spanish, and German.
 * - On legacy TTS models or if Voice Design is unavailable or times out: falls back smoothly to
 *   regional/prebuilt voices without hanging.
 */
export async function resolveGeminiVoiceForLanguage(
  params: {
    apiKey: string;
    ttsModel: string;
    language: LanguageCode;
    fallbackVoiceName: string;
    slow?: boolean;
    gender?: PenpalGender;
    onDesigningVoice?: () => void;
    signal?: AbortSignal;
    timeoutMs?: number;
  },
  options?: ResolveGeminiVoiceOptions,
): Promise<ResolvedGeminiVoice> {
  const spec = getDialectVoiceSpec(params.language);
  const ttsModel = params.ttsModel.trim();
  const is38 = isGemini38TtsModel(ttsModel);
  const deliveryStyle = params.slow ? spec.slowDeliveryStyle : spec.deliveryStyle;
  const signal = options?.signal ?? params.signal;
  const timeoutMs = options?.timeoutMs ?? params.timeoutMs ?? VOICE_DESIGN_TIMEOUT_MS;

  const voiceSeed = computeVoiceSeed(params.language);

  if (!is38) {
    return {
      voiceName: params.fallbackVoiceName,
      regionalVoiceId: params.fallbackVoiceName,
      languageCode: spec.languageCode,
      deliveryStyle,
      voiceSeed,
      isDesignedVoice: false,
      isGemini38: false,
    };
  }

  const regionalFallback = spec.regionalVoiceId || params.fallbackVoiceName;

  if (spec.voiceDesignPrompt && params.apiKey.trim() && !signal?.aborted) {
    const designedVoiceId = await getOrCreateDesignedVoiceId({
      apiKey: params.apiKey,
      ttsModel,
      language: params.language,
      spec,
      onDesigningVoice: params.onDesigningVoice,
      signal,
      timeoutMs,
    });
    if (designedVoiceId) {
      return {
        voiceName: designedVoiceId,
        regionalVoiceId: regionalFallback,
        languageCode: spec.languageCode,
        deliveryStyle,
        voiceSeed,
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
    voiceSeed,
    isDesignedVoice: false,
    isGemini38: true,
  };
}
