import assert from 'node:assert/strict';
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
import { KO_PACK } from '../src/languages/packs/ko.ts';
import {
  ALL_LANGUAGES,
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
  fallbackSegmentText,
  normalizeSegments,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import {
  buildEchoCoachPrompt,
  buildLevelCheckPrompt,
  buildReplySparksPrompt,
  estimateLevelOffline,
} from '../src/services/practicePrompt.ts';
import type { TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { findHitWordAtPoint } from '../src/utils/cameraGeometry.ts';
import {
  applyRemoteSettings,
  buildDialectProgressSummary,
  groupConversationsByDialect,
  groupPhrasesByDialect,
  pickSyncableSettings,
} from '../src/utils/syncMerge.ts';

const HANGUL_REGEX = /[\uac00-\ud7a3\u1100-\u11ff\u3130-\u318f]/;

function assertKoreanSegmentsValid(text: string, segments: TextSegment[], label: string) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );
  for (const seg of segments) {
    if (seg.reading !== undefined) {
      assert.match(
        seg.reading,
        /^\[[\uac00-\ud7a3]+\]$/,
        `${label}: Korean spoken-form reading "${seg.reading}" on "${seg.text}" must be bracketed Hangul (no romanization)`,
      );
    }
  }
  if (text.includes(' ')) {
    assert.ok(segments.length >= 3, `${label}: Korean sentence should be word-segmented`);
  }
}

test('KO_PACK metadata, Minji profile, registry wiring, and ruby-free configuration match specification', () => {
  assert.equal(KO_PACK.code, 'ko');
  assert.equal(KO_PACK.family, 'korean');
  assert.equal(KO_PACK.familyLabel, 'Korean');
  assert.equal(KO_PACK.category, 'core');
  assert.equal(KO_PACK.hiddenByDefault, undefined);
  assert.equal(KO_PACK.rubySystem, 'none');
  assert.equal(KO_PACK.rubyLabel, undefined);
  assert.deepEqual(KO_PACK.constructFeatures, ['concept', 'idiom', 'slang']);

  // Registered in LANGUAGE_PACKS, CORE_LANGUAGES, ALL_LANGUAGES, PENPALS, DEFAULT_SETTINGS
  assert.equal(LANGUAGE_PACKS.ko, KO_PACK);
  assert.equal(getLanguagePack('ko'), KO_PACK);
  assert.equal(isSupportedLanguageCode('ko'), true);
  assert.ok(CORE_LANGUAGES.includes('ko'));
  assert.ok(ALL_LANGUAGES.includes('ko'));
  assert.ok(getVisibleLanguages(false).includes('ko'));
  assert.equal(supportsRubyReadings('ko'), false);
  assert.equal(getRubyLabel('ko'), undefined);
  assert.equal(DEFAULT_SETTINGS.levels.ko, 'seedling');
  assert.ok(DEFAULT_SETTINGS.enabledLanguages.includes('ko'));

  const minji = PENPALS.ko;
  assert.equal(minji.id, 'minji');
  assert.equal(minji.language, 'ko');
  assert.equal(minji.name, 'Minji');
  assert.equal(minji.nativeName, '민지');
  assert.equal(minji.languageLabel, 'Korean');
  assert.equal(minji.nativeLanguageLabel, '한국어');
  assert.equal(minji.city, 'Seoul');
  assert.equal(minji.speechLocale, 'ko-KR');
  assert.equal(minji.geminiVoiceName, 'Aoede');
  assert.equal(minji.accent, '#3B7A8C');
  assert.equal(minji.accentDark, '#6EC1D6');
  assert.equal(minji.accentSoft, '#E6F3F6');
  assert.equal(minji.accentSoftDark, '#172B31');
  assert.equal(minji.monogram, '민');
  assert.equal(getPenpalAccent('ko', false), '#3B7A8C');
  assert.equal(getPenpalAccent('ko', true), '#6EC1D6');

  assert.match(KO_PACK.ttsDialectCue, /Seoul Korean/);
  assert.match(KO_PACK.ttsDialectCue, /한국어/);
  assert.match(KO_PACK.ttsDialectCue, /해요체/);

  assertKoreanSegmentsValid(minji.greeting.text, minji.greeting.segments, 'greeting');
  assert.ok(HANGUL_REGEX.test(minji.greeting.text));
  assert.ok((minji.greeting.keyPhrases?.length ?? 0) >= 2);
  for (const kp of minji.greeting.keyPhrases ?? []) {
    assertKoreanSegmentsValid(kp.text, kp.segments, `greeting.kp(${kp.text})`);
    assert.ok(kp.meaning.trim().length > 0);
  }
});

test('KO_PACK sample conversation and saved phrase include bridges, recast, Fluency Meter, mouth-feel cue, and Expression Notes', () => {
  const sample = createSampleConversations();
  const koConv = sample.conversations.find((c) => c.id === 'sample_ko_han_river_coffee');
  assert.ok(koConv, 'Expected sample_ko_han_river_coffee in createSampleConversations()');
  assert.equal(koConv.language, 'ko');
  assert.equal(koConv.penpalId, 'minji');
  assert.equal(koConv.messages.length, 3);

  const [greeting, userTurn, replyTurn] = koConv.messages;
  assert.equal(greeting.role, 'penpal');
  assert.equal(userTurn.role, 'user');
  assert.equal(userTurn.inputMode, 'voice');
  assert.equal(replyTurn.role, 'penpal');

  for (const msg of koConv.messages) {
    assertKoreanSegmentsValid(msg.text, msg.segments, `sample.${msg.id}`);
  }

  // Mixed-language bridges & gentle recast
  assert.ok(userTurn.mixedLanguageBridges && userTurn.mixedLanguageBridges.length >= 2);
  assert.ok(userTurn.mixedLanguageBridges.some((b) => b.target === '아아'));
  assert.ok(userTurn.mixedLanguageBridges.some((b) => b.target === '한강'));
  for (const bridge of userTurn.mixedLanguageBridges) {
    assert.ok(bridge.segments && bridge.segments.length > 0);
    assertKoreanSegmentsValid(bridge.target, bridge.segments, `bridge(${bridge.target})`);
  }

  assert.ok(userTurn.recast);
  assertKoreanSegmentsValid(userTurn.recast.text, userTurn.recast.segments, 'sample.recast');
  assert.match(userTurn.recast.text, /아아/);
  assert.match(userTurn.recast.text, /한강/);

  // Mouth-feel pronunciation cue on ㄹ or tense consonant
  assert.ok(userTurn.pronunciationCue);
  assert.ok(userTurn.pronunciationCue.targetWord.includes('걸'));
  assert.match(userTurn.pronunciationCue.soundLabel, /ㄹ/);
  assert.match(userTurn.pronunciationCue.mouthFeelCue, /tongue/i);

  // 4-tier organic Fluency Meter with Seoul 해요체 upgrade suggestion
  assert.ok(userTurn.fluency);
  assert.equal(userTurn.fluency.tier, 2);
  assert.match(userTurn.fluency.vibeLabel, /해요체/);
  assert.ok(userTurn.fluency.upgradeSuggestion);
  assertKoreanSegmentsValid(
    userTurn.fluency.upgradeSuggestion.text,
    userTurn.fluency.upgradeSuggestion.segments,
    'sample.upgrade',
  );

  // Expression Notes covering real Korean concepts/slang
  assert.ok(replyTurn.expressionNotes && replyTurn.expressionNotes.length >= 3);
  const noteNames = replyTurn.expressionNotes.map((n) => n.expression);
  assert.ok(noteNames.includes('아아'));
  assert.ok(noteNames.includes('수고했어요'));
  assert.ok(noteNames.includes('눈치'));
  assert.match(replyTurn.text, /분위기 좋다/);
  for (const note of replyTurn.expressionNotes) {
    assertKoreanSegmentsValid(note.expression, note.segments, `exprNote(${note.expression})`);
    assert.ok(note.explanation.trim().length > 10);
  }

  // Sample saved phrase
  const koPhrase = sample.phrases.find((p) => p.language === 'ko');
  assert.ok(koPhrase, 'Expected a Korean sample saved phrase');
  assert.equal(koPhrase.conversationId, 'sample_ko_han_river_coffee');
  assertKoreanSegmentsValid(koPhrase.text, koPhrase.segments, 'samplePhrase');
});

test('KO_PACK provides 4 Everyday Moments, 5 Curated Echo items, 7 Vocab Flashcards, 4 Reply Sparks, and Offline Echo Coach', () => {
  const moments = EVERYDAY_MOMENTS.ko;
  assert.equal(moments.length, 4);

  const titles = moments.map((m) => m.title);
  assert.ok(titles.some((t) => t.includes('연남동 카페')));
  assert.ok(titles.some((t) => t.includes('포장마차 떡볶이')));
  assert.ok(titles.some((t) => t.includes('한강 치맥')));
  assert.ok(titles.some((t) => t.includes('서울 지하철')));

  for (const moment of moments) {
    assert.equal(moment.language, 'ko');
    assert.ok(moment.location.trim().length > 0);
    assert.ok(moment.settingSummary.trim().length > 10);
    assert.ok(moment.scenarioPrompt.trim().length > 20);
    assert.equal(moment.openingMessage.role, 'penpal');
    assert.ok(moment.openingMessage.meaning && moment.openingMessage.meaning.trim().length > 0);
    assertKoreanSegmentsValid(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const p of moment.pocketPhrases) {
      assertKoreanSegmentsValid(p.text, p.segments, `${moment.id}.pocket(${p.text})`);
      assert.ok(p.meaning.trim().length > 0);
    }
  }

  // 5 Curated Echo items + practice deck + offline Echo Demo Coach
  const echoItems = CURATED_ECHO_ITEMS.ko;
  assert.equal(echoItems.length, 5);
  for (const item of echoItems) {
    assert.equal(item.language, 'ko');
    assertKoreanSegmentsValid(item.text, item.segments, item.id);
    assert.ok(item.meaning.trim().length > 0);
    assert.ok(item.contextHint.trim().length > 0);

    const coach = getOfflineEchoDemoCoach(item);
    assert.equal(coach.heardText, item.text);
    assert.ok(coach.warmFeedback.trim().length > 0);
    assert.ok(coach.rhythmTip && coach.rhythmTip.trim().length > 0);
    assert.ok(coach.soundSpotlights && coach.soundSpotlights.length >= 1);
    assert.doesNotMatch(coach.warmFeedback, /\b\d+\s*\/\s*10\b|\b\d+%/);
  }

  const deck = buildPracticeDeck('ko', []);
  assert.equal(deck.length, 5);

  // 7 Vocab Flashcards + 12 Spoken Korean Conjugation Muscle cards
  const cards = VOCAB_FLASHCARDS.ko;
  assert.equal(cards.length, 7);
  assert.ok(
    KO_PACK.conjugationCards && KO_PACK.conjugationCards.length >= 12,
    'Expected at least 12 Korean spoken conjugationCards',
  );
  const cardFronts = cards.map((c) => c.frontText);
  for (const expected of ['아아', '눈치', '수고했어요', '분위기 좋다', '치맥']) {
    assert.ok(cardFronts.includes(expected), `Expected flashcard for "${expected}"`);
  }
  for (const card of cards) {
    assert.equal(card.language, 'ko');
    assertKoreanSegmentsValid(card.frontText, card.frontSegments, `${card.id}.front`);
    assertKoreanSegmentsValid(card.exampleText, card.exampleSegments, `${card.id}.example`);
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
  }

  // 4 Offline Reply Sparks
  const sparks = OFFLINE_REPLY_SPARKS.ko;
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assertKoreanSegmentsValid(spark.text, spark.segments, `spark(${spark.text})`);
    assert.ok(spark.meaning.trim().length > 0);
    assert.ok(spark.vibe && spark.vibe.trim().length > 0);
  }
});

test('KO_PACK Camera Lens sample signs have aligned 0..1000 boxes, hit-testing, and ruby-free words', () => {
  const signs = CAMERA_SAMPLE_SIGNS.ko;
  assert.equal(signs.length, 2);
  assert.match(signs[0].title, /오늘의 커피/);
  assert.match(signs[1].title, /떡볶이·순대·오뎅/);

  // Camera schema enum tracks ALL_LANGUAGES including 'ko'
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('ko'));

  for (const sign of signs) {
    assert.equal(sign.language, 'ko');
    assert.equal(sign.result.detectedLanguage, 'ko');
    assert.ok(sign.result.blocks.length >= 4);
    assert.ok(sign.result.words.length >= 8);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertKoreanSegmentsValid(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.equal(word.reading, undefined, `Korean word "${word.text}" must omit reading`);
        assert.ok(word.box, `Word "${word.text}" in ${sign.id} must have a box`);
        assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
        assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);
        assert.ok(word.box.ymax > word.box.ymin && word.box.xmax > word.box.xmin);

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

  // Camera prompt & response parsing strip any accidental reading on Korean words
  const camPrompt = buildCameraTranslationPrompt('ko', 'capture', 'en');
  assert.match(camPrompt, /Korean \(한국어, code "ko"\)/);
  assert.match(camPrompt, /Omit "reading" for Korean/);

  const parsedCam = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'ko',
      sceneSummary: 'Seoul café menu board',
      fullTranslation: 'Iced Americano',
      blocks: [
        {
          originalText: '아이스 아메리카노',
          segments: [
            { text: '아이스', reading: 'aiseu' },
            { text: ' ' },
            { text: '아메리카노', reading: 'amerikano' },
          ],
          translation: 'Iced Americano',
          box: { ymin: 120, xmin: 100, ymax: 260, xmax: 900 },
          words: [
            {
              text: '아메리카노',
              reading: 'amerikano',
              meaning: 'americano',
              box: { ymin: 130, xmin: 420, ymax: 250, xmax: 880 },
            },
          ],
        },
      ],
    }),
    'ko',
  );
  assert.equal(parsedCam.detectedLanguage, 'ko');
  assert.equal(parsedCam.blocks[0].segments[0].reading, 'aiseu');
  assert.equal(parsedCam.words[0].reading, undefined);
});

test('KO_PACK clarification hints, Level Check prompts, and Gemini prompt propagation work cleanly', () => {
  // Clarification hints fallback & dynamic slotting
  const fallbackHints = buildClarificationHints('ko');
  assert.equal(fallbackHints.length, 3);
  assert.deepEqual(
    fallbackHints.map((h) => h.kind),
    ['meaning', 'repeat', 'slower'],
  );
  assert.equal(fallbackHints[0].text, "'이 말' 무슨 뜻이에요?");
  assert.equal(fallbackHints[1].text, '다시 한 번 말해 줄래요?');
  assert.equal(fallbackHints[2].text, '조금만 천천히 말해 주세요');
  for (const hint of fallbackHints) {
    assertKoreanSegmentsValid(hint.text, hint.segments, `clarify.fallback.${hint.id}`);
  }

  const greetingMessage: TurnMessage = {
    ...PENPALS.ko.greeting,
    id: 'ko_greet_msg',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMessage);
  assert.ok(extracted.length >= 2 && extracted.length <= 5);
  assert.equal(extracted[0].text, '오늘 하루 어땠어요');

  const slotted = buildClarificationHints('ko', greetingMessage, '눈치');
  assert.equal(slotted[0].text, "'눈치' 무슨 뜻이에요?");
  assert.equal(slotted[0].meaning, 'What does “눈치” mean?');
  assertKoreanSegmentsValid(slotted[0].text, slotted[0].segments, 'clarify.slotted');

  // Level check prompts (5 escalating tiers) + offline estimator
  const prompts = LEVEL_CHECK_PROMPTS.ko;
  assert.deepEqual(
    prompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const p of prompts) {
    assertKoreanSegmentsValid(p.promptText, p.segments, p.id);
    assert.ok(p.meaning.trim().length > 0);
    assert.ok(p.cue.trim().length > 0);
  }

  const levelPrompt = buildLevelCheckPrompt('ko', prompts, 'en');
  assert.match(levelPrompt, /Minji/);
  assert.match(levelPrompt, /Korean \(한국어\)/);

  const growingEst = estimateLevelOffline('ko', [
    {
      promptId: 'level_ko_1',
      tier: 'seedling',
      promptText: prompts[1].promptText,
      spokenText: '안녕하세요 민지 씨, 저는 아이스 아메리카노 좋아해요!',
      durationMs: 3600,
    },
    {
      promptId: 'level_ko_2',
      tier: 'growing',
      promptText: prompts[2].promptText,
      spokenText: '지난 주말에 친구랑 한강에서 산책하고 떡볶이 먹었어요.',
      durationMs: 4800,
    },
  ]);
  assert.equal(growingEst.recommendedLevel, 'growing');

  // Talk, Echo Coach, and Reply Sparks prompt propagation
  const talkPrompt = buildPenpalSystemInstruction('ko', 'growing', undefined, 'en');
  assert.match(talkPrompt, /Minji/);
  assert.match(talkPrompt, /민지/);
  assert.match(talkPrompt, /Yeonnam-dong/);
  assert.match(talkPrompt, /해요체/);
  assert.match(talkPrompt, /ㄱ\/ㅋ\/ㄲ/);
  assert.match(talkPrompt, /받침/);
  assert.match(talkPrompt, /ㄹ/);
  assert.match(talkPrompt, /눈치/);
  assert.match(talkPrompt, /아아/);
  assert.match(talkPrompt, /수고했어요/);

  const echoPrompt = buildEchoCoachPrompt('ko', '오늘 날씨 진짜 좋네요!', 'Nice weather!', 'echo', 'en');
  assert.match(echoPrompt, /Minji/);
  assert.match(echoPrompt, /받침/);
  assert.match(echoPrompt, /ㄱ\/ㅋ\/ㄲ/);

  const sparksPrompt = buildReplySparksPrompt('ko', 'seedling', [greetingMessage], undefined, 'en');
  assert.match(sparksPrompt, /Minji/);
  assert.match(sparksPrompt, /Korean \(한국어\)/);

  // Word-level segmentation & Gemini turn response parsing strip readings for Korean
  const fallbackSegs = fallbackSegmentText('오늘 아아 한 잔 마셨어요!', 'ko');
  assertKoreanSegmentsValid('오늘 아아 한 잔 마셨어요!', fallbackSegs, 'fallbackSegmentText');

  const normalized = normalizeSegments(
    [
      { text: '한강', reading: 'hangang' },
      { text: ' ' },
      { text: '산책', reading: '산책' },
    ],
    '한강 산책',
    'ko',
  );
  assert.deepEqual(normalized, [{ text: '한강', reading: 'hangang' }, { text: ' ' }, { text: '산책' }]);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '오늘 아아 마셨어요',
      heardSegments: [
        { text: '오늘', reading: 'oneul' },
        { text: ' ' },
        { text: '아아' },
        { text: ' ' },
        { text: '마셨어요' },
      ],
      mixedLanguageBridges: [],
      penpalReplyText: '오, 아아 최고죠! 어디 카페에서 마셨어요?',
      penpalReplySegments: [],
      penpalReplyMeaning: 'Oh, iced americano is the best! Which café did you get it from?',
      keyPhrases: [{ text: '아아 최고죠!', meaning: 'Iced americano is the best!' }],
      fluency: { tier: 3, vibeLabel: 'Natural Seoul 해요체!' },
      expressionNotes: [
        {
          expression: '아아',
          segments: [{ text: '아아', reading: 'aa' }],
          kind: 'slang',
          explanation: 'Everyday Seoul shorthand for iced americano.',
        },
      ],
    }),
    'ko',
  );
  assert.equal(parsedTurn.heardSegments[0].reading, 'oneul');
  assert.equal(parsedTurn.expressionNotes?.[0].segments[0].reading, 'aa');
  assert.equal(parsedTurn.fluency?.tier, 3);
});

test('KO_PACK integrates cleanly with buildDefaultLevels and per-dialect syncMerge helpers', () => {
  const defaultLevels = buildDefaultLevels();
  assert.equal(defaultLevels.ko, 'seedling');

  const syncable = pickSyncableSettings({
    ...DEFAULT_SETTINGS,
    geminiApiKey: 'local-only-secret',
    activeLanguage: 'ko',
  });
  assert.equal('geminiApiKey' in syncable, false);
  assert.equal(syncable.activeLanguage, 'ko');
  assert.ok(syncable.enabledLanguages?.includes('ko'));

  const merged = applyRemoteSettings(DEFAULT_SETTINGS, {
    activeLanguage: 'ko',
    enabledLanguages: ['ko', 'ja'],
    levels: { ...defaultLevels, ko: 'growing' },
    levelCheckedAt: { ko: '2026-12-29T03:00:00Z' },
  });
  assert.equal(merged.activeLanguage, 'ko');
  assert.deepEqual(merged.enabledLanguages, ['ko', 'ja']);
  assert.equal(merged.levels.ko, 'growing');
  assert.equal(merged.levelCheckedAt?.ko, '2026-12-29T03:00:00Z');

  const sample = createSampleConversations();
  const convByDialect = groupConversationsByDialect(sample.conversations);
  const phraseByDialect = groupPhrasesByDialect(sample.phrases);
  assert.equal(convByDialect.ko?.length, 1);
  assert.equal(phraseByDialect.ko?.length, 1);

  const summary = buildDialectProgressSummary('ko', {
    level: 'growing',
    levelCheckedAt: '2026-12-29T03:00:00Z',
    conversations: sample.conversations,
    phrases: sample.phrases,
    cardFamiliarity: { card_ko_aa: 'natural' },
  });
  assert.equal(summary.language, 'ko');
  assert.equal(summary.level, 'growing');
  assert.equal(summary.conversationCount, 1);
  assert.equal(summary.phraseCount, 1);
  assert.deepEqual(summary.cardFamiliarity, { card_ko_aa: 'natural' });
});
