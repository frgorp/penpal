import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
import {
  ACCENT_DRILL_CARDS,
  buildClarificationHints,
  buildPracticeDeck,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  extractClarificationWords,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import { ZH_DJ_PACK } from '../src/languages/packs/zh-DJ.ts';
import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  buildDefaultLevels,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
  getUserAccentGuide,
  getVisibleLanguages,
  isSupportedLanguageCode,
  LANGUAGE_PACKS,
  supportsRubyReadings,
} from '../src/languages/registry.ts';
import {
  buildCameraTranslationPrompt,
  GEMINI_CAMERA_TRANSLATION_SCHEMA,
  parseCameraTranslationResponse,
} from '../src/services/cameraTranslation.ts';
import { DIALECT_VOICE_SPECS } from '../src/services/geminiVoices.ts';
import {
  buildPenpalSystemInstruction,
  normalizeSegments,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  estimateLevelOffline,
} from '../src/services/practicePrompt.ts';
import { lookupWordLocally } from '../src/services/wordLookup.ts';
import type { TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { findHitWordAtPoint } from '../src/utils/cameraGeometry.ts';
import { getFactFreshnessStage, getStarterPenpalFacts } from '../src/utils/penpalMemory.ts';
import { isGeminiVoiceMatchingGender } from '../src/utils/voiceSelection.ts';

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
const PINYIN_TONE_MARK_REGEX = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;
const LLM_DIRECTIVE_LEAK_REGEX =
  /\b(always write|never use|do not|output json|return json|system prompt|schema|segment rules|emit\s+only)\b/i;

function assertValidPinyinSegments(text: string, segments: TextSegment[], label: string) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );

  let hasToneMarkedPinyin = false;
  for (const seg of segments) {
    if (CJK_IDEOGRAPH_REGEX.test(seg.text)) {
      assert.ok(
        typeof seg.reading === 'string' && seg.reading.trim().length > 0,
        `${label}: Chinese segment "${seg.text}" must include Pinyin reading`,
      );
      if (PINYIN_TONE_MARK_REGEX.test(seg.reading)) {
        hasToneMarkedPinyin = true;
      }
    } else {
      assert.equal(
        seg.reading,
        undefined,
        `${label}: non-Chinese segment "${seg.text}" must omit reading`,
      );
    }
  }
  assert.ok(hasToneMarkedPinyin, `${label}: must include tone-marked Pinyin`);
}

test('zh-DJ (Shen · 沈总) registers cleanly as a hidden Back-Alley Bonus pack with exact profile, accents, voice, and pure-TS hygiene', () => {
  assert.equal(isSupportedLanguageCode('zh-DJ'), true);
  assert.equal(LANGUAGE_PACKS['zh-DJ'], ZH_DJ_PACK);
  assert.equal(getLanguagePack('zh-DJ'), ZH_DJ_PACK);

  assert.equal(CORE_LANGUAGES.includes('zh-DJ'), false);
  assert.ok(BONUS_LANGUAGES.includes('zh-DJ'));
  assert.ok(ALL_LANGUAGES.includes('zh-DJ'));
  assert.equal(getVisibleLanguages(false).includes('zh-DJ'), false);
  assert.ok(getVisibleLanguages(true).includes('zh-DJ'));

  assert.equal(ZH_DJ_PACK.code, 'zh-DJ');
  assert.equal(ZH_DJ_PACK.family, 'chinese');
  assert.equal(ZH_DJ_PACK.familyLabel, 'Chinese');
  assert.equal(ZH_DJ_PACK.category, 'bonus');
  assert.equal(ZH_DJ_PACK.hiddenByDefault, true);
  assert.equal(ZH_DJ_PACK.rubySystem, 'pinyin');
  assert.equal(ZH_DJ_PACK.rubyLabel, '拼音');
  assert.equal(supportsRubyReadings('zh-DJ'), true);
  assert.equal(getRubyLabel('zh-DJ'), '拼音');
  assert.deepEqual(ZH_DJ_PACK.constructFeatures, ['idiom', 'slang', 'concept', 'dialect']);

  const shen = PENPALS['zh-DJ'];
  assert.equal(shen.id, 'shen');
  assert.equal(shen.language, 'zh-DJ');
  assert.equal(shen.name, 'Shen');
  assert.equal(shen.nativeName, '沈总');
  assert.equal(shen.languageLabel, 'Short-Drama Chinese');
  assert.equal(shen.nativeLanguageLabel, '短剧中文');
  assert.equal(shen.city, 'Beijing');
  assert.equal(shen.gender, 'male');
  assert.equal(shen.speechLocale, 'zh-CN');
  assert.equal(shen.geminiVoiceName, 'Orus');
  assert.equal(isGeminiVoiceMatchingGender(shen.geminiVoiceName, shen.gender), true);
  assert.equal(shen.accent, '#8F2438');
  assert.equal(shen.accentDark, '#F07A8E');
  assert.equal(shen.accentSoft, '#FBECEF');
  assert.equal(shen.accentSoftDark, '#361B22');
  assert.equal(shen.monogram, '沈');
  assert.equal(getPenpalAccent('zh-DJ', false), '#8F2438');
  assert.equal(getPenpalAccent('zh-DJ', true), '#F07A8E');

  assert.equal(buildDefaultLevels()['zh-DJ'], 'seedling');
  assert.equal(DEFAULT_SETTINGS.levels['zh-DJ'], 'seedling');
  assert.equal(DEFAULT_SETTINGS.enabledLanguages.includes('zh-DJ'), false);

  // Clean learner-facing Accent Guide with zero LLM directive leaks & thick Beijing 京片子 guidance
  const guide = getUserAccentGuide(ZH_DJ_PACK);
  assert.ok(guide.length >= 40);
  assert.equal(LLM_DIRECTIVE_LEAK_REGEX.test(guide), false);
  assert.match(guide, /Beijing/);
  assert.match(guide, /京片子/);
  assert.match(guide, /儿化音/);

  // 6 signature dialectStarterMarkers
  assert.deepEqual(ZH_DJ_PACK.dialectStarterMarkers, [
    '天经地义',
    '老子跟你没完',
    '我跟你拼命',
    '岂有此理',
    '你给我等着',
    '哼，有意思',
  ]);

  // Unique fallback regionalVoiceId across all 17 languages + thick Beijing Jingpianzi voice design
  const voiceSpec = DIALECT_VOICE_SPECS['zh-DJ'];
  assert.equal(voiceSpec.languageCode, 'zh-CN');
  assert.equal(voiceSpec.gender, 'male');
  assert.ok(voiceSpec.voiceDesignPrompt && voiceSpec.voiceDesignPrompt.includes('Beijing'));
  assert.match(voiceSpec.voiceDesignPrompt, /Jingpianzi/i);
  assert.match(voiceSpec.voiceDesignPrompt, /erhua/i);
  assert.match(voiceSpec.deliveryStyle, /Beijing/);
  assert.match(voiceSpec.slowDeliveryStyle, /Beijing/);
  const allVoices = ALL_LANGUAGES.map((code) => DIALECT_VOICE_SPECS[code].regionalVoiceId);
  assert.equal(new Set(allVoices).size, ALL_LANGUAGES.length);

  // Valid Pinyin on greeting + key phrases
  assertValidPinyinSegments(shen.greeting.text, shen.greeting.segments, 'greeting');
  for (const kp of shen.greeting.keyPhrases ?? []) {
    assertValidPinyinSegments(kp.text, kp.segments, `greeting.kp(${kp.text})`);
  }

  // Ensure pack stays 100% pure TS (no React Native, Expo, or Firebase imports) and uses Beijing setting
  const packSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/languages/packs/zh-DJ.ts'),
    'utf8',
  );
  assert.doesNotMatch(packSource, /from ['"](react-native|expo|firebase)/);
  assert.doesNotMatch(packSource, /Shanghai|French Concession|Nanjing West/i);

  // All 5 bundled avatar sprites exist on disk
  for (const file of [
    'shen.jpg',
    'shen_listening.jpg',
    'shen_talking.jpg',
    'shen_confused.jpg',
    'shen_surprised.jpg',
  ]) {
    const abs = path.resolve(process.cwd(), 'assets/images/penpals', file);
    assert.ok(fs.existsSync(abs), `Missing sprite: ${file}`);
  }
});

test('zh-DJ features 天经地义, 老子跟你没完, 我跟你拼命 and iconic short-drama classics with Pinyin across sample, moments, echo, flashcards, sparks, and accent cards', () => {
  const sample = createSampleConversations();
  const sampleConv = sample.conversations.find((c) => c.id === 'sample_zh_dj_boba_cliffhanger');
  assert.ok(sampleConv, 'Expected sample_zh_dj_boba_cliffhanger in createSampleConversations()');
  assert.equal(sampleConv.language, 'zh-DJ');
  assert.equal(sampleConv.penpalId, 'shen');
  assert.equal(sampleConv.messages.length, 3);

  const [greeting, userTurn, penpalReply] = sampleConv.messages;
  assertValidPinyinSegments(greeting.text, greeting.segments, 'sample.greeting');
  assertValidPinyinSegments(userTurn.text, userTurn.segments, 'sample.userTurn');
  assertValidPinyinSegments(penpalReply.text, penpalReply.segments, 'sample.penpalReply');

  // Sample upgrades polite Chinese into fiery short-drama clapbacks
  assert.ok(userTurn.text.includes('不好意思'));
  assert.ok(userTurn.recast);
  assertValidPinyinSegments(userTurn.recast.text, userTurn.recast.segments, 'sample.recast');
  assert.ok(userTurn.recast.text.includes('天经地义'));
  assert.ok(userTurn.recast.text.includes('老子跟你没完'));
  assert.ok(userTurn.fluency?.upgradeSuggestion?.text.includes('我跟你拼命'));
  assert.ok(userTurn.mixedLanguageBridges && userTurn.mixedLanguageBridges.length >= 2);
  assert.ok(userTurn.pronunciationCue);

  // Penpal reply expressionNotes
  const notes = penpalReply.expressionNotes ?? [];
  assert.ok(notes.length >= 3);
  for (const note of notes) {
    assertValidPinyinSegments(note.expression, note.segments, `sample.note(${note.expression})`);
  }

  const samplePhrase = sample.phrases.find((p) => p.language === 'zh-DJ');
  assert.ok(samplePhrase);
  assertValidPinyinSegments(samplePhrase.text, samplePhrase.segments, 'samplePhrase');

  // Everyday Moments (4)
  const moments = EVERYDAY_MOMENTS['zh-DJ'];
  assert.equal(moments.length, 4);
  for (const m of moments) {
    assert.equal(m.language, 'zh-DJ');
    assertValidPinyinSegments(m.openingMessage.text, m.openingMessage.segments, `${m.id}.opening`);
    for (const kp of m.openingMessage.keyPhrases ?? []) {
      assertValidPinyinSegments(kp.text, kp.segments, `${m.id}.kp(${kp.text})`);
    }
    assert.ok(m.pocketPhrases.length >= 4);
    for (const p of m.pocketPhrases) {
      assertValidPinyinSegments(p.text, p.segments, `${m.id}.pocket(${p.text})`);
    }
  }

  // Curated Echo Items (5) + 5 bespoke offlineEchoDemoCoach items
  const echoItems = CURATED_ECHO_ITEMS['zh-DJ'];
  assert.equal(echoItems.length, 5);
  const fallbackCoach = getOfflineEchoDemoCoach({
    id: 'custom_probe_zh_dj',
    language: 'zh-DJ',
    text: '天经地义！',
    segments: [{ text: '天经地义', reading: 'tiānjīng dìyì' }, { text: '！' }],
    meaning: 'Only right and proper!',
    contextHint: 'Test probe',
    source: 'phrasebook',
  });
  let bespokeCount = 0;
  for (const item of echoItems) {
    assert.equal(item.language, 'zh-DJ');
    assertValidPinyinSegments(item.text, item.segments, item.id);
    const coach = getOfflineEchoDemoCoach(item);
    assert.equal(coach.heardText, item.text);
    assert.ok(coach.soundSpotlights && coach.soundSpotlights.length >= 1);
    if (coach.warmFeedback !== fallbackCoach.warmFeedback) {
      bespokeCount += 1;
    }
  }
  assert.ok(bespokeCount >= 4, `Expected >= 4 bespoke offline echo demos, got ${bespokeCount}`);
  assert.equal(buildPracticeDeck('zh-DJ', []).length, 5);

  // Flashcards (9) & Accent Cards (6)
  const flashcards = VOCAB_FLASHCARDS['zh-DJ'];
  assert.ok(flashcards.length >= 8);
  for (const card of flashcards) {
    assert.equal(card.language, 'zh-DJ');
    assertValidPinyinSegments(card.frontText, card.frontSegments, `${card.id}.front`);
    assertValidPinyinSegments(card.exampleText, card.exampleSegments, `${card.id}.example`);
  }

  const accentCards = ACCENT_DRILL_CARDS['zh-DJ'];
  assert.equal(accentCards.length, 6);
  for (const card of accentCards) {
    assertValidPinyinSegments(card.targetPhrase, card.segments, card.id);
    assert.ok(card.mouthFeelCue.trim().length >= 30);
  }

  // Offline Reply Sparks (4)
  const sparks = OFFLINE_REPLY_SPARKS['zh-DJ'];
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assertValidPinyinSegments(spark.text, spark.segments, `spark(${spark.text})`);
  }

  // All signature phrases appear across the pack corpus
  const combinedCorpus = [
    ZH_DJ_PACK.profile.greeting.text,
    ...sampleConv.messages.flatMap((m) => [m.text, m.recast?.text ?? '']),
    ...moments.flatMap((m) => [m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)]),
    ...echoItems.map((e) => e.text),
    ...flashcards.flatMap((c) => [c.frontText, c.exampleText]),
    ...accentCards.map((c) => c.targetPhrase),
    ...sparks.map((s) => s.text),
  ].join(' ');
  for (const marker of [
    '天经地义',
    '老子跟你没完',
    '我跟你拼命',
    '岂有此理',
    '你给我等着',
    '哼，有意思',
    '忍无可忍',
    '不知好歹',
    '区区',
    '三十年河东',
    '三十年河西',
    '三分钟内',
    '你成功引起了我的注意',
  ]) {
    assert.ok(combinedCorpus.includes(marker), `zh-DJ corpus must include "${marker}"`);
  }

  // Offline word lookup resolves user's top three signature phrases cleanly
  for (const phrase of ['天经地义', '老子跟你没完', '我跟你拼命']) {
    const hit = lookupWordLocally(phrase, 'zh-DJ');
    assert.ok(hit && hit.meaning.trim().length > 0, `lookupWordLocally must resolve "${phrase}"`);
  }
});

test('zh-DJ prompts, Camera Lens sample signs (hit-testing), Clarification hints, 5-tier Level Check, Starter Facts, and 9-locale i18n all work cleanly', () => {
  // Prompts & parser
  const talkPrompt = buildPenpalSystemInstruction('zh-DJ', 'growing', undefined, 'en');
  assert.match(talkPrompt, /Shen/);
  assert.match(talkPrompt, /沈总/);
  assert.match(talkPrompt, /天经地义/);
  assert.match(talkPrompt, /老子跟你没完/);
  assert.match(talkPrompt, /我跟你拼命/);
  assert.match(talkPrompt, /ACTUALLY RESPOND TO THE USER FIRST/);
  assert.match(talkPrompt, /OPTIONAL seasoning ONLY/);

  const seedlingPrompt = buildPenpalSystemInstruction('zh-DJ', 'seedling', undefined, 'en');
  assert.match(seedlingPrompt, /NEVER force an unrelated catchphrase/);

  const echoPrompt = buildEchoCoachPrompt('zh-DJ', '老子跟你没完！', "We're not done!", 'echo');
  assert.match(echoPrompt, /Shen/);
  assert.match(echoPrompt, /soundSpotlights/);

  const camPrompt = buildCameraTranslationPrompt('zh-DJ', 'capture');
  assert.match(camPrompt, /短剧中文/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('zh-DJ'));

  const normalized = normalizeSegments(
    [
      { text: '天经地义', reading: 'tiānjīng dìyì' },
      { text: '！', reading: '!' },
      { text: ' boba ', reading: 'boba' },
      { text: '我跟你拼命', reading: 'wǒ gēn nǐ pīnmìng' },
    ],
    '天经地义！ boba 我跟你拼命',
    'zh-DJ',
  );
  assert.deepEqual(normalized, [
    { text: '天经地义', reading: 'tiānjīng dìyì' },
    { text: '！' },
    { text: ' boba ' },
    { text: '我跟你拼命', reading: 'wǒ gēn nǐ pīnmìng' },
  ]);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '岂有此理！',
      heardSegments: [{ text: '岂有此理', reading: 'qǐyǒu cǐlǐ' }, { text: '！' }],
      mixedLanguageBridges: [],
      penpalReplyText: '哼，有意思，你成功引起了我的注意。',
      penpalReplySegments: [
        { text: '哼', reading: 'hēng' },
        { text: '，' },
        { text: '有意思', reading: 'yǒu yìsi' },
        { text: '，' },
        { text: '你成功引起了我的注意', reading: 'nǐ chénggōng yǐnqǐ le wǒ de zhùyì' },
        { text: '。' },
      ],
      penpalReplyMeaning: "Hmph, interesting — you've successfully caught my attention.",
      keyPhrases: [{ text: '哼，有意思', meaning: 'Hmph, interesting' }],
    }),
    'zh-DJ',
  );
  assert.equal(parsedTurn.heardText, '岂有此理！');
  assert.equal(parsedTurn.penpalReplyText, '哼，有意思，你成功引起了我的注意。');

  const camParsed = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'zh-DJ',
      sceneSummary: 'Boba shop drama rules',
      fullTranslation: 'Queue for milk tea — heaven’s law',
      blocks: [
        {
          originalText: '天经地义！',
          segments: [
            { text: '天经地义', reading: 'tiānjīng dìyì' },
            { text: '！', reading: '!' },
          ],
          translation: 'Law of heaven and earth!',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 800 },
          words: [{ text: '天经地义', reading: 'tiānjīng dìyì', meaning: 'only right and proper' }],
        },
      ],
    }),
    'zh-DJ',
  );
  assert.equal(camParsed.detectedLanguage, 'zh-DJ');

  // Camera Sample Signs (2) with non-overlapping boxes & hit-testing
  const signs = CAMERA_SAMPLE_SIGNS['zh-DJ'];
  assert.equal(signs.length, 2);
  for (const sign of signs) {
    assert.equal(sign.language, 'zh-DJ');
    assert.equal(sign.result.detectedLanguage, 'zh-DJ');
    assert.equal(sign.result.blocks.length, 4);
    for (const block of sign.result.blocks) {
      assertValidPinyinSegments(block.originalText, block.segments, `${sign.id}.${block.id}`);
      // Verify sibling word boxes inside block never overlap
      for (let i = 0; i < block.words.length; i += 1) {
        const w = block.words[i];
        assert.ok(w.box);
        assert.ok(w.box.ymin >= block.box.ymin && w.box.ymax <= block.box.ymax);
        assert.ok(w.box.xmin >= block.box.xmin && w.box.xmax <= block.box.xmax);
        assert.ok(w.reading && PINYIN_TONE_MARK_REGEX.test(w.reading));
        for (let j = i + 1; j < block.words.length; j += 1) {
          const other = block.words[j];
          assert.ok(other.box);
          const overlapX = w.box.xmin < other.box.xmax && other.box.xmin < w.box.xmax;
          const overlapY = w.box.ymin < other.box.ymax && other.box.ymin < w.box.ymax;
          assert.equal(
            overlapX && overlapY,
            false,
            `${sign.id}: word boxes "${w.text}" and "${other.text}" must not overlap`,
          );
        }
        const cx = ((w.box.xmin + w.box.xmax) / 2 / 1000) * 390;
        const cy = ((w.box.ymin + w.box.ymax) / 2 / 1000) * 520;
        const hit = findHitWordAtPoint(cx, cy, sign.result.words, 390, 520);
        assert.equal(hit?.id, w.id, `Expected center tap on "${w.text}" to hit ${w.id}`);
      }
    }
  }

  // Clarification hints
  const fallbackHints = buildClarificationHints('zh-DJ');
  assert.equal(fallbackHints.length, 3);
  for (const h of fallbackHints) {
    assertValidPinyinSegments(h.text, h.segments, `clarify.${h.id}`);
  }
  const greetingMsg: TurnMessage = {
    ...PENPALS['zh-DJ'].greeting,
    id: 'zh_dj_greet',
    createdAt: '2026-12-29T00:00:00Z',
  };
  assert.ok(extractClarificationWords(greetingMsg).length >= 2);

  // 5-tier Level Check prompts
  const levelPrompts = LEVEL_CHECK_PROMPTS['zh-DJ'];
  assert.deepEqual(
    levelPrompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const lp of levelPrompts) {
    assertValidPinyinSegments(lp.promptText, lp.segments, lp.id);
  }
  assert.match(buildLevelCheckPrompt('zh-DJ', levelPrompts, 'en'), /Shen/);
  const estimate = estimateLevelOffline('zh-DJ', [
    {
      promptId: 'level_zh_dj_1',
      tier: 'seedling',
      promptText: levelPrompts[1].promptText,
      spokenText: '岂有此理！排队买奶茶天经地义，老子跟你没完！',
      durationMs: 4200,
    },
  ]);
  assert.ok(estimate.recommendedLevel);

  // Starter penpal facts (1 fresh + 1 fading)
  const nowIso = '2026-12-29T12:00:00.000Z';
  const starterFacts = getStarterPenpalFacts('zh-DJ', nowIso);
  assert.equal(starterFacts.length, 2);
  assert.deepEqual(
    starterFacts.map((f) => getFactFreshnessStage(f, Date.parse(nowIso))),
    ['fresh', 'fading'],
  );

  // 9-locale i18n languageNames['zh-DJ']
  const locales = Object.keys(UI_TRANSLATIONS) as UiLocale[];
  assert.equal(locales.length, 9);
  for (const locale of locales) {
    assert.ok(
      UI_TRANSLATIONS[locale].languageNames['zh-DJ']?.trim().length > 0,
      `${locale}.languageNames['zh-DJ'] must be populated`,
    );
  }
  assert.equal(UI_TRANSLATIONS.en.languageNames['zh-DJ'], 'Short-Drama Chinese');
  assert.equal(UI_TRANSLATIONS['zh-TW'].languageNames['zh-DJ'], '短劇中文');
  assert.equal(UI_TRANSLATIONS['zh-CN'].languageNames['zh-DJ'], '短剧中文');
  assert.equal(UI_TRANSLATIONS.yue.languageNames['zh-DJ'], '短劇中文');
  assert.equal(UI_TRANSLATIONS.ja.languageNames['zh-DJ'], 'ショートドラマ中国語');
  assert.equal(UI_TRANSLATIONS.fr.languageNames['zh-DJ'], 'Chinois drama');
  assert.equal(UI_TRANSLATIONS.ko.languageNames['zh-DJ'], '숏드라마 중국어');
  assert.equal(UI_TRANSLATIONS.es.languageNames['zh-DJ'], 'Chino de drama corto');
  assert.equal(UI_TRANSLATIONS.de.languageNames['zh-DJ'], 'Kurz-Drama-Chinesisch');
});
