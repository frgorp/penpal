import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatTemplate,
  getTranslations,
  resolveUiLocale,
  UI_TRANSLATIONS,
  type UiLocale,
} from '../src/i18n/translations.ts';
import { NATIVE_LANGUAGES } from '../src/languages/nativeLanguages.ts';

function collectLeafStrings(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      out[key] = v;
    } else if (v && typeof v === 'object') {
      Object.assign(out, collectLeafStrings(v as Record<string, unknown>, key));
    }
  }
  return out;
}

test('UI_TRANSLATIONS provides complete non-empty written-language tables for every NativeLanguageCode', () => {
  const enLeaves = collectLeafStrings(UI_TRANSLATIONS.en as unknown as Record<string, unknown>);
  const enKeys = Object.keys(enLeaves).sort();
  assert.ok(enKeys.length >= 80, 'Expected rich set of UI translation keys');

  // Every written locale has the exact same keys and non-empty strings
  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    const leaves = collectLeafStrings(
      UI_TRANSLATIONS[locale] as unknown as Record<string, unknown>,
    );
    assert.deepEqual(Object.keys(leaves).sort(), enKeys, `Locale ${locale} keys mismatch`);
    for (const [key, val] of Object.entries(leaves)) {
      assert.ok(val.trim().length > 0, `${locale}.${key} must be non-empty`);
    }
  }

  // Spoken Cantonese maps to Traditional Chinese written UI (not duplicated per dialect)
  assert.equal(resolveUiLocale('yue'), 'zh-TW');
  assert.equal(getTranslations('yue'), UI_TRANSLATIONS['zh-TW']);

  // Every configured native language resolves cleanly to a written UI locale
  for (const option of NATIVE_LANGUAGES) {
    const resolved = resolveUiLocale(option.code);
    assert.ok(UI_TRANSLATIONS[resolved], `${option.code} must resolve to a valid UI locale`);
  }

  // Template interpolation works across locales
  assert.equal(
    formatTemplate(getTranslations('ja').feedback.sendToPenpal, { name: 'Haru' }),
    'Haru に送る',
  );
  assert.equal(
    formatTemplate(getTranslations('fr').feedback.sendToPenpal, { name: 'Camille' }),
    'Envoyer à Camille',
  );
  assert.equal(
    formatTemplate(getTranslations('zh-TW').feedback.sendToPenpal, { name: 'An' }),
    '送給 An',
  );
});
