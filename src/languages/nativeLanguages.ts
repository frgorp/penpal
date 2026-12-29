import type { NativeLanguageCode } from '@/types/penpal';

export interface NativeLanguageOption {
  code: NativeLanguageCode;
  /** Language name in English (e.g. "Traditional Chinese"). */
  label: string;
  /** Native autonym shown to the user (e.g. "繁體中文"). */
  nativeLabel: string;
  /** Descriptive name passed into Gemini prompts so explanations match script/variety accurately. */
  promptName: string;
  /** Compact pill/badge label. */
  shortLabel: string;
}

export const NATIVE_LANGUAGES: NativeLanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    promptName: 'English',
    shortLabel: 'EN',
  },
  {
    code: 'zh-TW',
    label: 'Traditional Chinese',
    nativeLabel: '繁體中文',
    promptName: 'Traditional Chinese (繁體中文)',
    shortLabel: '繁中',
  },
  {
    code: 'zh-CN',
    label: 'Simplified Chinese',
    nativeLabel: '简体中文',
    promptName: 'Simplified Chinese (简体中文)',
    shortLabel: '简中',
  },
  {
    code: 'ja',
    label: 'Japanese',
    nativeLabel: '日本語',
    promptName: 'Japanese (日本語)',
    shortLabel: '日本語',
  },
  {
    code: 'fr',
    label: 'French',
    nativeLabel: 'Français',
    promptName: 'French (Français)',
    shortLabel: 'FR',
  },
  {
    code: 'ko',
    label: 'Korean',
    nativeLabel: '한국어',
    promptName: 'Korean (한국어)',
    shortLabel: '한국어',
  },
  {
    code: 'es',
    label: 'Spanish',
    nativeLabel: 'Español',
    promptName: 'Spanish (Español)',
    shortLabel: 'ES',
  },
  {
    code: 'de',
    label: 'German',
    nativeLabel: 'Deutsch',
    promptName: 'German (Deutsch)',
    shortLabel: 'DE',
  },
  {
    code: 'yue',
    label: 'Cantonese',
    nativeLabel: '廣東話',
    promptName: 'Cantonese (廣東話, written in Traditional Chinese)',
    shortLabel: '粵語',
  },
];

const NATIVE_LANGUAGE_BY_CODE: Record<NativeLanguageCode, NativeLanguageOption> =
  NATIVE_LANGUAGES.reduce(
    (acc, option) => {
      acc[option.code] = option;
      return acc;
    },
    {} as Record<NativeLanguageCode, NativeLanguageOption>,
  );

export function getNativeLanguageOption(
  code: NativeLanguageCode = 'en',
): NativeLanguageOption {
  return NATIVE_LANGUAGE_BY_CODE[code] ?? NATIVE_LANGUAGE_BY_CODE.en;
}

export function getNativeLanguagePromptName(code: NativeLanguageCode = 'en'): string {
  return getNativeLanguageOption(code).promptName;
}

/**
 * Maps a single BCP-47 or Android/Java locale tag (e.g. "zh_TW", "zh_TW_#Hant",
 * "zh-Hans-CN", "ja-JP", "fr_CA", "yue-HK") to a supported NativeLanguageCode.
 * Returns null if the locale is not one of Penpal's supported UI/native languages.
 */
export function inferNativeLanguageFromLocale(
  localeTag?: string | null,
): NativeLanguageCode | null {
  if (!localeTag || typeof localeTag !== 'string') {
    return null;
  }

  // Strip Android "#Script" prefix markers and normalize separators/casing
  const cleaned = localeTag.trim().replace(/#/g, '').replace(/_/g, '-').toLowerCase();
  if (!cleaned) {
    return null;
  }

  const subtags = cleaned.split('-').filter(Boolean);
  const primary = subtags[0];
  if (!primary) {
    return null;
  }

  if (primary === 'yue') {
    return 'yue';
  }

  if (primary === 'zh') {
    const hasTraditional = subtags.some(
      (tag) => tag === 'hant' || tag === 'tw' || tag === 'hk' || tag === 'mo',
    );
    const hasSimplified = subtags.some(
      (tag) => tag === 'hans' || tag === 'cn' || tag === 'sg',
    );
    if (hasTraditional && !hasSimplified) {
      return 'zh-TW';
    }
    if (hasTraditional && subtags.includes('hant')) {
      return 'zh-TW';
    }
    return 'zh-CN';
  }

  switch (primary) {
    case 'en':
      return 'en';
    case 'ja':
      return 'ja';
    case 'fr':
      return 'fr';
    case 'ko':
      return 'ko';
    case 'es':
      return 'es';
    case 'de':
      return 'de';
    default:
      return null;
  }
}

/**
 * Resolves the best supported NativeLanguageCode from an ordered list of system locales,
 * falling back to 'en' when none match.
 */
export function inferNativeLanguageFromLocales(
  localeTags: readonly (string | null | undefined)[],
): NativeLanguageCode {
  for (const tag of localeTags) {
    const match = inferNativeLanguageFromLocale(tag);
    if (match) {
      return match;
    }
  }
  return 'en';
}
