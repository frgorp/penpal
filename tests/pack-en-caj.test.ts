import assert from 'node:assert/strict';
import fs from 'node:fs';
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
import { EN_CAJ_PACK } from '../src/languages/packs/en-CAJ.ts';
import {
  ALL_LANGUAGES,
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
  estimateLevelOffline,
  extractLetterTakeaways,
} from '../src/services/practicePrompt.ts';
import type { TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { findHitWordAtPoint } from '../src/utils/cameraGeometry.ts';
import { buildDialectProgressSummary } from '../src/utils/syncMerge.ts';

function assertWordLevelSegmentsValid(text: string, segments: TextSegment[], label: string) {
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
        `${label}: en-CAJ phonetic reading on "${seg.text}" must be non-empty`,
      );
      assert.notEqual(
        seg.reading.trim().toLowerCase(),
        seg.text.trim().toLowerCase(),
        `${label}: en-CAJ phonetic reading on "${seg.text}" must differ from plain spelling`,
      );
    }
  }
  if (text.includes(' ')) {
    assert.ok(segments.length >= 3, `${label}: multi-word phrase should be word-segmented`);
  }
}

test('EN_CAJ_PACK registers cleanly in LANGUAGE_PACKS and CORE_LANGUAGES with exact profile metadata', () => {
  assert.equal(isSupportedLanguageCode('en-CAJ'), true);
  assert.equal(LANGUAGE_PACKS['en-CAJ'], EN_CAJ_PACK);
  assert.equal(getLanguagePack('en-CAJ'), EN_CAJ_PACK);
  assert.ok(CORE_LANGUAGES.includes('en-CAJ'));
  assert.ok(ALL_LANGUAGES.includes('en-CAJ'));
  assert.ok(getVisibleLanguages(false).includes('en-CAJ'));
  assert.ok(getVisibleLanguages(true).includes('en-CAJ'));
  assert.equal(DEFAULT_SETTINGS.levels['en-CAJ'], 'seedling');

  assert.equal(EN_CAJ_PACK.code, 'en-CAJ');
  assert.equal(EN_CAJ_PACK.family, 'english');
  assert.equal(EN_CAJ_PACK.familyLabel, 'English Accents');
  assert.equal(EN_CAJ_PACK.category, 'dialect');
  assert.equal(EN_CAJ_PACK.hiddenByDefault, undefined);
  assert.equal(EN_CAJ_PACK.rubySystem, 'none');
  assert.equal(supportsRubyReadings('en-CAJ'), false);
  assert.equal(getRubyLabel('en-CAJ'), undefined);
  assert.deepEqual(EN_CAJ_PACK.constructFeatures, ['dialect', 'accent', 'concept', 'idiom']);

  const beau = PENPALS['en-CAJ'];
  assert.equal(beau.id, 'beau');
  assert.equal(beau.language, 'en-CAJ');
  assert.equal(beau.name, 'Beau');
  assert.equal(beau.nativeName, 'Beau');
  assert.equal(beau.languageLabel, 'Cajun English');
  assert.equal(beau.nativeLanguageLabel, 'Cajun English');
  assert.equal(beau.city, 'Lafayette, LA');
  assert.equal(beau.speechLocale, 'en-US');
  assert.equal(beau.geminiVoiceName, 'Puck');
  assert.equal(beau.accent, '#9E5A28');
  assert.equal(beau.accentDark, '#E09863');
  assert.equal(beau.accentSoft, '#FBF0E6');
  assert.equal(beau.accentSoftDark, '#332013');
  assert.equal(beau.monogram, 'Be');
  assert.equal(getPenpalAccent('en-CAJ', false), '#9E5A28');
  assert.equal(getPenpalAccent('en-CAJ', true), '#E09863');
  assert.notEqual(beau.accent.toLowerCase(), beau.accentDark.toLowerCase());
  assert.ok(EN_CAJ_PACK.personaPrompt.trim().length > 0);
  assert.ok(EN_CAJ_PACK.shortPersonaPrompt.trim().length > 0);
  assert.ok(EN_CAJ_PACK.mouthFeelGuidance.trim().length > 0);
  assert.ok(EN_CAJ_PACK.fluencyVibeGuidance.trim().length > 0);
  assert.ok(EN_CAJ_PACK.expressionNoteGuidance.trim().length > 0);
  assert.ok(EN_CAJ_PACK.cameraPromptNote.trim().length > 0);

  assert.match(EN_CAJ_PACK.ttsDialectCue, /Acadiana/i);
  assert.match(EN_CAJ_PACK.ttsDialectCue, /Cajun English/i);
  assertWordLevelSegmentsValid(beau.greeting.text, beau.greeting.segments, 'beau.greeting');
  assert.ok(beau.greeting.meaning && beau.greeting.meaning.trim().length > 0);
  assert.ok((beau.greeting.keyPhrases?.length ?? 0) >= 2);
  for (const kp of beau.greeting.keyPhrases ?? []) {
    assertWordLevelSegmentsValid(kp.text, kp.segments, `beau.greeting.kp(${kp.text})`);
  }

  // Pure TypeScript module invariant: zero RN / Expo / Firebase runtime imports
  const packSource = fs.readFileSync(
    new URL('../src/languages/packs/en-CAJ.ts', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(packSource, /from ['"](react-native|expo|firebase)/);
});

test('EN_CAJ_PACK sample conversation and saved phrase include fluency upgrade, mouth-feel cue, and Cajun-French expressionNotes', () => {
  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.id === 'sample_en_caj_boudin_porch');
  assert.ok(conv, 'Expected sample_en_caj_boudin_porch in createSampleConversations()');
  assert.equal(conv.language, 'en-CAJ');
  assert.equal(conv.penpalId, 'beau');
  assert.equal(conv.messages.length, 3);

  for (const msg of conv.messages) {
    assertWordLevelSegmentsValid(msg.text, msg.segments, `sample.${msg.id}`);
    if (msg.recast) {
      assertWordLevelSegmentsValid(msg.recast.text, msg.recast.segments, `sample.${msg.id}.recast`);
    }
    for (const bridge of msg.mixedLanguageBridges ?? []) {
      if (bridge.segments) {
        assertWordLevelSegmentsValid(
          bridge.target,
          bridge.segments,
          `sample.${msg.id}.bridge(${bridge.target})`,
        );
      }
    }
    if (msg.fluency?.upgradeSuggestion) {
      assertWordLevelSegmentsValid(
        msg.fluency.upgradeSuggestion.text,
        msg.fluency.upgradeSuggestion.segments,
        `sample.${msg.id}.upgrade`,
      );
    }
    for (const kp of msg.keyPhrases ?? []) {
      assertWordLevelSegmentsValid(kp.text, kp.segments, `sample.${msg.id}.kp(${kp.text})`);
    }
    for (const note of msg.expressionNotes ?? []) {
      assertWordLevelSegmentsValid(
        note.expression,
        note.segments,
        `sample.${msg.id}.note(${note.expression})`,
      );
      assert.ok(note.explanation.trim().length > 0);
    }
  }

  const userTurn = conv.messages[1];
  assert.equal(userTurn.role, 'user');
  assert.equal(userTurn.inputMode, 'voice');
  assert.ok(userTurn.recast?.text.includes('make groceries'));
  assert.ok(userTurn.recast?.text.includes('envie'));
  assert.ok(userTurn.recast?.text.includes('passed a good time'));
  assert.ok(userTurn.mixedLanguageBridges && userTurn.mixedLanguageBridges.length >= 2);
  assert.ok(userTurn.pronunciationCue?.mouthFeelCue.trim().length);
  assert.equal(userTurn.fluency?.tier, 2);
  assert.ok(userTurn.fluency?.upgradeSuggestion?.text.includes('make groceries'));

  const replyTurn = conv.messages[2];
  assert.equal(replyTurn.role, 'penpal');
  assert.match(replyTurn.text, /Mais yeah/i);
  assert.match(replyTurn.text, /lagniappe/i);
  assert.match(replyTurn.text, /gumbo weather/i);
  const noteExpressions = (replyTurn.expressionNotes ?? []).map((n) => n.expression.toLowerCase());
  assert.ok(noteExpressions.includes('lagniappe'));
  assert.ok(noteExpressions.includes('make groceries'));
  assert.ok(noteExpressions.includes('envie'));

  const phrase = sample.phrases.find((p) => p.language === 'en-CAJ');
  assert.ok(phrase, 'Expected sample saved phrase for en-CAJ');
  assert.equal(phrase.conversationId, conv.id);
  assertWordLevelSegmentsValid(phrase.text, phrase.segments, 'samplePhrase');

  const takeaways = extractLetterTakeaways(conv.messages);
  assert.ok(takeaways.bridges.length >= 2);
  assert.ok(takeaways.recasts.length >= 1);
  assert.ok(takeaways.keyPhrases.length >= 2);

  const deck = buildPracticeDeck('en-CAJ', [phrase]);
  assert.ok(deck.length >= 6);
  assert.equal(deck[0].source, 'phrasebook');
  assert.equal(deck[0].text, phrase.text);

  const progress = buildDialectProgressSummary('en-CAJ', {
    level: 'growing',
    conversations: [conv],
    phrases: [phrase],
    cardFamiliarity: { card_en_caj_lagniappe: 'natural' },
  });
  assert.equal(progress.language, 'en-CAJ');
  assert.equal(progress.conversationCount, 1);
  assert.equal(progress.phraseCount, 1);
  assert.deepEqual(progress.cardFamiliarity, { card_en_caj_lagniappe: 'natural' });
});

test('EN_CAJ_PACK provides 4 authentic Everyday Moments, 5 Echo items, 7 Flashcards, 4 Reply Sparks, and 5 Level Check prompts', () => {
  const moments = EVERYDAY_MOMENTS['en-CAJ'];
  assert.equal(moments.length, 4);
  assert.deepEqual(
    moments.map((m) => m.title),
    [
      'Hot Boudin Stop in Scott',
      'Back-Porch Crawfish Boil',
      'Zydeco Dance Hall Night',
      'Rainy Day Gumbo Pot',
    ],
  );

  const seenMomentIds = new Set<string>();
  for (const moment of moments) {
    assert.equal(seenMomentIds.has(moment.id), false);
    seenMomentIds.add(moment.id);
    assert.equal(moment.language, 'en-CAJ');
    assert.ok(moment.location.trim().length > 0);
    assert.ok(moment.settingSummary.trim().length > 0);
    assert.ok(moment.scenarioPrompt.trim().length > 30);
    assertWordLevelSegmentsValid(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const pocket of moment.pocketPhrases) {
      assertWordLevelSegmentsValid(
        pocket.text,
        pocket.segments,
        `${moment.id}.pocket(${pocket.text})`,
      );
    }
  }

  const echoItems = CURATED_ECHO_ITEMS['en-CAJ'];
  assert.equal(echoItems.length, 5);
  for (const item of echoItems) {
    assert.equal(item.language, 'en-CAJ');
    assert.equal(item.source, 'curated');
    assertWordLevelSegmentsValid(item.text, item.segments, item.id);
    assert.ok(item.meaning.trim().length > 0);
    assert.ok(item.contextHint.trim().length > 0);
  }

  const flashcards = VOCAB_FLASHCARDS['en-CAJ'];
  assert.equal(flashcards.length, 7);
  assert.equal(EN_CAJ_PACK.conjugationCards, undefined);
  const seenCardIds = new Set<string>();
  for (const card of flashcards) {
    assert.equal(seenCardIds.has(card.id), false);
    seenCardIds.add(card.id);
    assert.equal(card.language, 'en-CAJ');
    assertWordLevelSegmentsValid(card.frontText, card.frontSegments, `${card.id}.front`);
    assertWordLevelSegmentsValid(card.exampleText, card.exampleSegments, `${card.id}.example`);
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
  }

  const allCajunVocab = [
    ...moments.flatMap((m) => [m.openingMessage.text, ...m.pocketPhrases.map((p) => p.text)]),
    ...echoItems.map((i) => i.text),
    ...flashcards.flatMap((c) => [c.frontText, c.exampleText]),
  ]
    .join(' ')
    .toLowerCase();

  for (const marker of [
    'mais yeah',
    'cher',
    'lagniappe',
    'make groceries',
    'pass a good time',
    'save the dishes',
    'envie',
    'allons',
    'mama ’n them',
    'gumbo weather',
    'boudin',
    'laissez les bons temps rouler',
  ]) {
    assert.ok(
      allCajunVocab.includes(marker),
      `Expected EN_CAJ_PACK content to include authentic Cajun expression "${marker}"`,
    );
  }

  const sparks = OFFLINE_REPLY_SPARKS['en-CAJ'];
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assertWordLevelSegmentsValid(spark.text, spark.segments, `spark(${spark.text})`);
    assert.ok(spark.meaning.trim().length > 0);
  }

  const levelPrompts = LEVEL_CHECK_PROMPTS['en-CAJ'];
  assert.deepEqual(
    levelPrompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const prompt of levelPrompts) {
    assertWordLevelSegmentsValid(prompt.promptText, prompt.segments, prompt.id);
    assert.ok(prompt.meaning.trim().length > 0);
    assert.ok(prompt.cue.trim().length > 0);
  }
});

test('EN_CAJ_PACK Camera Sample Signs have aligned 0..1000 boxes and accurate center hit-testing', () => {
  const signs = CAMERA_SAMPLE_SIGNS['en-CAJ'];
  assert.equal(signs.length, 2);
  assert.deepEqual(
    signs.map((s) => s.title),
    ['Scott Boudin & Cracklin Shop', 'Acadiana Porch Board'],
  );

  for (const sign of signs) {
    assert.equal(sign.language, 'en-CAJ');
    assert.equal(sign.result.detectedLanguage, 'en-CAJ');
    assert.ok(sign.result.blocks.length >= 4);
    assert.ok(sign.result.words.length >= 6);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertWordLevelSegmentsValid(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.equal(word.reading, undefined, `${sign.id}.${word.id} must omit reading`);
        assert.ok(word.box, `${sign.id}.${word.id} must include box`);
        assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
        assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);
        assert.ok(word.box.ymax > word.box.ymin && word.box.xmax > word.box.xmin);

        const centerX = ((word.box.xmin + word.box.xmax) / 2 / 1000) * 390;
        const centerY = ((word.box.ymin + word.box.ymax) / 2 / 1000) * 520;
        const hit = findHitWordAtPoint(centerX, centerY, sign.result.words, 390, 520);
        assert.equal(
          hit?.id,
          word.id,
          `Center of "${word.text}" (${word.id}) must hit itself in ${sign.id}`,
        );
      }
    }
  }

  const allSignText = signs
    .flatMap((s) => [s.title, s.subtitle, ...s.result.blocks.map((b) => b.originalText)])
    .join(' ');
  assert.match(allSignText, /Boudin/);
  assert.match(allSignText, /Cracklin/);
  assert.match(allSignText, /Lagniappe/);
  assert.match(allSignText, /Gumbo/);
  assert.match(allSignText, /Zydeco/);
  assert.match(allSignText, /Laissez les bons temps rouler/);
});

test('EN_CAJ_PACK Clarification Hints, Prompts, Parser, and Offline Echo Coach work cleanly', () => {
  const fallbackHints = buildClarificationHints('en-CAJ');
  assert.equal(fallbackHints.length, 3);
  assert.equal(fallbackHints[0].text, "Wait cher, what 'that word' means?");
  assert.equal(fallbackHints[1].text, 'Say dat one more time for me?');
  assert.equal(fallbackHints[2].text, 'Slow it down a little bit, cher?');
  for (const hint of fallbackHints) {
    assertWordLevelSegmentsValid(hint.text, hint.segments, `clarify.fallback.${hint.id}`);
  }

  const greetingMsg: TurnMessage = {
    ...PENPALS['en-CAJ'].greeting,
    id: 'caj_greet',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMsg);
  assert.ok(extracted.length >= 2);
  assert.equal(extracted[0].text, 'Mais hey, cher');

  const customHints = buildClarificationHints('en-CAJ', greetingMsg, 'lagniappe');
  assert.equal(customHints[0].text, "Wait cher, what 'lagniappe' means?");
  assert.ok(
    customHints[0].segments.some((s) => s.text === 'lagniappe'),
    'Slotted word should be cleanly tappable without quotes attached',
  );
  for (const hint of customHints) {
    assertWordLevelSegmentsValid(hint.text, hint.segments, `clarify.custom.${hint.id}`);
  }

  // System instructions & prompts propagate Cajun persona, mouth-feel, and nativeLanguage
  const talkPrompt = buildPenpalSystemInstruction('en-CAJ', 'growing', undefined, 'fr');
  assert.match(talkPrompt, /Beau/);
  assert.match(talkPrompt, /Lafayette/);
  assert.match(talkPrompt, /unaspirated/i);
  assert.match(talkPrompt, /lagniappe/i);
  assert.match(talkPrompt, /French \(Français\)/);

  const echoPrompt = buildEchoCoachPrompt(
    'en-CAJ',
    CURATED_ECHO_ITEMS['en-CAJ'][0].text,
    CURATED_ECHO_ITEMS['en-CAJ'][0].meaning,
    'echo',
    'en',
  );
  assert.match(echoPrompt, /Beau/);
  assert.match(echoPrompt, /non-gliding vowels/i);

  const cameraPrompt = buildCameraTranslationPrompt('en-CAJ', 'capture', 'en');
  assert.match(cameraPrompt, /Cajun English/);
  assert.match(cameraPrompt, /en-CAJ/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-CAJ'));

  const levelPromptStr = buildLevelCheckPrompt('en-CAJ', LEVEL_CHECK_PROMPTS['en-CAJ'], 'en');
  assert.match(levelPromptStr, /Beau/);
  const offlineEstimate = estimateLevelOffline('en-CAJ', [
    {
      promptId: 'level_en_caj_1',
      tier: 'seedling',
      promptText: LEVEL_CHECK_PROMPTS['en-CAJ'][1].promptText,
      spokenText: 'Mais hey Beau, I love hot boudin!',
      durationMs: 3200,
    },
    {
      promptId: 'level_en_caj_2',
      tier: 'growing',
      promptText: LEVEL_CHECK_PROMPTS['en-CAJ'][2].promptText,
      spokenText: 'We went make groceries and passed a good time on the porch.',
      durationMs: 4600,
    },
  ]);
  assert.equal(offlineEstimate.recommendedLevel, 'growing');

  // Segment normalization preserves explicit non-CJK phonetic readings while stripping identical self-readings
  const normalized = normalizeSegments(
    [
      { text: 'Mais', reading: 'may' },
      { text: ' ' },
      { text: 'yeah', reading: 'yeah' },
    ],
    'Mais yeah',
    'en-CAJ',
  );
  assert.deepEqual(normalized, [{ text: 'Mais', reading: 'may' }, { text: ' ' }, { text: 'yeah' }]);
  assert.ok(fallbackSegmentText("How's ya mama 'n them?", 'en-CAJ').length >= 5);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'We went grocery shopping and had fun',
      heardSegments: [],
      mixedLanguageBridges: [{ english: 'grocery shopping', target: 'make groceries' }],
      penpalReplyText: 'Mais yeah, cher! Come pass a good time on the porch!',
      penpalReplySegments: [],
      penpalReplyMeaning: 'Oh you bet, friend! Come enjoy yourself on the porch!',
      keyPhrases: [{ text: 'pass a good time', meaning: 'have a great time' }],
      fluency: {
        tier: 2,
        vibeLabel: 'Clear & warm — ready for Lafayette flair!',
        upgradeSuggestion: {
          text: 'We went make groceries, cher, and passed a real good time!',
          segments: [],
          meaning: 'We went grocery shopping, friend, and had a wonderful time!',
        },
      },
      expressionNotes: [
        {
          expression: 'pass a good time',
          segments: [],
          kind: 'dialect',
          literalMeaning: 'passer un bon temps',
          explanation: 'Warm Acadiana way to say have fun.',
          everydayEquivalent: 'have a great time',
        },
      ],
    }),
    'en-CAJ',
  );
  assert.equal(parsedTurn.fluency?.tier, 2);
  assert.equal(parsedTurn.expressionNotes?.[0].kind, 'dialect');
  assertWordLevelSegmentsValid(
    parsedTurn.penpalReplyText,
    parsedTurn.penpalReplySegments,
    'parsedTurn.reply',
  );

  // Offline Echo Demo Coach covers specific curated items and generic fallback without numeric scores
  for (const item of CURATED_ECHO_ITEMS['en-CAJ']) {
    const coach = getOfflineEchoDemoCoach(item);
    assert.ok(coach.warmFeedback.trim().length > 0);
    assert.ok(coach.rhythmTip && coach.rhythmTip.trim().length > 0);
    assert.ok((coach.soundSpotlights?.length ?? 0) >= 1);
    assert.doesNotMatch(coach.warmFeedback, /\b\d+\s*\/\s*10\b|\b\d+%/);
  }
});
