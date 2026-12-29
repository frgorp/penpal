import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatTemplate,
  getTranslations,
  resolveUiLocale,
  UI_TRANSLATIONS,
  type UiLocale,
} from '../src/i18n/translations.ts';
import {
  inferNativeLanguageFromLocale,
  inferNativeLanguageFromLocales,
  NATIVE_LANGUAGES,
} from '../src/languages/nativeLanguages.ts';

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

test('inferNativeLanguageFromLocale maps Android, iOS, and BCP-47 system locales cleanly', () => {
  // Android underscore + script markers
  assert.equal(inferNativeLanguageFromLocale('zh_TW'), 'zh-TW');
  assert.equal(inferNativeLanguageFromLocale('zh_TW_#Hant'), 'zh-TW');
  assert.equal(inferNativeLanguageFromLocale('zh_HK'), 'zh-TW');
  assert.equal(inferNativeLanguageFromLocale('zh-Hant-MO'), 'zh-TW');
  assert.equal(inferNativeLanguageFromLocale('zh_CN'), 'zh-CN');
  assert.equal(inferNativeLanguageFromLocale('zh_CN_#Hans'), 'zh-CN');
  assert.equal(inferNativeLanguageFromLocale('zh_SG'), 'zh-CN');
  assert.equal(inferNativeLanguageFromLocale('zh'), 'zh-CN');
  assert.equal(inferNativeLanguageFromLocale('yue_Hant_HK'), 'yue');
  assert.equal(inferNativeLanguageFromLocale('ja_JP'), 'ja');
  assert.equal(inferNativeLanguageFromLocale('fr_CA'), 'fr');
  assert.equal(inferNativeLanguageFromLocale('ko_KR'), 'ko');
  assert.equal(inferNativeLanguageFromLocale('es_419'), 'es');
  assert.equal(inferNativeLanguageFromLocale('de_AT'), 'de');
  assert.equal(inferNativeLanguageFromLocale('en_GB'), 'en');
  assert.equal(inferNativeLanguageFromLocale('pt_BR'), null);
  assert.equal(inferNativeLanguageFromLocale(''), null);

  // Ordered preference list falls through unsupported primary to supported secondary, or 'en'
  assert.equal(inferNativeLanguageFromLocales(['pt_BR', 'es-MX', 'en-US']), 'es');
  assert.equal(inferNativeLanguageFromLocales(['en_US', 'ja_JP']), 'en');
  assert.equal(inferNativeLanguageFromLocales(['ar_SA', 'it_IT']), 'en');
  assert.equal(inferNativeLanguageFromLocales([]), 'en');
});
