import { DE_PACK } from '@/languages/packs/de';
import { EN_CAJ_PACK } from '@/languages/packs/en-CAJ';
import { EN_GB_PACK } from '@/languages/packs/en-GB';
import { EN_MOB_PACK } from '@/languages/packs/en-MOB';
import { EN_STR_PACK } from '@/languages/packs/en-STR';
import { EN_TX_PACK } from '@/languages/packs/en-TX';
import { EN_US_PACK } from '@/languages/packs/en-US';
import { ES_PACK } from '@/languages/packs/es';
import { FR_PACK } from '@/languages/packs/fr';
import { JA_PACK } from '@/languages/packs/ja';
import { KO_PACK } from '@/languages/packs/ko';
import { YUE_PACK } from '@/languages/packs/yue';
import { ZH_CL_PACK } from '@/languages/packs/zh-CL';
import { ZH_HEN_PACK } from '@/languages/packs/zh-HEN';
import { ZH_LM_PACK } from '@/languages/packs/zh-LM';
import { ZH_TW_PACK } from '@/languages/packs/zh-TW';
import type { LanguagePack } from '@/languages/types';
import type { LanguageCode, ProficiencyLevel } from '@/types/penpal';

/**
 * Plug-and-play Language & Dialect Registry.
 * Adding a new language or dialect is a single self-contained pack file registered here.
 */
export const LANGUAGE_PACKS: Record<LanguageCode, LanguagePack> = {
  ja: JA_PACK,
  fr: FR_PACK,
  'zh-TW': ZH_TW_PACK,
  'zh-HEN': ZH_HEN_PACK,
  yue: YUE_PACK,
  ko: KO_PACK,
  es: ES_PACK,
  de: DE_PACK,
  'en-US': EN_US_PACK,
  'en-GB': EN_GB_PACK,
  'en-CAJ': EN_CAJ_PACK,
  'en-TX': EN_TX_PACK,
  'zh-CL': ZH_CL_PACK,
  'zh-LM': ZH_LM_PACK,
  'en-STR': EN_STR_PACK,
  'en-MOB': EN_MOB_PACK,
};

export const ALL_LANGUAGE_PACKS: LanguagePack[] = Object.values(LANGUAGE_PACKS);

export const CORE_LANGUAGES: LanguageCode[] = ALL_LANGUAGE_PACKS.filter(
  (pack) => !pack.hiddenByDefault,
).map((pack) => pack.code);

export const BONUS_LANGUAGES: LanguageCode[] = ALL_LANGUAGE_PACKS.filter((pack) =>
  Boolean(pack.hiddenByDefault),
).map((pack) => pack.code);

export const ALL_LANGUAGES: LanguageCode[] = ALL_LANGUAGE_PACKS.map((pack) => pack.code);

export function isSupportedLanguageCode(code: string): code is LanguageCode {
  return Object.prototype.hasOwnProperty.call(LANGUAGE_PACKS, code);
}

export function getLanguagePack(code: LanguageCode): LanguagePack {
  return LANGUAGE_PACKS[code] ?? LANGUAGE_PACKS.ja;
}

export function getVisibleLanguages(
  unlockBonusLanguages: boolean,
  enabledLanguages?: LanguageCode[],
): LanguageCode[] {
  const allowed = unlockBonusLanguages ? ALL_LANGUAGES : CORE_LANGUAGES;
  if (!enabledLanguages || enabledLanguages.length === 0) {
    return allowed;
  }
  const enabledSet = new Set<LanguageCode>(enabledLanguages);
  const filtered = allowed.filter((code) => enabledSet.has(code));
  return filtered.length > 0 ? filtered : allowed;
}

export function supportsRubyReadings(code: LanguageCode): boolean {
  return getLanguagePack(code).rubySystem !== 'none';
}

export function getRubyLabel(code: LanguageCode): string | undefined {
  return getLanguagePack(code).rubyLabel;
}

export function getPenpalAccent(code: LanguageCode, isDark: boolean): string {
  const { profile } = getLanguagePack(code);
  return isDark ? profile.accentDark : profile.accent;
}

export function buildDefaultLevels(): Record<LanguageCode, ProficiencyLevel> {
  const levels = {} as Record<LanguageCode, ProficiencyLevel>;
  for (const pack of ALL_LANGUAGE_PACKS) {
    levels[pack.code] = 'seedling';
  }
  return levels;
}
