import type { PenpalGender } from '@/types/penpal';

export const GEMINI_FEMALE_VOICES = [
  'Aoede',
  'Kore',
  'Leda',
  'Zephyr',
  'Autonoe',
  'Callirrhoe',
  'Erinome',
  'Despina',
  'Laomedeia',
  'Vindemiatrix',
  'Sulafat',
] as const;

export const GEMINI_MALE_VOICES = [
  'Puck',
  'Charon',
  'Fenrir',
  'Orus',
  'Iapetus',
  'Umbriel',
  'Algenib',
  'Rasalgethi',
  'Alnilam',
  'Schedar',
  'Gacrux',
] as const;

const FEMALE_VOICE_SET = new Set<string>(GEMINI_FEMALE_VOICES.map((v) => v.toLowerCase()));
const MALE_VOICE_SET = new Set<string>(GEMINI_MALE_VOICES.map((v) => v.toLowerCase()));

export function isGeminiVoiceMatchingGender(
  voiceName: string,
  gender: PenpalGender,
): boolean {
  const normalized = voiceName.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  if (gender === 'neutral') {
    return FEMALE_VOICE_SET.has(normalized) || MALE_VOICE_SET.has(normalized);
  }
  if (gender === 'female') {
    return FEMALE_VOICE_SET.has(normalized);
  }
  return MALE_VOICE_SET.has(normalized);
}

export function getVoiceCharacterCue(gender: PenpalGender): string {
  if (gender === 'female') {
    return 'a warm, friendly young woman';
  }
  if (gender === 'male') {
    return 'a warm, friendly young man';
  }
  return 'a warm, friendly penpal';
}

export interface DeviceVoiceCandidate {
  identifier: string;
  name?: string;
  language?: string;
}

export interface PickedDeviceVoice {
  voiceIdentifier?: string;
  fallbackPitch: number;
}

const FEMALE_NAME_PATTERNS: RegExp[] = [
  /(?:^|[^a-z])(?:female|woman|girl)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:amelie|audrey|aurelie|marie|celine|hortense|julie|denise)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:samantha|ava|zoe|allison|victoria|karen|martha|serena|kate|stephanie|sonia|libby|susan|tessa|moira|fiona)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:kyoko|o-?ren|nanami|haruka|ayumi)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:mei-?jia|ting-?ting|xiaoxiao|xiaoyi|hsiaoyu|hsiaochen|sin-?ji|hiumaan|hiugaai)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:yuna|sora|sun-?hi)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:paulina|monica|dalia|elvira|luciana|marisol|sabina|angelica)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:anna|helena|petra|katja|amala|hedda|vicki)(?:[^a-z]|$)/,
];

const MALE_NAME_PATTERNS: RegExp[] = [
  /(?:^|[^a-z])(?:male|man|boy)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:thomas|nicolas|henri|paul|mathieu|jacques)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:otoya|hattori|keita|ichiro)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:daniel|arthur|oliver|george|ryan|alex|aaron|fred|guy|christopher|eric|davis|eddy|reed|rishi|gordon)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:li-?mu|yu-?shu|yunxi|yunjian|yunyang|wan-?lung|kangkang|zhiwei)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:hyunsu|injoon|minsu)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:jorge|juan|diego|alvaro|carlos|raul)(?:[^a-z]|$)/,
  /(?:^|[^a-z])(?:markus|martin|conrad|stefan|killian|yannick)(?:[^a-z]|$)/,
];

const QUALITY_PATTERN = /(?:enhanced|premium|natural|neural|siri|google)/;

function foldAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalizeLocale(value?: string): string {
  if (!value) return '';
  return value.trim().replace(/_/g, '-').toLowerCase();
}

function classifyDeviceVoiceGender(
  candidate: DeviceVoiceCandidate,
): PenpalGender | undefined {
  const haystack = foldAccents(`${candidate.name ?? ''} ${candidate.identifier ?? ''}`);
  if (!haystack.trim()) {
    return undefined;
  }
  // Check female patterns first so tokens like "female" never match "male".
  if (FEMALE_NAME_PATTERNS.some((pattern) => pattern.test(haystack))) {
    return 'female';
  }
  if (MALE_NAME_PATTERNS.some((pattern) => pattern.test(haystack))) {
    return 'male';
  }
  return undefined;
}

function getFallbackPitch(gender: PenpalGender): number {
  if (gender === 'female') return 1.06;
  if (gender === 'male') return 0.92;
  return 1.0;
}

/**
 * Picks the best locale- and gender-matched device voice from `expo-speech`'s available voices.
 * - Prefers exact locale match (e.g. `zh-HK`, `fr-FR`, `en-GB`) over base language prefix.
 * - Matches known male/female platform voices across iOS, Android, macOS, Windows, and Web.
 * - Returns `fallbackPitch: 1.0` when a gender-matched voice is selected, or a gentle subtle
 *   pitch shift (`1.06` female / `0.92` male) if no gender-matched voice is installed.
 */
export function pickBestDeviceVoice(
  voices: DeviceVoiceCandidate[],
  locale: string,
  gender: PenpalGender,
): PickedDeviceVoice {
  const fallbackPitch = getFallbackPitch(gender);
  if (!Array.isArray(voices) || voices.length === 0) {
    return { fallbackPitch };
  }

  const targetLocale = normalizeLocale(locale);
  const targetBase = targetLocale.split('-')[0] ?? '';
  if (!targetBase) {
    return { fallbackPitch };
  }

  const exactMatches: DeviceVoiceCandidate[] = [];
  const baseMatches: DeviceVoiceCandidate[] = [];

  for (const voice of voices) {
    if (!voice?.identifier) continue;
    const voiceLocale = normalizeLocale(voice.language);
    if (!voiceLocale) continue;
    if (voiceLocale === targetLocale) {
      exactMatches.push(voice);
    } else if (voiceLocale === targetBase || voiceLocale.startsWith(`${targetBase}-`)) {
      baseMatches.push(voice);
    }
  }

  // Prefer exact regional locale pool first (e.g. keep zh-HK separate from zh-CN when available).
  const candidatePool = exactMatches.length > 0 ? exactMatches : baseMatches;
  if (candidatePool.length === 0) {
    return { fallbackPitch };
  }

  if (gender === 'neutral') {
    const scored = candidatePool
      .map((voice) => {
        const haystack = foldAccents(`${voice.name ?? ''} ${voice.identifier}`);
        const score = QUALITY_PATTERN.test(haystack) ? 5 : 0;
        return { voice, score };
      })
      .sort((a, b) => b.score - a.score);
    return {
      voiceIdentifier: scored[0].voice.identifier,
      fallbackPitch: 1.0,
    };
  }

  let bestMatched: { voice: DeviceVoiceCandidate; score: number } | null = null;
  let bestUnknown: { voice: DeviceVoiceCandidate; score: number } | null = null;

  for (const voice of candidatePool) {
    const detected = classifyDeviceVoiceGender(voice);
    const haystack = foldAccents(`${voice.name ?? ''} ${voice.identifier}`);
    const qualityBonus = QUALITY_PATTERN.test(haystack) ? 5 : 0;

    if (detected === gender) {
      const score = 100 + qualityBonus;
      if (!bestMatched || score > bestMatched.score) {
        bestMatched = { voice, score };
      }
    } else if (detected === undefined) {
      const score = qualityBonus;
      if (!bestUnknown || score > bestUnknown.score) {
        bestUnknown = { voice, score };
      }
    }
  }

  if (bestMatched) {
    return {
      voiceIdentifier: bestMatched.voice.identifier,
      fallbackPitch: 1.0,
    };
  }

  // If no exact-locale gender match was found, check base-locale voices (skip for distinct zh varieties).
  const isDistinctChineseVariety =
    targetLocale === 'zh-hk' || targetLocale === 'zh-tw' || targetLocale === 'zh-cn';
  if (!isDistinctChineseVariety && exactMatches.length > 0 && baseMatches.length > 0) {
    for (const voice of baseMatches) {
      const detected = classifyDeviceVoiceGender(voice);
      if (detected === gender) {
        return {
          voiceIdentifier: voice.identifier,
          fallbackPitch: 1.0,
        };
      }
    }
  }

  if (bestUnknown) {
    return {
      voiceIdentifier: bestUnknown.voice.identifier,
      fallbackPitch,
    };
  }

  return { fallbackPitch };
}
