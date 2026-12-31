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
import { ALL_LANGUAGE_PACKS, ALL_LANGUAGES } from '../src/languages/registry.ts';
import type { LanguageFamily } from '../src/types/penpal.ts';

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

function extractPlaceholders(value: string): string[] {
  const matches = value.match(/\{[a-zA-Z0-9_]+\}/g) ?? [];
  return Array.from(new Set(matches)).sort();
}

test('UI_TRANSLATIONS provides complete non-empty written-language tables for every NativeLanguageCode', () => {
  const enLeaves = collectLeafStrings(UI_TRANSLATIONS.en as unknown as Record<string, unknown>);
  const enKeys = Object.keys(enLeaves).sort();
  assert.ok(
    enKeys.length >= 520,
    `Expected complete 9-locale UI catalog (>= 520 leaf keys), got ${enKeys.length}`,
  );

  // Every written locale has the exact same keys, non-empty strings, and identical {placeholder} tokens
  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    const leaves = collectLeafStrings(
      UI_TRANSLATIONS[locale] as unknown as Record<string, unknown>,
    );
    assert.deepEqual(Object.keys(leaves).sort(), enKeys, `Locale ${locale} keys mismatch`);
    for (const [key, val] of Object.entries(leaves)) {
      assert.ok(val.trim().length > 0, `${locale}.${key} must be non-empty`);
      const enPlaceholders = extractPlaceholders(enLeaves[key]);
      const localePlaceholders = extractPlaceholders(val);
      assert.deepEqual(
        localePlaceholders,
        enPlaceholders,
        `${locale}.${key} placeholders mismatch: expected ${JSON.stringify(enPlaceholders)}, got ${JSON.stringify(localePlaceholders)} in "${val}"`,
      );
    }
  }

  // Every locale covers all 21 LanguageCodes in languageNames and all 7 LanguageFamilies in languageFamilies
  const allFamilies = Array.from(
    new Set<LanguageFamily>(ALL_LANGUAGE_PACKS.map((pack) => pack.family)),
  ).sort();
  assert.equal(ALL_LANGUAGES.length, 21, 'Expected 21 registered languages');
  assert.equal(allFamilies.length, 7, 'Expected 7 registered language families');

  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    const t = UI_TRANSLATIONS[locale];
    assert.deepEqual(
      Object.keys(t.languageNames).sort(),
      [...ALL_LANGUAGES].sort(),
      `${locale}.languageNames must cover all 21 LanguageCodes`,
    );
    for (const code of ALL_LANGUAGES) {
      assert.ok(
        t.languageNames[code]?.trim().length > 0,
        `${locale}.languageNames.${code} must be non-empty`,
      );
    }

    assert.deepEqual(
      Object.keys(t.languageFamilies).sort(),
      allFamilies,
      `${locale}.languageFamilies must cover all 7 LanguageFamilies`,
    );
    for (const family of allFamilies) {
      assert.ok(
        t.languageFamilies[family]?.trim().length > 0,
        `${locale}.languageFamilies.${family} must be non-empty`,
      );
    }
  }

  // All 9 native languages resolve 1:1 to dedicated UI locales (including HK Cantonese `yue`)
  const expectedLocales: UiLocale[] = [
    'en',
    'zh-TW',
    'zh-CN',
    'yue',
    'ja',
    'fr',
    'ko',
    'es',
    'de',
  ];
  assert.deepEqual(Object.keys(UI_TRANSLATIONS).sort(), [...expectedLocales].sort());
  assert.equal(resolveUiLocale('yue'), 'yue');
  assert.equal(getTranslations('yue'), UI_TRANSLATIONS.yue);

  // Every configured native language resolves cleanly to a written UI locale
  for (const option of NATIVE_LANGUAGES) {
    const resolved = resolveUiLocale(option.code);
    assert.equal(resolved, option.code, `${option.code} should resolve to its dedicated UI locale`);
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
  assert.equal(
    formatTemplate(getTranslations('yue').feedback.sendToPenpal, { name: 'Wing' }),
    '寄俾 Wing',
  );
});

test('Milestone 3 i18n invariants across all 9 locales (HK yue, ja, ko, fr, es, de & screen keys)', () => {
  const allLocales = Object.keys(UI_TRANSLATIONS) as UiLocale[];
  assert.equal(allLocales.length, 9);

  // 1. Dedicated Hong Kong Cantonese (`yue`) locale: authentic Traditional HK copy, zero Simplified chars
  const yue = UI_TRANSLATIONS.yue;
  assert.equal(yue.tabs.talk, '傾偈');
  assert.equal(yue.settings.backAlleyBonus, '後巷彩蛋');
  assert.equal(yue.settings.geminiApiTitle, 'Gemini API 密匙');
  assert.ok(
    yue.settings.cloudSyncSignedInDesc.includes('API 密匙'),
    'yue cloud sync copy should use HK Cantonese API 密匙',
  );

  const SIMPLIFIED_ONLY_CHARS =
    /[这为说来时们么个国点进过还对会里发关开见经动现后头实长体电学车书门问间谢请边儿俩啥咱语练习镜笔记设听让试选扫载测连键隐单词标释译录复读欢畅简总双给结网线义气风无粤机云写显仅离转声调额换图画条号码错误败满够备帮护证认识谈论讨评价资讯页项题类级组织统计数据库储编变寻滤筛顺随态应该须当历达运递择频视觉观览阅讲响韵缓准确难杂丰轻松紧张热闹温暖亲爱乐兴质验惯谚汇传统艺术创构制产务账钥锁私权许签断闭启暂继续获导传报议警联区奖励积]/;
  for (const tradLocale of ['zh-TW', 'yue'] as const) {
    const tradLeaves = collectLeafStrings(
      UI_TRANSLATIONS[tradLocale] as unknown as Record<string, unknown>,
    );
    for (const [key, val] of Object.entries(tradLeaves)) {
      assert.equal(
        SIMPLIFIED_ONLY_CHARS.test(val),
        false,
        `${tradLocale}.${key} must be 100% Traditional Chinese, found Simplified char in "${val}"`,
      );
    }
  }

  // 2. Japanese (`ja`): natural pitch/accent label (`アクセント`), never dialectal `なまり`
  const ja = UI_TRANSLATIONS.ja;
  assert.equal(ja.talk.accent, 'アクセント');
  const jaLeaves = collectLeafStrings(ja as unknown as Record<string, unknown>);
  for (const [key, val] of Object.entries(jaLeaves)) {
    assert.equal(
      val.includes('なまり'),
      false,
      `ja.${key} must not use "なまり" (found "${val}")`,
    );
  }

  // 3. Korean (`ko`): zero broken raw 받침 templates `{placeholder}[가이을를은는과와]` & natural echoFirst label
  const ko = UI_TRANSLATIONS.ko;
  assert.equal(ko.talk.echoFirst, '먼저 따라하기');
  const koLeaves = collectLeafStrings(ko as unknown as Record<string, unknown>);
  for (const [key, val] of Object.entries(koLeaves)) {
    assert.equal(
      /\{[a-zA-Z0-9_]+\}[가이을를은는과와]/.test(val),
      false,
      `ko.${key} must not contain broken batchim particle after placeholder (found "${val}")`,
    );
  }

  // 4. European locales (`fr`, `es`, `de`): noun turn labels (never tab verb) + natural M3 labels
  assert.notEqual(UI_TRANSLATIONS.fr.journal.turnSingular, UI_TRANSLATIONS.fr.tabs.talk);
  assert.notEqual(UI_TRANSLATIONS.fr.journal.turnSingular, 'Parler');
  assert.equal(UI_TRANSLATIONS.fr.journal.turnSingular, 'échange');
  assert.equal(UI_TRANSLATIONS.fr.talk.echoFirst, 'Écho d’abord');

  assert.notEqual(UI_TRANSLATIONS.es.journal.turnSingular, UI_TRANSLATIONS.es.tabs.talk);
  assert.notEqual(UI_TRANSLATIONS.es.journal.turnSingular, 'Hablar');
  assert.equal(UI_TRANSLATIONS.es.journal.turnSingular, 'turno');
  assert.equal(UI_TRANSLATIONS.es.talk.echoFirst, 'Eco primero');

  assert.notEqual(UI_TRANSLATIONS.de.journal.turnSingular, UI_TRANSLATIONS.de.tabs.talk);
  assert.notEqual(UI_TRANSLATIONS.de.journal.turnSingular, 'Sprechen');
  assert.equal(UI_TRANSLATIONS.de.journal.turnSingular, 'Nachricht');
  assert.equal(UI_TRANSLATIONS.de.levels.growing, 'Aufbau');

  // 5. All 9 locales populate every M3 screen & component translation key
  const levels = ['first_words', 'seedling', 'growing', 'conversational', 'local'] as const;
  const expressionKinds = ['idiom', 'concept', 'dialect', 'slang', 'accent'] as const;

  for (const locale of allLocales) {
    const t = UI_TRANSLATIONS[locale];
    const required: [string, string][] = [
      ['common.translating', t.common.translating],
      ['journal.turnSingular', t.journal.turnSingular],
      ['journal.turnPlural', t.journal.turnPlural],
      ['settings.quotaSaverTitle', t.settings.quotaSaverTitle],
      ['settings.quotaSaverSubtitle', t.settings.quotaSaverSubtitle],
      ['settings.bonusCardBody', t.settings.bonusCardBody],
      ['turnCard.tapWords', t.turnCard.tapWords],
      ['turnCard.keepPhrase', t.turnCard.keepPhrase],
      ['practice.accentAndFlow', t.practice.accentAndFlow],
      ['practice.speakAndCheck', t.practice.speakAndCheck],
      ['practice.focusingOn', t.practice.focusingOn],
      ['lens.wordsDetected', t.lens.wordsDetected],
      ['lens.tapWordHint', t.lens.tapWordHint],
      ['lens.askPenpal', t.lens.askPenpal],
      ['takeaways.title', t.takeaways.title],
      ['takeaways.empty', t.takeaways.empty],
      ['takeaways.saved', t.takeaways.saved],
      ['takeaways.savePhrase', t.takeaways.savePhrase],
    ];
    for (const level of levels) {
      required.push([`settings.levelDescriptions.${level}`, t.settings.levelDescriptions[level]]);
    }
    for (const kind of expressionKinds) {
      required.push([`turnCard.expressionKinds.${kind}`, t.turnCard.expressionKinds[kind]]);
    }

    for (const [label, value] of required) {
      assert.equal(typeof value, 'string', `${locale}.${label} must be a string`);
      assert.ok(value.trim().length > 0, `${locale}.${label} must be non-empty`);
    }
    assert.ok(
      t.lens.wordsDetected.includes('{count}'),
      `${locale}.lens.wordsDetected must preserve {count} placeholder`,
    );
    assert.ok(
      t.lens.askPenpal.includes('{name}'),
      `${locale}.lens.askPenpal must preserve {name} placeholder`,
    );
  }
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

test('Full 9-locale UI sweep covers all screens, modals, practice modes, sparks, lens, and speech notices', () => {
  const enLeaves = collectLeafStrings(UI_TRANSLATIONS.en as unknown as Record<string, unknown>);
  assert.ok(
    Object.keys(enLeaves).length >= 537,
    `Expected >= 537 leaf keys in UI_TRANSLATIONS.en, got ${Object.keys(enLeaves).length}`,
  );

  const nonEnglishLocales: UiLocale[] = ['zh-TW', 'zh-CN', 'yue', 'ja', 'fr', 'ko', 'es', 'de'];
  const mustBeTranslatedKeys = [
    'sparks.askInLanguage',
    'sparks.showReplyIdeas',
    'levelCheck.stepCounter',
    'levelCheck.title',
    'flashcards.tabVocab',
    'practice.speakAndCheck',
    'echo.cardEyebrow',
    'recall.badge',
    'listen.badge',
    'moments.stepIntoMoment',
    'lens.fullSignTranslation',
    'camera.livePointHint',
    'speechBanner.voiceUnavailable',
    'speechBanner.timedOutFallback',
    'speechBanner.timedOutStopped',
    'talk.tuneControls',
    'talk.offlineCompactNote',
    'talk.phrasesToKeep',
    'talk.phraseToKeepSingle',
    'settings.dialectsSwapDesc',
    'settings.managePenpalsCta',
    'settings.firebaseFooterNote',
    'practice.roundCompleteTitle',
    'practice.roundCompleteSubtitle',
    'practice.chatWithUsingThese',
    'practice.anotherRound',
    'practice.warmedUpCount',
    'feedback.pronunciationFocus',
    'feedback.naturalPhrasing',
  ] as const;

  for (const locale of nonEnglishLocales) {
    const leaves = collectLeafStrings(
      UI_TRANSLATIONS[locale] as unknown as Record<string, unknown>,
    );
    for (const key of mustBeTranslatedKeys) {
      assert.ok(leaves[key], `Missing ${locale}.${key}`);
      assert.notEqual(
        leaves[key],
        enLeaves[key],
        `${locale}.${key} should be localized (not verbatim English "${enLeaves[key]}")`,
      );
    }

    // Verify Milestone A keys (including Spanish cognate `naturalCount`) interpolate cleanly
    const t = UI_TRANSLATIONS[locale];
    assert.ok(
      t.practice.naturalCount.includes('{count}'),
      `${locale}.practice.naturalCount must preserve {count} placeholder`,
    );
    assert.equal(
      formatTemplate(t.settings.managePenpalsCta, { count: 13 }).includes('{count}'),
      false,
      `${locale}.settings.managePenpalsCta failed interpolation`,
    );
    assert.equal(
      formatTemplate(t.talk.phrasesToKeep, { count: 3 }).includes('{count}'),
      false,
      `${locale}.talk.phrasesToKeep failed interpolation`,
    );
    assert.equal(
      formatTemplate(t.practice.chatWithUsingThese, { name: 'Haru' }).includes('{name}'),
      false,
      `${locale}.practice.chatWithUsingThese failed interpolation`,
    );

    // Verify dynamic formatting with localized languageNames
    const askJa = formatTemplate(t.sparks.askInLanguage, {
      language: t.languageNames.ja,
    });
    assert.ok(askJa.includes(t.languageNames.ja), `${locale} askInLanguage failed interpolation`);
    assert.equal(
      askJa.includes('{language}'),
      false,
      `${locale} askInLanguage left unreplaced {language}`,
    );

    const step1 = formatTemplate(t.levelCheck.stepCounter, { step: 1, total: 5 });
    assert.ok(step1.includes('1') && step1.includes('5'), `${locale} stepCounter failed`);
    assert.equal(/\{[a-zA-Z0-9_]+\}/.test(step1), false, `${locale} stepCounter left placeholder`);
  }
});
