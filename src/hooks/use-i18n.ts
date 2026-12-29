import { useMemo } from 'react';

import { usePenpal } from '@/context/PenpalContext';
import {
  formatTemplate,
  getTranslations,
  resolveUiLocale,
  type UiLocale,
  type UiTranslations,
} from '@/i18n/translations';

export function useI18n(): {
  locale: UiLocale;
  ui: UiTranslations;
  fmt: typeof formatTemplate;
} {
  const { settings } = usePenpal();
  const locale = resolveUiLocale(settings.nativeLanguage);
  const ui = useMemo(() => getTranslations(settings.nativeLanguage), [settings.nativeLanguage]);
  return { locale, ui, fmt: formatTemplate };
}
