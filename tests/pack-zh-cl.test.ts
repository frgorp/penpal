import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
import {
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
import { ZH_CL_PACK } from '../src/languages/packs/zh-CL.ts';
import {
  ALL_LANGUAGES,
  BONUS_LANGUAGES,
  buildDefaultLevels,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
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
import type { TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { findHitWordAtPoint } from '../src/utils/cameraGeometry.ts';

const CJK_IDEOGRAPH_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2a6df}]/u;
const PINYIN_TONE_MARK_REGEX = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i;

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

test('zh-CL (Moqing · 墨卿) pack is registered in CORE_LANGUAGES with exact profile, palette, and pure-TS hygiene', () => {
  assert.equal(isSupportedLanguageCode('zh-CL'), true);
  assert.equal(LANGUAGE_PACKS['zh-CL'], ZH_CL_PACK);
  assert.equal(getLanguagePack('zh-CL'), ZH_CL_PACK);

  assert.ok(CORE_LANGUAGES.includes('zh-CL'));
  assert.ok(ALL_LANGUAGES.includes('zh-CL'));
  assert.equal(BONUS_LANGUAGES.includes('zh-CL'), false);
  assert.ok(getVisibleLanguages(false).includes('zh-CL'));
  assert.ok(getVisibleLanguages(true).includes('zh-CL'));

  assert.equal(ZH_CL_PACK.code, 'zh-CL');
  assert.equal(ZH_CL_PACK.family, 'chinese');
  assert.equal(ZH_CL_PACK.familyLabel, 'Chinese');
  assert.equal(ZH_CL_PACK.category, 'classic');
  assert.equal(Boolean(ZH_CL_PACK.hiddenByDefault), false);
  assert.equal(ZH_CL_PACK.rubySystem, 'pinyin');
  assert.equal(ZH_CL_PACK.rubyLabel, '拼音');
  assert.equal(supportsRubyReadings('zh-CL'), true);
  assert.equal(getRubyLabel('zh-CL'), '拼音');
  assert.deepEqual(ZH_CL_PACK.constructFeatures, ['idiom', 'concept']);

  const moqing = PENPALS['zh-CL'];
  assert.equal(moqing.id, 'moqing');
  assert.equal(moqing.language, 'zh-CL');
  assert.equal(moqing.name, 'Moqing');
  assert.equal(moqing.nativeName, '墨卿');
  assert.equal(moqing.languageLabel, 'Imperial Chinese');
  assert.equal(moqing.nativeLanguageLabel, '古風文言');
  assert.equal(moqing.city, 'Chang’an');
  assert.equal(moqing.speechLocale, 'zh-CN');
  assert.equal(moqing.geminiVoiceName, 'Orus');
  assert.equal(moqing.accent, '#8E6A2E');
  assert.equal(moqing.accentDark, '#DFB76B');
  assert.equal(moqing.accentSoft, '#FBF4E4');
  assert.equal(moqing.accentSoftDark, '#302614');
  assert.equal(moqing.monogram, '墨');
  assert.equal(getPenpalAccent('zh-CL', false), '#8E6A2E');
  assert.equal(getPenpalAccent('zh-CL', true), '#DFB76B');

  assert.equal(buildDefaultLevels()['zh-CL'], 'seedling');
  assert.equal(DEFAULT_SETTINGS.levels['zh-CL'], 'seedling');
  assert.ok(DEFAULT_SETTINGS.enabledLanguages.includes('zh-CL'));

  assert.match(ZH_CL_PACK.ttsDialectCue, /古風文言/);
  assert.match(ZH_CL_PACK.ttsDialectCue, /Tang-dynasty/);

  assertValidPinyinSegments(moqing.greeting.text, moqing.greeting.segments, 'greeting');
  for (const kp of moqing.greeting.keyPhrases ?? []) {
    assertValidPinyinSegments(kp.text, kp.segments, `greeting.keyPhrase(${kp.text})`);
  }

  // Ensure pack module stays 100% pure TS (no React Native, Expo, or Firebase imports)
  const packSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/languages/packs/zh-CL.ts'),
    'utf8',
  );
  assert.doesNotMatch(packSource, /from ['"](react-native|expo|firebase)/);
});

test('zh-CL prompts propagate Moqing persona, idiom lore rules, mouth-feel cadence, and fluency guidance', () => {
  const talkPrompt = buildPenpalSystemInstruction('zh-CL', 'growing', undefined, 'en');
  assert.match(talkPrompt, /Moqing/);
  assert.match(talkPrompt, /墨卿/);
  assert.match(talkPrompt, /古風文言/);
  assert.match(talkPrompt, /literalMeaning/);
  assert.match(talkPrompt, /everydayEquivalent/);
  assert.match(talkPrompt, /chéngyǔ|成語/);
  assert.match(talkPrompt, /2\+2/);
  assert.match(talkPrompt, /A touch modern for Chang’an/i);
  assert.match(talkPrompt, /Pinyin/i);

  const talkPromptTw = buildPenpalSystemInstruction('zh-CL', 'seedling', undefined, 'zh-TW');
  assert.match(talkPromptTw, /Traditional Chinese \(繁體中文\)/);

  const echoPrompt = buildEchoCoachPrompt(
    'zh-CL',
    '今日天朗氣清，豈不美哉？',
    'Today the sky is clear and the air crisp — how delightful!',
    'echo',
  );
  assert.match(echoPrompt, /Moqing/);
  assert.match(echoPrompt, /2\+2/);
  assert.match(echoPrompt, /soundSpotlights/);

  const camPrompt = buildCameraTranslationPrompt('zh-CL', 'capture');
  assert.match(camPrompt, /古風文言/);
  assert.match(camPrompt, /清風茶肆/);
  assert.match(camPrompt, /Pinyin/i);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('zh-CL'));

  // Segment normalization keeps tone-marked Pinyin on CJK and strips non-CJK readings
  const normalized = normalizeSegments(
    [
      { text: '塞翁失馬', reading: 'sài wēng shī mǎ' },
      { text: '，', reading: ',' },
      { text: ' oolong ', reading: 'oolong' },
      { text: '豈不美哉', reading: 'qǐ bù měi zāi' },
    ],
    '塞翁失馬， oolong 豈不美哉',
    'zh-CL',
  );
  assert.deepEqual(normalized, [
    { text: '塞翁失馬', reading: 'sài wēng shī mǎ' },
    { text: '，' },
    { text: ' oolong ' },
    { text: '豈不美哉', reading: 'qǐ bù měi zāi' },
  ]);

  // Turn response parser handles fluency upgrade + idiom expressionNotes cleanly
  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '今天天氣真好',
      heardSegments: [
        { text: '今天', reading: 'jīntiān' },
        { text: '天氣', reading: 'tiānqì' },
        { text: '真好', reading: 'zhēn hǎo' },
      ],
      mixedLanguageBridges: [],
      penpalReplyText: '善哉！今日天朗氣清，豈不美哉？',
      penpalReplySegments: [
        { text: '善哉', reading: 'shànzāi' },
        { text: '！' },
        { text: '今日', reading: 'jīnrì' },
        { text: '天朗氣清', reading: 'tiān lǎng qì qīng' },
        { text: '，' },
        { text: '豈不美哉', reading: 'qǐ bù měi zāi' },
        { text: '？' },
      ],
      penpalReplyMeaning: 'Splendid! Bright sky and crisp air today — how delightful!',
      keyPhrases: [{ text: '天朗氣清', meaning: 'clear sky and crisp air' }],
      fluency: {
        tier: 2,
        vibeLabel: 'A touch modern for Chang’an!',
        upgradeSuggestion: {
          text: '今日天朗氣清，甚好甚好！',
          segments: [
            { text: '今日', reading: 'jīnrì' },
            { text: '天朗氣清', reading: 'tiān lǎng qì qīng' },
            { text: '，' },
            { text: '甚好甚好', reading: 'shènhǎo shènhǎo' },
            { text: '！' },
          ],
          meaning: 'Today the sky is clear and air crisp — most splendid!',
        },
      },
      expressionNotes: [
        {
          expression: '天朗氣清',
          segments: [{ text: '天朗氣清', reading: 'tiān lǎng qì qīng' }],
          kind: 'idiom',
          literalMeaning: 'Literally: “The sky is bright and the air is pure”',
          explanation: 'From Wang Xizhi’s 353 CE Orchid Pavilion Preface.',
          everydayEquivalent: '今天天氣晴朗清爽',
        },
      ],
    }),
    'zh-CL',
  );
  assert.equal(parsedTurn.fluency?.tier, 2);
  assert.equal(parsedTurn.fluency?.vibeLabel, 'A touch modern for Chang’an!');
  assert.equal(parsedTurn.expressionNotes?.length, 1);
  assert.equal(parsedTurn.expressionNotes?.[0].kind, 'idiom');
  assert.ok(parsedTurn.expressionNotes?.[0].literalMeaning?.includes('bright'));
  assert.ok(parsedTurn.expressionNotes?.[0].everydayEquivalent?.includes('天氣晴朗'));

  // Camera translation parser handles zh-CL cleanly
  const camParsed = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'zh-CL',
      sceneSummary: 'Chang’an teahouse plaque',
      fullTranslation: 'Brewing tea to welcome guests',
      blocks: [
        {
          originalText: '烹茶待客！',
          segments: [
            { text: '烹茶', reading: 'pēngchá' },
            { text: '待客', reading: 'dàikè' },
            { text: '！', reading: '!' },
          ],
          translation: 'Brewing tea to welcome guests!',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 800 },
          words: [{ text: '烹茶', reading: 'pēngchá', meaning: 'brew tea' }],
        },
      ],
    }),
    'zh-CL',
  );
  assert.equal(camParsed.detectedLanguage, 'zh-CL');
  assert.deepEqual(camParsed.blocks[0].segments, [
    { text: '烹茶', reading: 'pēngchá' },
    { text: '待客', reading: 'dàikè' },
    { text: '！' },
  ]);
});

test('sample_zh_cl_changan_tea has Fluency upgrade, mouth-feel cue, and rich idiom expressionNotes for 天朗氣清 & 不亦樂乎', () => {
  const { conversations, phrases } = createSampleConversations();
  const sampleConv = conversations.find((c) => c.id === 'sample_zh_cl_changan_tea');
  assert.ok(sampleConv, 'Expected sample_zh_cl_changan_tea in createSampleConversations()');
  assert.equal(sampleConv.language, 'zh-CL');
  assert.equal(sampleConv.penpalId, 'moqing');
  assert.equal(sampleConv.messages.length, 3);

  const [greeting, userTurn, penpalReply] = sampleConv.messages;
  assertValidPinyinSegments(greeting.text, greeting.segments, 'sample.greeting');
  assertValidPinyinSegments(userTurn.text, userTurn.segments, 'sample.userTurn');
  assertValidPinyinSegments(penpalReply.text, penpalReply.segments, 'sample.penpalReply');

  // User turn: modern Mandarin recast to classical phrasing + bridges + fluency + mouth-feel cue
  assert.ok(userTurn.recast, 'sample userTurn must include classical recast');
  assertValidPinyinSegments(userTurn.recast.text, userTurn.recast.segments, 'sample.userTurn.recast');
  assert.ok(userTurn.recast.text.includes('天朗氣清'));
  assert.ok(userTurn.mixedLanguageBridges && userTurn.mixedLanguageBridges.length >= 2);
  for (const bridge of userTurn.mixedLanguageBridges) {
    assert.ok(bridge.segments);
    assertValidPinyinSegments(bridge.target, bridge.segments, `sample.bridge(${bridge.target})`);
  }

  assert.ok(userTurn.pronunciationCue, 'sample userTurn must include mouth-feel cadence cue');
  assert.ok(userTurn.pronunciationCue.mouthFeelCue.includes('2+2'));

  assert.ok(userTurn.fluency, 'sample userTurn must include fluency assessment');
  assert.equal(userTurn.fluency.tier, 2);
  assert.match(userTurn.fluency.vibeLabel, /A touch modern for Chang’an/i);
  assert.ok(userTurn.fluency.upgradeSuggestion);
  assertValidPinyinSegments(
    userTurn.fluency.upgradeSuggestion.text,
    userTurn.fluency.upgradeSuggestion.segments,
    'sample.fluency.upgradeSuggestion',
  );

  // Penpal reply: rich idiom lore notes unpacking 天朗氣清 & 不亦樂乎
  const notes = penpalReply.expressionNotes ?? [];
  assert.ok(notes.length >= 2, 'sample penpal reply must include at least 2 idiom expressionNotes');
  for (const note of notes) {
    assert.equal(note.kind, 'idiom');
    assertValidPinyinSegments(note.expression, note.segments, `sample.note(${note.expression})`);
    assert.ok(note.literalMeaning && note.literalMeaning.trim().length > 0);
    assert.ok(note.explanation.trim().length > 20);
    assert.ok(note.everydayEquivalent && note.everydayEquivalent.trim().length > 0);
  }
  const noteExpressions = notes.map((n) => n.expression);
  assert.ok(noteExpressions.includes('天朗氣清'));
  assert.ok(noteExpressions.includes('不亦樂乎'));

  // Sample phrase
  const samplePhrase = phrases.find((p) => p.language === 'zh-CL');
  assert.ok(samplePhrase, 'Expected sample phrase for zh-CL');
  assertValidPinyinSegments(samplePhrase.text, samplePhrase.segments, 'samplePhrase');
});

test('zh-CL Everyday Moments (4), Curated Echo Items (5), Flashcards (13), Sparks (4), and polyphone Pinyin accuracy', () => {
  const moments = EVERYDAY_MOMENTS['zh-CL'];
  assert.equal(moments.length, 4);
  const momentTitles = moments.map((m) => m.title).join(' | ');
  for (const expected of ['曲江品茶', '長安西市', '飛花令·對成語', '城門偶遇']) {
    assert.ok(momentTitles.includes(expected), `Expected moment title containing "${expected}"`);
  }
  for (const moment of moments) {
    assert.equal(moment.language, 'zh-CL');
    assertValidPinyinSegments(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    for (const kp of moment.openingMessage.keyPhrases ?? []) {
      assertValidPinyinSegments(kp.text, kp.segments, `${moment.id}.kp(${kp.text})`);
    }
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const p of moment.pocketPhrases) {
      assertValidPinyinSegments(p.text, p.segments, `${moment.id}.pocket(${p.text})`);
    }
  }

  const echoItems = CURATED_ECHO_ITEMS['zh-CL'];
  assert.equal(echoItems.length, 5);
  for (const item of echoItems) {
    assert.equal(item.language, 'zh-CL');
    assertValidPinyinSegments(item.text, item.segments, item.id);
  }

  // Offline Echo Demo Coach works for curated + custom items
  const demo1 = getOfflineEchoDemoCoach(echoItems[0]);
  assert.equal(demo1.heardText, echoItems[0].text);
  assert.equal(demo1.soundSpotlights?.length, 1);
  assert.match(demo1.soundSpotlights?.[0].soundLabel ?? '', /2\+2/);

  const demoFallback = getOfflineEchoDemoCoach(echoItems[4]);
  assert.equal(demoFallback.heardText, echoItems[4].text);
  assert.equal(demoFallback.soundSpotlights?.length, 1);

  const deck = buildPracticeDeck('zh-CL', []);
  assert.equal(deck.length, 5);

  const flashcards = VOCAB_FLASHCARDS['zh-CL'];
  assert.equal(flashcards.length, 13);
  assert.equal(ZH_CL_PACK.conjugationCards, undefined);
  for (const card of flashcards) {
    assert.equal(card.language, 'zh-CL');
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
    assert.ok(card.note && card.note.trim().length > 0);
    assertValidPinyinSegments(card.frontText, card.frontSegments, `${card.id}.front`);
    assertValidPinyinSegments(card.exampleText, card.exampleSegments, `${card.id}.example`);
  }

  const sparks = OFFLINE_REPLY_SPARKS['zh-CL'];
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assert.ok(spark.meaning.trim().length > 0);
    assert.ok(spark.vibe && spark.vibe.trim().length > 0);
    assertValidPinyinSegments(spark.text, spark.segments, `spark(${spark.text})`);
  }

  // Verify all core classical expressions & chéngyǔ appear across the pack
  const combinedCorpus = [
    ZH_CL_PACK.profile.greeting.text,
    ...moments.flatMap((m) => [m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)]),
    ...echoItems.map((e) => e.text),
    ...flashcards.flatMap((c) => [c.frontText, c.exampleText]),
    ...sparks.map((s) => s.text),
  ].join(' ');
  for (const marker of [
    '在下',
    '閣下',
    '敢問',
    '甚好',
    '善哉',
    '豈不美哉',
    '然也',
    '幸會',
    '久仰',
    '不亦樂乎',
    '天朗氣清',
    '畫龍點睛',
    '塞翁失馬',
    '一舉兩得',
    '世外桃源',
    '曲徑通幽',
  ]) {
    assert.ok(
      combinedCorpus.includes(marker),
      `zh-CL pack corpus should include authentic classical expression "${marker}"`,
    );
  }

  // Critical classical polyphone Pinyin accuracy checks
  const saiwengCard = flashcards.find((c) => c.frontText === '塞翁失馬');
  assert.equal(saiwengCard?.frontSegments[0].reading, 'sài wēng shī mǎ');
  const qujingCard = flashcards.find((c) => c.frontText === '曲徑通幽');
  assert.equal(qujingCard?.frontSegments[0].reading, 'qū jìng tōng yōu');
  const changanSeg = ZH_CL_PACK.profile.greeting.segments.find((s) => s.text === '長安');
  assert.equal(changanSeg?.reading, 'Cháng’ān');
  const buYiLeHuSeg = ZH_CL_PACK.profile.greeting.segments.find((s) => s.text === '不亦樂乎');
  assert.equal(buYiLeHuSeg?.reading, 'bú yì lè hū');
});

test('zh-CL Camera Sample Signs (2) have aligned 0..1000 boxes, hit-testing, and tone-marked Pinyin', () => {
  const signs = CAMERA_SAMPLE_SIGNS['zh-CL'];
  assert.equal(signs.length, 2);

  const allSignText = signs
    .flatMap((s) => [s.title, s.subtitle, ...s.result.blocks.map((b) => b.originalText)])
    .join(' ');
  for (const expected of ['清風茶肆', '烹茶待客', '豈不美哉', '溫故知新', '學而時習', '不亦樂乎']) {
    assert.ok(allSignText.includes(expected), `Expected camera sample sign text "${expected}"`);
  }

  for (const sign of signs) {
    assert.equal(sign.language, 'zh-CL');
    assert.equal(sign.result.detectedLanguage, 'zh-CL');
    assert.ok(sign.result.blocks.length >= 4);
    assert.ok(sign.result.words.length >= 5);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertValidPinyinSegments(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.ok(word.box, `${sign.id}.${word.id} must have a normalized box`);
        assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
        assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);
        assert.ok(word.box.ymax > word.box.ymin && word.box.xmax > word.box.xmin);
        assert.ok(
          word.reading && PINYIN_TONE_MARK_REGEX.test(word.reading),
          `${sign.id}.${word.id} must include tone-marked Pinyin`,
        );
        assert.ok(word.note && word.note.trim().length > 0);

        const centerX = ((word.box.xmin + word.box.xmax) / 2 / 1000) * 390;
        const centerY = ((word.box.ymin + word.box.ymax) / 2 / 1000) * 520;
        const hit = findHitWordAtPoint(centerX, centerY, sign.result.words, 390, 520);
        assert.equal(
          hit?.id,
          word.id,
          `Expected tapping center of "${word.text}" (${word.id}) to hit itself in ${sign.id}`,
        );
      }
    }
  }
});

test('zh-CL Clarification Hints use 「<X>」作何解？, 敢問閣下可否再言一遍？, 請緩言之 and slot greeting words dynamically', () => {
  const fallbackHints = buildClarificationHints('zh-CL');
  assert.equal(fallbackHints.length, 3);
  assert.deepEqual(
    fallbackHints.map((h) => h.kind),
    ['meaning', 'repeat', 'slower'],
  );
  assert.equal(fallbackHints[0].text, '「此語」作何解？');
  assert.equal(fallbackHints[1].text, '敢問閣下可否再言一遍？');
  assert.equal(fallbackHints[2].text, '請緩言之');
  for (const hint of fallbackHints) {
    assertValidPinyinSegments(hint.text, hint.segments, `clarify.fallback.${hint.id}`);
  }

  const greetingMsg: TurnMessage = {
    ...PENPALS['zh-CL'].greeting,
    id: 'zh_cl_greet',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMsg);
  assert.ok(extracted.length >= 2);
  assert.equal(extracted[0].text, '不亦樂乎');
  assert.equal(extracted[0].reading, 'bú yì lè hū');

  const fromGreeting = buildClarificationHints('zh-CL', greetingMsg);
  assert.equal(fromGreeting[0].text, '「不亦樂乎」作何解？');
  assertValidPinyinSegments(fromGreeting[0].text, fromGreeting[0].segments, 'clarify.greeting');

  const customSlotted = buildClarificationHints('zh-CL', greetingMsg, {
    text: '畫龍點睛',
    reading: 'huà lóng diǎn jīng',
  });
  assert.equal(customSlotted[0].text, '「畫龍點睛」作何解？');
  assert.equal(customSlotted[0].meaning, 'What does “畫龍點睛” mean?');
  assertValidPinyinSegments(customSlotted[0].text, customSlotted[0].segments, 'clarify.custom');
});

test('zh-CL Level Check-In has 5 escalating prompts and works with buildLevelCheckPrompt & estimateLevelOffline', () => {
  const prompts = LEVEL_CHECK_PROMPTS['zh-CL'];
  assert.equal(prompts.length, 5);
  assert.deepEqual(
    prompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );

  for (const prompt of prompts) {
    assert.ok(prompt.meaning.trim().length > 0);
    assert.ok(prompt.cue.trim().length > 0);
    assertValidPinyinSegments(prompt.promptText, prompt.segments, prompt.id);
  }

  const checkPrompt = buildLevelCheckPrompt('zh-CL', prompts, 'en');
  assert.match(checkPrompt, /Moqing/);
  assert.match(checkPrompt, /古風文言/);
  assert.match(checkPrompt, /NEVER a graded placement test/i);

  const convEstimate = estimateLevelOffline('zh-CL', [
    {
      promptId: 'level_zh_cl_1',
      tier: 'seedling',
      promptText: prompts[1].promptText,
      spokenText: '幸會墨卿！在下甚喜清茶，今日甚好！',
      durationMs: 4200,
    },
    {
      promptId: 'level_zh_cl_2',
      tier: 'growing',
      promptText: prompts[2].promptText,
      spokenText: '前幾日在下漫步公園，天朗氣清，曲徑通幽，心曠神怡。',
      durationMs: 5600,
    },
    {
      promptId: 'level_zh_cl_3',
      tier: 'conversational',
      promptText: prompts[3].promptText,
      spokenText:
        '若得閒遊歷長安一日，在下欲先於曲江品茶賞花，再往西市品嘗胡餅與尋覓好墨，可謂一舉兩得，不亦樂乎！',
      durationMs: 8200,
    },
  ]);
  assert.equal(convEstimate.recommendedLevel, 'conversational');
  assert.match(convEstimate.summary, /Moqing/);
});
