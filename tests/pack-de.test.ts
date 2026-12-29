import assert from 'node:assert/strict';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import { createSampleConversations, DEFAULT_SETTINGS, PENPALS } from '../src/constants/penpals.ts';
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
import { DE_PACK } from '../src/languages/packs/de.ts';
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

function assertGermanSegmentsValid(text: string, segments: TextSegment[], label: string) {
  assert.ok(segments.length > 0, `${label}: segments must not be empty`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: segments must reconstruct exact text`,
  );
  for (const seg of segments) {
    assert.equal(
      seg.reading,
      undefined,
      `${label}: German segment "${seg.text}" must omit ruby reading`,
    );
  }
  if (text.includes(' ')) {
    assert.ok(segments.length >= 3, `${label}: German phrase should be word-segmented`);
  }
}

test('DE_PACK registers cleanly in LANGUAGE_PACKS, CORE_LANGUAGES, and PENPALS with Berlin persona & accents', () => {
  assert.equal(DE_PACK.code, 'de');
  assert.equal(DE_PACK.family, 'german');
  assert.equal(DE_PACK.familyLabel, 'German');
  assert.equal(DE_PACK.category, 'core');
  assert.equal(DE_PACK.hiddenByDefault, undefined);
  assert.equal(DE_PACK.rubySystem, 'none');
  assert.deepEqual(DE_PACK.constructFeatures, ['concept', 'idiom', 'slang']);

  assert.equal(isSupportedLanguageCode('de'), true);
  assert.equal(LANGUAGE_PACKS.de, DE_PACK);
  assert.equal(getLanguagePack('de'), DE_PACK);
  assert.ok(CORE_LANGUAGES.includes('de'));
  assert.ok(ALL_LANGUAGES.includes('de'));
  assert.ok(getVisibleLanguages(false).includes('de'));
  assert.ok(getVisibleLanguages(true).includes('de'));
  assert.equal(supportsRubyReadings('de'), false);
  assert.equal(getRubyLabel('de'), undefined);
  assert.equal(DEFAULT_SETTINGS.levels.de, 'seedling');
  assert.ok(DEFAULT_SETTINGS.enabledLanguages.includes('de'));

  const lukas = PENPALS.de;
  assert.equal(lukas.id, 'lukas');
  assert.equal(lukas.language, 'de');
  assert.equal(lukas.name, 'Lukas');
  assert.equal(lukas.nativeName, 'Lukas');
  assert.equal(lukas.languageLabel, 'German');
  assert.equal(lukas.nativeLanguageLabel, 'Deutsch');
  assert.equal(lukas.city, 'Berlin');
  assert.equal(lukas.speechLocale, 'de-DE');
  assert.equal(lukas.geminiVoiceName, 'Orus');
  assert.equal(lukas.accent, '#4A6E52');
  assert.equal(lukas.accentDark, '#7EB88B');
  assert.equal(lukas.accentSoft, '#E8F2EA');
  assert.equal(lukas.accentSoftDark, '#1A2B1E');
  assert.equal(lukas.monogram, 'Lu');
  assert.equal(getPenpalAccent('de', false), '#4A6E52');
  assert.equal(getPenpalAccent('de', true), '#7EB88B');
  assert.match(DE_PACK.ttsDialectCue, /Berlin/i);
  assert.match(DE_PACK.ttsDialectCue, /Deutsch/);

  assertGermanSegmentsValid(lukas.greeting.text, lukas.greeting.segments, 'lukas.greeting');
  assert.match(lukas.greeting.text, /Na, wie geht’s\?/);
  assert.ok((lukas.greeting.keyPhrases?.length ?? 0) >= 2);
  for (const kp of lukas.greeting.keyPhrases ?? []) {
    assertGermanSegmentsValid(kp.text, kp.segments, `lukas.greeting.kp(${kp.text})`);
  }
});

test('DE_PACK prompts configure Lukas in Berlin, mouth-feel cues (ü/ö, ch, r), and German concepts', () => {
  const talkPrompt = buildPenpalSystemInstruction('de', 'growing');
  assert.match(talkPrompt, /Lukas/);
  assert.match(talkPrompt, /Prenzlauer Berg/);
  assert.match(talkPrompt, /Berlin/);
  assert.match(talkPrompt, /German \(Deutsch\)/);
  assert.match(talkPrompt, /ü/);
  assert.match(talkPrompt, /ö/);
  assert.match(talkPrompt, /ch/);
  assert.match(talkPrompt, /Feierabend/);
  assert.match(talkPrompt, /Gemütlichkeit/);
  assert.match(talkPrompt, /Späti/);
  assert.match(talkPrompt, /na klar/);

  const echoPrompt = buildEchoCoachPrompt(
    'de',
    'Endlich Feierabend — hier ist es voll gemütlich!',
    'Finally off work — it’s super cozy here!',
    'echo',
  );
  assert.match(echoPrompt, /Lukas/);
  assert.match(echoPrompt, /Berlin/);
  assert.match(echoPrompt, /ü/);
  assert.match(echoPrompt, /ch/);

  const sparksPrompt = buildReplySparksPrompt('de', 'seedling', []);
  assert.match(sparksPrompt, /Lukas/);

  const camPrompt = buildCameraTranslationPrompt('de', 'capture');
  assert.match(camPrompt, /German \(Deutsch, code "de"\)/);
  assert.match(camPrompt, /umlauts/i);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('de'));

  // Segmentation & turn parser attach trailing punctuation and preserve explicit phonetic cues
  const segs = fallbackSegmentText('Na, wie geht’s? Alles klar draußen in der Straße!', 'de');
  assertGermanSegmentsValid(
    'Na, wie geht’s? Alles klar draußen in der Straße!',
    segs,
    'fallbackSegmentText.de',
  );
  assert.ok(segs.some((s) => s.text === 'geht’s?'));
  assert.ok(segs.some((s) => s.text === 'draußen'), 'ß must stay intact inside a single word token');
  assert.ok(segs.some((s) => s.text === 'Straße!'), 'ß must stay intact inside capitalized noun');

  const norm = normalizeSegments(
    [
      { text: 'gemütlich', reading: 'geh-moot-likh' },
      { text: '!' },
    ],
    'gemütlich!',
    'de',
  );
  assert.deepEqual(norm, [{ text: 'gemütlich!', reading: 'geh-moot-likh' }]);

  const normStrippedSame = normalizeSegments(
    [
      { text: 'gemütlich', reading: 'gemütlich' },
      { text: '!' },
    ],
    'gemütlich!',
    'de',
  );
  assert.deepEqual(normStrippedSame, [{ text: 'gemütlich!' }]);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Heute war voll gemütlich!',
      heardSegments: [{ text: 'Heute' }, { text: ' ' }, { text: 'war' }, { text: ' ' }, { text: 'voll' }, { text: ' ' }, { text: 'gemütlich' }, { text: '!' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Na klar, nach Feierabend im Park ist es am besten!',
      penpalReplySegments: [],
      penpalReplyMeaning: 'Of course, in the park after work is the best!',
      keyPhrases: [{ text: 'nach Feierabend', meaning: 'after work' }],
    }),
    'de',
  );
  assert.ok(parsedTurn.penpalReplySegments.some((s) => s.text === 'Feierabend'));
  assert.equal(parsedTurn.recast, undefined);

  const parsedCam = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'de',
      sceneSummary: 'Berlin bakery board',
      fullTranslation: 'Freshly baked pretzels',
      blocks: [
        {
          originalText: 'Frisch gebacken',
          segments: [
            { text: 'Frisch', reading: 'frish' },
            { text: ' ' },
            { text: 'gebacken' },
          ],
          translation: 'Freshly baked',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 900 },
          words: [{ text: 'Frisch', reading: 'frish', meaning: 'fresh' }],
        },
      ],
    }),
    'de',
  );
  assert.equal(parsedCam.detectedLanguage, 'de');
  assert.equal(parsedCam.blocks[0].segments[0].reading, 'frish');
  assert.equal(parsedCam.words[0].reading, undefined);
});

test('DE_PACK sample conversation includes mixed-language bridges, recast, Fluency Meter, ü/ch mouth-feel cue, and Expression Notes', () => {
  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.id === 'sample_de_feierabend_walk');
  assert.ok(conv, 'Expected sample_de_feierabend_walk in createSampleConversations()');
  assert.equal(conv.language, 'de');
  assert.equal(conv.penpalId, 'lukas');
  assert.equal(conv.messages.length, 3);

  for (const msg of conv.messages) {
    assertGermanSegmentsValid(msg.text, msg.segments, `sample.${msg.id}`);
  }

  const userMsg = conv.messages[1];
  assert.equal(userMsg.role, 'user');
  assert.equal(userMsg.inputMode, 'voice');
  assert.ok(userMsg.mixedLanguageBridges && userMsg.mixedLanguageBridges.length >= 2);
  assert.ok(userMsg.mixedLanguageBridges.some((b) => b.target === 'Brezel'));
  assert.ok(userMsg.mixedLanguageBridges.some((b) => b.target === 'Bäckerei'));
  for (const bridge of userMsg.mixedLanguageBridges) {
    if (bridge.segments) {
      assertGermanSegmentsValid(bridge.target, bridge.segments, `bridge.${bridge.target}`);
    }
  }

  assert.ok(userMsg.recast, 'Expected gentle German recast on sample user turn');
  assertGermanSegmentsValid(userMsg.recast.text, userMsg.recast.segments, 'sample.recast');
  assert.match(userMsg.recast.text, /Brezel/);
  assert.match(userMsg.recast.text, /Bäckerei/);
  assert.match(userMsg.recast.text, /Feierabend/);

  assert.ok(userMsg.pronunciationCue, 'Expected mouth-feel pronunciation cue on ü/ch');
  assert.match(userMsg.pronunciationCue.targetWord, /ü/);
  assert.match(userMsg.pronunciationCue.targetWord, /ch/);
  assert.match(userMsg.pronunciationCue.mouthFeelCue, /ü/);
  assert.match(userMsg.pronunciationCue.mouthFeelCue, /ch/);

  assert.ok(userMsg.fluency, 'Expected Fluency Meter on sample user turn');
  assert.ok(userMsg.fluency.tier >= 1 && userMsg.fluency.tier <= 4);
  assert.ok(userMsg.fluency.vibeLabel.trim().length > 0);
  assert.ok(userMsg.fluency.upgradeSuggestion);
  assertGermanSegmentsValid(
    userMsg.fluency.upgradeSuggestion.text,
    userMsg.fluency.upgradeSuggestion.segments,
    'sample.fluency.upgrade',
  );

  const replyMsg = conv.messages[2];
  assert.equal(replyMsg.role, 'penpal');
  assert.ok(replyMsg.expressionNotes && replyMsg.expressionNotes.length >= 3);
  const noteExpressions = replyMsg.expressionNotes.map((n) => n.expression).join(' ');
  assert.match(noteExpressions, /Feierabend/);
  assert.match(noteExpressions, /Gemütlichkeit/);
  assert.match(noteExpressions, /Späti/);
  assert.match(noteExpressions, /na klar/);
  for (const note of replyMsg.expressionNotes) {
    assertGermanSegmentsValid(note.expression, note.segments, `sample.note(${note.expression})`);
    assert.ok(note.explanation.trim().length > 0);
  }

  const dePhrase = sample.phrases.find((p) => p.language === 'de');
  assert.ok(dePhrase, 'Expected sample German phrase in createSampleConversations()');
  assert.equal(dePhrase.conversationId, conv.id);
  assertGermanSegmentsValid(dePhrase.text, dePhrase.segments, 'sample.phrase.de');
});

test('DE_PACK includes 4 authentic Berlin Everyday Moments with pocket phrases', () => {
  const moments = EVERYDAY_MOMENTS.de;
  assert.equal(moments.length, 4);

  const titles = moments.map((m) => m.title).join(' | ');
  assert.match(titles, /Morning Bäckerei.*Brötchen holen/);
  assert.match(titles, /Corner Späti Chat.*Am Späti/);
  assert.match(titles, /Feierabend Park Walk.*Im Park/);
  assert.match(titles, /Cozy Café Table.*Kaffee & Kuchen/);

  const seenIds = new Set<string>();
  for (const moment of moments) {
    assert.equal(seenIds.has(moment.id), false);
    seenIds.add(moment.id);
    assert.equal(moment.language, 'de');
    assert.match(moment.location, /Berlin/);
    assert.ok(moment.settingSummary.trim().length > 0);
    assert.ok(moment.scenarioPrompt.trim().length > 20);
    assert.equal(moment.openingMessage.role, 'penpal');
    assert.ok(moment.openingMessage.meaning && moment.openingMessage.meaning.trim().length > 0);
    assertGermanSegmentsValid(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    for (const kp of moment.openingMessage.keyPhrases ?? []) {
      assert.ok(kp.meaning.trim().length > 0);
      assertGermanSegmentsValid(kp.text, kp.segments, `${moment.id}.opening.kp(${kp.text})`);
    }
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const phrase of moment.pocketPhrases) {
      assert.ok(phrase.meaning.trim().length > 0);
      assertGermanSegmentsValid(phrase.text, phrase.segments, `${moment.id}.pocket(${phrase.text})`);
    }
  }
});

test('DE_PACK includes 5 curated Echo items, 7 Vocab Flashcards, 6+ Conjugation Muscle cards, and 4 Reply Sparks', () => {
  const echoItems = CURATED_ECHO_ITEMS.de;
  assert.equal(echoItems.length, 5);
  for (const item of echoItems) {
    assert.equal(item.language, 'de');
    assert.equal(item.source, 'curated');
    assert.ok(item.meaning.trim().length > 0);
    assert.ok(item.contextHint.trim().length > 0);
    assertGermanSegmentsValid(item.text, item.segments, item.id);
  }

  const deck = buildPracticeDeck('de', []);
  assert.equal(deck.length, 5);

  const demo1 = getOfflineEchoDemoCoach(echoItems[0]);
  assert.equal(demo1.heardText, echoItems[0].text);
  assert.ok(demo1.soundSpotlights && demo1.soundSpotlights.length === 1);
  const demo2 = getOfflineEchoDemoCoach(echoItems[1]);
  assert.match(demo2.soundSpotlights?.[0].targetWord ?? '', /gemütlich/);
  const demoFallback = getOfflineEchoDemoCoach(echoItems[4]);
  assert.equal(demoFallback.soundSpotlights?.length, 1);

  const sparks = OFFLINE_REPLY_SPARKS.de;
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assert.ok(spark.meaning.trim().length > 0);
    assert.ok(spark.vibe && spark.vibe.trim().length > 0);
    assertGermanSegmentsValid(spark.text, spark.segments, `spark.de.${spark.text}`);
  }

  const flashcards = VOCAB_FLASHCARDS.de;
  assert.equal(flashcards.length, 7);
  const cardIds = new Set<string>();
  for (const card of flashcards) {
    assert.equal(cardIds.has(card.id), false);
    cardIds.add(card.id);
    assert.equal(card.language, 'de');
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
    assertGermanSegmentsValid(card.frontText, card.frontSegments, `${card.id}.front`);
    assertGermanSegmentsValid(card.exampleText, card.exampleSegments, `${card.id}.example`);
  }
  const allCardFronts = flashcards.map((c) => c.frontText).join(' ');
  for (const marker of ['Feierabend', 'gemütlich', 'Späti', 'na klar', 'alles klar', 'voll gut']) {
    assert.ok(allCardFronts.includes(marker), `Expected German flashcards to include "${marker}"`);
  }

  // Conjugation Muscle cards (6+ everyday spoken German verb cards)
  const conjCards = CONJUGATION_CARDS.de;
  assert.ok(conjCards && conjCards.length >= 6, 'Expected at least 6 German conjugationCards');
  assert.deepEqual(DE_PACK.conjugationCards, conjCards);

  const verbsText = conjCards.map((c) => c.infinitive.toLowerCase()).join(' ');
  for (const verb of ['sein', 'haben', 'gehen', 'machen', 'können', 'möchten']) {
    assert.ok(verbsText.includes(verb), `Expected German conjugation card for "${verb}"`);
  }

  const conjIds = new Set<string>();
  for (const card of conjCards) {
    assert.equal(conjIds.has(card.id), false);
    conjIds.add(card.id);
    assert.equal(card.language, 'de');
    assert.ok(card.tenseLabel.trim().length > 0);
    assert.ok(card.pronoun.trim().length > 0);
    assert.ok(card.promptSentence.includes('___'), `${card.id} promptSentence must include ___`);
    assert.ok(
      card.fullSentence.includes(card.answerForm),
      `${card.id} fullSentence "${card.fullSentence}" must include answerForm "${card.answerForm}"`,
    );
    assert.equal(
      card.promptSentence.replace('___', card.answerForm),
      card.fullSentence,
      `${card.id} filling ___ with answerForm must equal fullSentence`,
    );
    assertGermanSegmentsValid(card.fullSentence, card.fullSegments, `${card.id}.full`);
    assert.ok(card.meaning.trim().length > 0);
    assert.equal(
      card.miniPattern.length,
      4,
      `${card.id} must have a 4-form tappable miniPattern`,
    );
    for (const form of card.miniPattern) {
      assert.ok(form.trim().length > 0);
      assert.equal(form.includes('/'), false, `${card.id} miniPattern "${form}" should be clean TTS text`);
    }
  }
});

test('DE_PACK includes 2 Berlin Camera Lens sample signs with valid 0..1000 aligned boxes', () => {
  const signs = CAMERA_SAMPLE_SIGNS.de;
  assert.equal(signs.length, 2);

  const titles = signs.map((s) => `${s.title} · ${s.subtitle}`).join(' | ');
  assert.match(titles, /Berlin Bäckerei Chalkboard.*Frisch gebacken/);
  assert.match(titles, /Neighborhood Café Menu.*Kaffee & Kuchen/);

  for (const sign of signs) {
    assert.equal(sign.language, 'de');
    assert.equal(sign.result.detectedLanguage, 'de');
    assert.ok(sign.aspectRatio > 0);
    assert.ok(sign.palette.background.startsWith('#'));
    assert.ok(sign.palette.accent.startsWith('#'));
    assert.ok(sign.result.blocks.length >= 4);
    assert.ok(sign.result.words.length >= 8);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertGermanSegmentsValid(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.equal(word.reading, undefined, `German camera word "${word.text}" must omit reading`);
        assert.ok(word.box, `German camera word "${word.text}" must have a bounding box`);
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
});

test('DE_PACK Clarification Hints and 5 Escalating Level Check Prompts work cleanly', () => {
  // Fallback clarification hints (no prior penpal message)
  const fallbackHints = buildClarificationHints('de');
  assert.equal(fallbackHints.length, 3);
  assert.deepEqual(
    fallbackHints.map((h) => h.kind),
    ['meaning', 'repeat', 'slower'],
  );
  assert.equal(fallbackHints[0].text, 'Was bedeutet «dieses Wort»?');
  assert.equal(fallbackHints[1].text, 'Kannst du das nochmal sagen?');
  assert.equal(fallbackHints[2].text, 'Kannst du ein bisschen langsamer sprechen?');
  for (const hint of fallbackHints) {
    assertGermanSegmentsValid(hint.text, hint.segments, `clarify.fallback.${hint.id}`);
  }

  // Dynamic word slotting from penpal message & explicit word
  const greetingMessage: TurnMessage = {
    ...PENPALS.de.greeting,
    id: 'de_greet_test',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMessage);
  assert.ok(extracted.length >= 2 && extracted.length <= 5);
  assert.equal(extracted[0].text, 'Na, wie geht’s');

  const slotted = buildClarificationHints('de', greetingMessage, 'Feierabend');
  assert.equal(slotted[0].text, 'Was bedeutet «Feierabend»?');
  assert.equal(slotted[0].meaning, 'What does “Feierabend” mean?');
  assertGermanSegmentsValid(slotted[0].text, slotted[0].segments, 'clarify.slotted');

  // 5 escalating Level Check prompts
  const prompts = LEVEL_CHECK_PROMPTS.de;
  assert.deepEqual(
    prompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const prompt of prompts) {
    assert.ok(prompt.meaning.trim().length > 0);
    assert.ok(prompt.cue.trim().length > 0);
    assertGermanSegmentsValid(prompt.promptText, prompt.segments, prompt.id);
  }

  const levelPromptStr = buildLevelCheckPrompt('de', prompts, 'en');
  assert.match(levelPromptStr, /Lukas/);
  assert.match(levelPromptStr, /Berlin/);

  const offlineEst = estimateLevelOffline('de', [
    {
      promptId: 'level_de_1',
      tier: 'seedling',
      promptText: prompts[1].promptText,
      spokenText: 'Na Lukas, morgens trinke ich gern Kaffee!',
      durationMs: 3200,
    },
    {
      promptId: 'level_de_2',
      tier: 'growing',
      promptText: prompts[2].promptText,
      spokenText: 'Letztes Wochenende war ich im Park spazieren, es war voll gemütlich.',
      durationMs: 4600,
    },
  ]);
  assert.equal(offlineEst.recommendedLevel, 'growing');
});

test('DE_PACK integrates cleanly with per-dialect syncMerge and progress partitioning', () => {
  const sample = createSampleConversations();
  const convByDialect = groupConversationsByDialect(sample.conversations);
  const phraseByDialect = groupPhrasesByDialect(sample.phrases);

  assert.equal(convByDialect.de?.length, 1);
  assert.equal(convByDialect.de?.[0].id, 'sample_de_feierabend_walk');
  assert.equal(phraseByDialect.de?.length, 1);

  const summary = buildDialectProgressSummary('de', {
    level: 'growing',
    levelCheckedAt: '2026-12-29T03:00:00Z',
    conversations: sample.conversations,
    phrases: sample.phrases,
    cardFamiliarity: { conj_de_sein: 'natural', card_de_feierabend: 'warming_up' },
    existingUpdatedAt: '2026-12-29T02:00:00Z',
  });
  assert.equal(summary.language, 'de');
  assert.equal(summary.level, 'growing');
  assert.equal(summary.conversationCount, 1);
  assert.equal(summary.phraseCount, 1);
  assert.deepEqual(summary.cardFamiliarity, {
    conj_de_sein: 'natural',
    card_de_feierabend: 'warming_up',
  });

  const syncable = pickSyncableSettings({
    ...DEFAULT_SETTINGS,
    activeLanguage: 'de',
    levels: { ...DEFAULT_SETTINGS.levels, de: 'conversational' },
  });
  assert.equal(syncable.activeLanguage, 'de');
  assert.equal(syncable.levels.de, 'conversational');

  const merged = applyRemoteSettings(DEFAULT_SETTINGS, {
    activeLanguage: 'de',
    enabledLanguages: ['ja', 'fr', 'de'],
    levels: { ...DEFAULT_SETTINGS.levels, de: 'growing' },
  });
  assert.equal(merged.activeLanguage, 'de');
  assert.equal(merged.levels.de, 'growing');
  assert.deepEqual(merged.enabledLanguages, ['ja', 'fr', 'de']);
});
