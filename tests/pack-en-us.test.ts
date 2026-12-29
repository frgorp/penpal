import assert from 'node:assert/strict';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import {
  createSampleConversations,
  DEFAULT_SETTINGS,
  PENPALS,
} from '../src/constants/penpals.ts';
import {
  buildClarificationHints,
  buildPracticeDeck,
  CONJUGATION_CARDS,
  CURATED_ECHO_ITEMS,
  EVERYDAY_MOMENTS,
  extractClarificationWords,
  getOfflineEchoDemoCoach,
  LEVEL_CHECK_PROMPTS,
  OFFLINE_REPLY_SPARKS,
  VOCAB_FLASHCARDS,
} from '../src/constants/practiceData.ts';
import {
  ALL_LANGUAGES,
  CORE_LANGUAGES,
  getLanguagePack,
  getPenpalAccent,
  getRubyLabel,
  getVisibleLanguages,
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

function assertEnglishSegmentsValid(text: string, segments: TextSegment[], label: string) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );
  for (const seg of segments) {
    if (seg.reading !== undefined) {
      assert.ok(
        seg.reading.trim().length > 0,
        `${label}: English phonetic reading on "${seg.text}" must be non-empty`,
      );
      assert.notEqual(
        seg.reading.trim().toLowerCase(),
        seg.text.trim().toLowerCase(),
        `${label}: English phonetic reading on "${seg.text}" must differ from plain spelling`,
      );
    }
  }
  if (text.includes(' ')) {
    assert.ok(segments.length >= 3, `${label}: multi-word English text should be word-segmented`);
  }
}

test('EN_US_PACK metadata, Maya profile, registry visibility, and dark-mode accent match spec', () => {
  const pack = getLanguagePack('en-US');
  assert.equal(LANGUAGE_PACKS['en-US'], pack);
  assert.equal(pack.code, 'en-US');
  assert.equal(pack.family, 'english');
  assert.equal(pack.familyLabel, 'English Accents');
  assert.equal(pack.category, 'accent');
  assert.equal(Boolean(pack.hiddenByDefault), false);
  assert.equal(pack.rubySystem, 'none');
  assert.equal(pack.rubyLabel, undefined);
  assert.deepEqual(pack.constructFeatures, ['accent', 'idiom', 'slang', 'concept']);

  assert.ok(CORE_LANGUAGES.includes('en-US'));
  assert.ok(ALL_LANGUAGES.includes('en-US'));
  assert.ok(getVisibleLanguages(false).includes('en-US'));
  assert.ok(getVisibleLanguages(true).includes('en-US'));
  assert.equal(supportsRubyReadings('en-US'), false);
  assert.equal(getRubyLabel('en-US'), undefined);
  assert.equal(DEFAULT_SETTINGS.levels['en-US'], 'seedling');
  assert.ok(DEFAULT_SETTINGS.enabledLanguages.includes('en-US'));

  const maya = PENPALS['en-US'];
  assert.equal(maya.id, 'maya');
  assert.equal(maya.language, 'en-US');
  assert.equal(maya.name, 'Maya');
  assert.equal(maya.nativeName, 'Maya');
  assert.equal(maya.languageLabel, 'English (US)');
  assert.equal(maya.nativeLanguageLabel, 'English · US');
  assert.equal(maya.city, 'Brooklyn, NY');
  assert.equal(maya.speechLocale, 'en-US');
  assert.equal(maya.geminiVoiceName, 'Kore');
  assert.equal(maya.accent, '#385A8C');
  assert.equal(maya.accentDark, '#73A1E0');
  assert.equal(maya.accentSoft, '#E8EFF9');
  assert.equal(maya.accentSoftDark, '#1A2638');
  assert.equal(maya.monogram, 'Ma');
  assert.equal(getPenpalAccent('en-US', false), '#385A8C');
  assert.equal(getPenpalAccent('en-US', true), '#73A1E0');

  assert.match(pack.ttsDialectCue, /General American/i);
  assert.match(pack.ttsDialectCue, /Brooklyn/i);
  assert.match(pack.ttsDialectCue, /flap-t/i);

  assertEnglishSegmentsValid(maya.greeting.text, maya.greeting.segments, 'maya.greeting');
  assert.ok((maya.greeting.keyPhrases?.length ?? 0) >= 2);
  for (const kp of maya.greeting.keyPhrases ?? []) {
    assertEnglishSegmentsValid(kp.text, kp.segments, `maya.greeting.kp(${kp.text})`);
  }
});

test('EN_US_PACK sample conversation includes fluency meter, US recast, flap-t cue, and accent/idiom expressionNotes', () => {
  const { conversations, phrases } = createSampleConversations();
  const sample = conversations.find((c) => c.id === 'sample_en_us_brooklyn_bagel');
  assert.ok(sample, 'Expected sample_en_us_brooklyn_bagel in createSampleConversations()');
  assert.equal(sample.language, 'en-US');
  assert.equal(sample.penpalId, 'maya');
  assert.equal(sample.messages.length, 3);

  const userTurn = sample.messages[1];
  assert.equal(userTurn.role, 'user');
  assert.equal(userTurn.inputMode, 'voice');
  assert.ok(userTurn.recast?.text.includes('gonna'));
  assert.ok(userTurn.mixedLanguageBridges && userTurn.mixedLanguageBridges.length >= 1);
  assert.ok(userTurn.pronunciationCue);
  assert.equal(userTurn.pronunciationCue.targetWord, 'water');
  assert.match(userTurn.pronunciationCue.soundLabel, /flap-t/i);
  assert.match(userTurn.pronunciationCue.mouthFeelCue, /wah-der/i);
  assert.ok(userTurn.fluency);
  assert.ok(userTurn.fluency.tier >= 1 && userTurn.fluency.tier <= 4);
  assert.ok(userTurn.fluency.upgradeSuggestion);
  assertEnglishSegmentsValid(
    userTurn.fluency.upgradeSuggestion.text,
    userTurn.fluency.upgradeSuggestion.segments,
    'sample.user.upgradeSuggestion',
  );

  const replyTurn = sample.messages[2];
  assert.equal(replyTurn.role, 'penpal');
  assert.ok(replyTurn.expressionNotes && replyTurn.expressionNotes.length >= 2);
  assert.ok(
    replyTurn.expressionNotes.some((n) => n.kind === 'accent'),
    'Sample reply should include an accent expressionNote',
  );
  assert.ok(
    replyTurn.expressionNotes.some((n) => n.kind === 'idiom'),
    'Sample reply should include an idiom expressionNote',
  );

  for (const msg of sample.messages) {
    assertEnglishSegmentsValid(msg.text, msg.segments, `sample.${msg.id}`);
    if (msg.recast) {
      assertEnglishSegmentsValid(msg.recast.text, msg.recast.segments, `sample.${msg.id}.recast`);
    }
    for (const kp of msg.keyPhrases ?? []) {
      assertEnglishSegmentsValid(kp.text, kp.segments, `sample.${msg.id}.kp`);
    }
    for (const note of msg.expressionNotes ?? []) {
      assertEnglishSegmentsValid(note.expression, note.segments, `sample.${msg.id}.note`);
    }
  }

  const samplePhrase = phrases.find((p) => p.language === 'en-US');
  assert.ok(samplePhrase, 'Expected sample saved phrase for en-US');
  assert.equal(samplePhrase.conversationId, sample.id);
  assertEnglishSegmentsValid(samplePhrase.text, samplePhrase.segments, 'samplePhrase');
});

test('EN_US_PACK provides 4 Everyday Moments, 5 Curated Echo Items, 7 Flashcards, 4 Sparks, and 5 Level Check Prompts', () => {
  const moments = EVERYDAY_MOMENTS['en-US'];
  assert.equal(moments.length, 4);
  assert.deepEqual(
    moments.map((m) => m.title),
    [
      'Brooklyn Bagel & Coffee Run',
      "Small Talk at a Neighbor's Cookout",
      'Ordering at a Diner',
      'Catching Up After Work',
    ],
  );
  for (const moment of moments) {
    assert.equal(moment.language, 'en-US');
    assert.ok(moment.scenarioPrompt.length > 30);
    assertEnglishSegmentsValid(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const pocket of moment.pocketPhrases) {
      assertEnglishSegmentsValid(pocket.text, pocket.segments, `${moment.id}.pocket`);
    }
  }

  const echoItems = CURATED_ECHO_ITEMS['en-US'];
  assert.equal(echoItems.length, 5);
  const allEchoText = echoItems.map((i) => i.text).join(' ');
  for (const marker of ['water', 'better', 'little', 'gonna', 'rain check']) {
    assert.ok(
      allEchoText.toLowerCase().includes(marker),
      `Curated echo items should include "${marker}"`,
    );
  }
  for (const item of echoItems) {
    assert.equal(item.language, 'en-US');
    assert.equal(item.source, 'curated');
    assertEnglishSegmentsValid(item.text, item.segments, item.id);
    const demo = getOfflineEchoDemoCoach(item);
    assert.equal(demo.heardText, item.text);
    assert.ok(demo.warmFeedback.length > 0);
    assert.equal(demo.soundSpotlights?.length, 1);
  }

  const deck = buildPracticeDeck('en-US', []);
  assert.equal(deck.length, 5);

  const cards = VOCAB_FLASHCARDS['en-US'];
  assert.equal(cards.length, 7);
  assert.equal(CONJUGATION_CARDS['en-US'], undefined);
  const allCardFronts = cards.map((c) => c.frontText.toLowerCase()).join(' ');
  for (const marker of ['swing by', 'grab a bite', 'rain check', 'gonna', 'kinda', 'bodega']) {
    assert.ok(allCardFronts.includes(marker), `Flashcards should include "${marker}"`);
  }
  for (const card of cards) {
    assert.equal(card.language, 'en-US');
    assertEnglishSegmentsValid(card.frontText, card.frontSegments, `${card.id}.front`);
    assertEnglishSegmentsValid(card.exampleText, card.exampleSegments, `${card.id}.example`);
  }

  const sparks = OFFLINE_REPLY_SPARKS['en-US'];
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assert.ok(spark.vibe && spark.vibe.length > 0);
    assertEnglishSegmentsValid(spark.text, spark.segments, `spark(${spark.text})`);
  }

  const prompts = LEVEL_CHECK_PROMPTS['en-US'];
  assert.deepEqual(
    prompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const p of prompts) {
    assertEnglishSegmentsValid(p.promptText, p.segments, p.id);
  }

  const offlineEst = estimateLevelOffline('en-US', [
    {
      promptId: prompts[1].id,
      tier: 'seedling',
      promptText: prompts[1].promptText,
      spokenText: "Hey Maya, I'm doing great! I'm definitely a coffee person.",
      durationMs: 3600,
    },
    {
      promptId: prompts[2].id,
      tier: 'growing',
      promptText: prompts[2].promptText,
      spokenText: 'I swung by a little bagel spot and grabbed a bite with friends.',
      durationMs: 4400,
    },
  ]);
  assert.equal(offlineEst.recommendedLevel, 'growing');
  assert.match(offlineEst.summary, /Maya/);
});

test('EN_US_PACK Camera Sample Signs have valid aligned 0..1000 boxes and exact word hit-testing', () => {
  const signs = CAMERA_SAMPLE_SIGNS['en-US'];
  assert.equal(signs.length, 2);
  assert.equal(signs[0].title, 'Brooklyn Corner Deli Board');
  assert.equal(signs[1].title, 'Neighborhood Coffee Bar');
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-US'));

  for (const sign of signs) {
    assert.equal(sign.language, 'en-US');
    assert.equal(sign.result.detectedLanguage, 'en-US');
    assert.equal(sign.result.blocks.length, 4);
    assert.ok(sign.result.words.length >= 8);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertEnglishSegmentsValid(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.equal(word.reading, undefined, `English camera word "${word.text}" must omit reading`);
        assert.ok(word.box, `Word "${word.text}" in ${sign.id} must include box`);
        assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
        assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);

        const centerX = ((word.box.xmin + word.box.xmax) / 2 / 1000) * 390;
        const centerY = ((word.box.ymin + word.box.ymax) / 2 / 1000) * 520;
        const hit = findHitWordAtPoint(centerX, centerY, sign.result.words, 390, 520);
        assert.equal(
          hit?.id,
          word.id,
          `Tapping center of "${word.text}" (${word.id}) must hit itself in ${sign.id}`,
        );
      }
    }
  }

  const camPrompt = buildCameraTranslationPrompt('en-US', 'capture', 'ja');
  assert.match(camPrompt, /English · US/);
  assert.match(camPrompt, /Japanese \(日本語\)/);
  assert.match(camPrompt, /schmear/i);

  const parsedCam = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'en-US',
      sceneSummary: 'Brooklyn corner deli board',
      fullTranslation: 'Hot bagels & iced coffee',
      blocks: [
        {
          originalText: 'Iced Oat Latte',
          segments: [
            { text: 'Iced', reading: 'should-strip' },
            { text: ' ' },
            { text: 'Oat' },
            { text: ' ' },
            { text: 'Latte', reading: 'lah-day' },
          ],
          translation: 'Iced oat-milk latte',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 900 },
          words: [{ text: 'Latte', reading: 'lah-day', meaning: 'espresso with milk' }],
        },
      ],
    }),
    'en-US',
  );
  assert.equal(parsedCam.detectedLanguage, 'en-US');
  assert.equal(parsedCam.blocks[0].segments[0].reading, 'should-strip');
  assert.equal(parsedCam.words[0].reading, undefined);
});

test('EN_US_PACK clarification hints, prompts, and turn parser work cleanly', () => {
  const fallbackHints = buildClarificationHints('en-US');
  assert.equal(fallbackHints.length, 3);
  assert.equal(fallbackHints[0].text, "Wait, what does 'that phrase' mean?");
  assert.equal(fallbackHints[1].text, 'Could you say that one more time?');
  assert.equal(fallbackHints[2].text, 'Mind slowing down just a bit?');
  for (const hint of fallbackHints) {
    assertEnglishSegmentsValid(hint.text, hint.segments, `clarify.fallback.${hint.id}`);
  }

  const slotted = buildClarificationHints('en-US', undefined, 'rain check');
  assert.equal(slotted[0].text, "Wait, what does 'rain check' mean?");
  assert.equal(slotted[0].meaning, 'What does “rain check” mean?');

  const greetingMsg: TurnMessage = {
    ...PENPALS['en-US'].greeting,
    id: 'en_us_greet',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMsg);
  assert.ok(extracted.length >= 2 && extracted.length <= 5);
  assert.equal(extracted[0].text, "How's your day going");

  // Prompt propagation with nativeLanguage
  const talkPrompt = buildPenpalSystemInstruction('en-US', 'growing', undefined, 'zh-TW');
  assert.match(talkPrompt, /Maya/);
  assert.match(talkPrompt, /Brooklyn/);
  assert.match(talkPrompt, /flap-?"?t"?/i);
  assert.match(talkPrompt, /rhotic/i);
  assert.match(talkPrompt, /Traditional Chinese \(繁體中文\)/);
  assert.match(talkPrompt, /takeaway/i);

  const echoPrompt = buildEchoCoachPrompt(
    'en-US',
    'Could I get a bottle of water, please?',
    'Natural US ordering',
    'echo',
    'ko',
  );
  assert.match(echoPrompt, /Maya/);
  assert.match(echoPrompt, /Korean \(한국어\)/);
  assert.match(echoPrompt, /wah-der/i);

  const sparksPrompt = buildReplySparksPrompt('en-US', 'seedling', [greetingMsg], undefined, 'en');
  assert.match(sparksPrompt, /Maya/);

  const levelPrompt = buildLevelCheckPrompt('en-US', LEVEL_CHECK_PROMPTS['en-US'], 'fr');
  assert.match(levelPrompt, /Maya/);
  assert.match(levelPrompt, /French \(Français\)/);

  // Segment normalization & turn response parsing
  const segs = fallbackSegmentText("I'm gonna grab a bite!", 'en-US');
  assertEnglishSegmentsValid("I'm gonna grab a bite!", segs, 'fallbackSegmentText');
  assert.ok(segs.some((s) => s.text === "I'm"));
  assert.ok(segs.some((s) => s.text === 'gonna'));

  const preservedPhonetic = normalizeSegments(
    [
      { text: 'water', reading: 'wah-der' },
      { text: ' ' },
      { text: 'please', reading: 'please' },
    ],
    'water please',
    'en-US',
  );
  assert.deepEqual(preservedPhonetic, [
    { text: 'water', reading: 'wah-der' },
    { text: ' ' },
    { text: 'please' },
  ]);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'I shall fetch a takeaway.',
      heardSegments: [{ text: 'I' }, { text: ' ' }, { text: 'shall' }],
      recast: {
        text: "I'm gonna grab takeout.",
        segments: [],
        meaning: 'Natural US phrasing for getting food to go.',
      },
      mixedLanguageBridges: [{ english: 'takeaway', target: 'takeout' }],
      penpalReplyText: 'Nice! Feel free to swing by after!',
      penpalReplySegments: [],
      penpalReplyMeaning: 'Awesome! Drop over casually afterward!',
      keyPhrases: [{ text: 'swing by', meaning: 'drop over casually' }],
      fluency: {
        tier: 2,
        vibeLabel: 'Polite UK vibe — try Brooklyn flow!',
      },
      expressionNotes: [
        {
          expression: 'swing by',
          segments: [],
          kind: 'idiom',
          explanation: 'Warm casual US phrasing for stopping over.',
        },
      ],
    }),
    'en-US',
  );
  assert.equal(parsedTurn.recast?.text, "I'm gonna grab takeout.");
  assert.equal(parsedTurn.fluency?.tier, 2);
  assert.equal(parsedTurn.expressionNotes?.[0].kind, 'idiom');
  assertEnglishSegmentsValid(
    parsedTurn.penpalReplyText,
    parsedTurn.penpalReplySegments,
    'parsedTurn.reply',
  );
});
