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
