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
import { ES_PACK } from '../src/languages/packs/es.ts';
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

function assertSpanishWordSegments(text: string, segments: TextSegment[], label: string) {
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
      `${label}: Spanish segment "${seg.text}" must omit ruby reading`,
    );
  }
  if (text.includes(' ')) {
    assert.ok(segments.length >= 3, `${label}: multi-word Spanish text should be word-segmented`);
  }
}

test('Spanish (es) pack metadata, Sofía profile, registry visibility, and accents match spec', () => {
  assert.equal(isSupportedLanguageCode('es'), true);
  assert.equal(getLanguagePack('es'), ES_PACK);
  assert.equal(LANGUAGE_PACKS.es, ES_PACK);
  assert.ok(CORE_LANGUAGES.includes('es'));
  assert.ok(ALL_LANGUAGES.includes('es'));
  assert.ok(getVisibleLanguages(false).includes('es'));
  assert.ok(getVisibleLanguages(true).includes('es'));

  assert.equal(ES_PACK.code, 'es');
  assert.equal(ES_PACK.family, 'spanish');
  assert.equal(ES_PACK.familyLabel, 'Spanish');
  assert.equal(ES_PACK.category, 'core');
  assert.equal(ES_PACK.hiddenByDefault, undefined);
  assert.equal(ES_PACK.rubySystem, 'none');
  assert.equal(supportsRubyReadings('es'), false);
  assert.equal(getRubyLabel('es'), undefined);
  assert.deepEqual(ES_PACK.constructFeatures, ['concept', 'idiom', 'slang']);

  const sofia = PENPALS.es;
  assert.equal(sofia.id, 'sofia');
  assert.equal(sofia.language, 'es');
  assert.equal(sofia.name, 'Sofía');
  assert.equal(sofia.nativeName, 'Sofía');
  assert.equal(sofia.languageLabel, 'Spanish');
  assert.equal(sofia.nativeLanguageLabel, 'Español');
  assert.equal(sofia.city, 'Mexico City');
  assert.equal(sofia.speechLocale, 'es-MX');
  assert.equal(sofia.geminiVoiceName, 'Leda');
  assert.equal(sofia.accent, '#B6721E');
  assert.equal(sofia.accentDark, '#E6A954');
  assert.equal(sofia.accentSoft, '#FCF2E3');
  assert.equal(sofia.accentSoftDark, '#332512');
  assert.equal(sofia.monogram, 'So');
  assert.equal(getPenpalAccent('es', false), '#B6721E');
  assert.equal(getPenpalAccent('es', true), '#E6A954');
  assert.equal(DEFAULT_SETTINGS.levels.es, 'seedling');
  assert.ok(DEFAULT_SETTINGS.enabledLanguages.includes('es'));

  assert.match(ES_PACK.ttsDialectCue, /Mexican Spanish/);
  assert.match(ES_PACK.ttsDialectCue, /Español de México/);
  assertSpanishWordSegments(sofia.greeting.text, sofia.greeting.segments, 'sofia.greeting');
  assert.ok(sofia.greeting.meaning && sofia.greeting.meaning.trim().length > 0);
  for (const kp of sofia.greeting.keyPhrases ?? []) {
    assertSpanishWordSegments(kp.text, kp.segments, `sofia.greeting.kp(${kp.text})`);
  }
});

test('Spanish sample conversation (sample_es_tacos_cafecito) includes bridges, recast, fluency, mouth-feel cue, and cultural expressionNotes', () => {
  const { conversations, phrases } = createSampleConversations();
  const sampleConv = conversations.find((c) => c.id === 'sample_es_tacos_cafecito');
  assert.ok(sampleConv, 'Expected sample_es_tacos_cafecito in createSampleConversations()');
  assert.equal(sampleConv.language, 'es');
  assert.equal(sampleConv.penpalId, 'sofia');
  assert.equal(sampleConv.messages.length, 3);

  const [greetingMsg, userMsg, replyMsg] = sampleConv.messages;
  assert.equal(greetingMsg.role, 'penpal');
  assert.equal(userMsg.role, 'user');
  assert.equal(userMsg.inputMode, 'voice');
  assert.equal(replyMsg.role, 'penpal');

  assertSpanishWordSegments(userMsg.text, userMsg.segments, 'sample.user');
  assert.ok(userMsg.mixedLanguageBridges && userMsg.mixedLanguageBridges.length >= 1);
  assert.ok(
    userMsg.mixedLanguageBridges.some((b) => b.english.toLowerCase().includes('street tacos')),
  );
  assert.ok(userMsg.recast, 'Sample user turn should include gentle recast');
  assertSpanishWordSegments(userMsg.recast.text, userMsg.recast.segments, 'sample.recast');
  assert.ok(userMsg.recast.text.includes('cafecito de olla'));

  assert.ok(userMsg.pronunciationCue, 'Sample user turn should include voice mouth-feel cue');
  assert.ok(userMsg.pronunciationCue.targetWord.trim().length > 0);
  assert.ok(userMsg.pronunciationCue.mouthFeelCue.trim().length > 0);

  assert.ok(userMsg.fluency, 'Sample user turn should include 4-tier fluency assessment');
  assert.ok(userMsg.fluency.tier >= 1 && userMsg.fluency.tier <= 4);
  assert.ok(userMsg.fluency.vibeLabel.trim().length > 0);
  assert.ok(userMsg.fluency.upgradeSuggestion);
  assertSpanishWordSegments(
    userMsg.fluency.upgradeSuggestion.text,
    userMsg.fluency.upgradeSuggestion.segments,
    'sample.upgrade',
  );

  assertSpanishWordSegments(replyMsg.text, replyMsg.segments, 'sample.reply');
  assert.ok(replyMsg.expressionNotes && replyMsg.expressionNotes.length >= 3);
  const noteExpressions = replyMsg.expressionNotes.map((n) => n.expression.toLowerCase()).join(' ');
  for (const concept of ['sobremesa', 'ahorita', 'qué padre', 'provecho']) {
    assert.ok(
      noteExpressions.includes(concept),
      `Sample reply expressionNotes should explain "${concept}"`,
    );
  }
  for (const note of replyMsg.expressionNotes) {
    assertSpanishWordSegments(note.expression, note.segments, `sample.note(${note.expression})`);
    assert.ok(note.explanation.trim().length > 0);
  }

  const esPhrase = phrases.find((p) => p.language === 'es');
  assert.ok(esPhrase, 'Expected sample Spanish saved phrase');
  assert.equal(esPhrase.conversationId, sampleConv.id);
  assertSpanishWordSegments(esPhrase.text, esPhrase.segments, 'samplePhrase');
});

test('Spanish Everyday Moments provide 4 authentic Mexico City scenes with tappable segments and pocket phrases', () => {
  const moments = EVERYDAY_MOMENTS.es;
  assert.equal(moments.length, 4);

  const titlesJoined = moments.map((m) => m.title).join(' | ');
  for (const expected of [
    'Taco Stand in Roma',
    'Sunday Market',
    'Café de Olla Chat',
    'Asking for a Ride',
  ]) {
    assert.ok(titlesJoined.includes(expected), `Expected moment title containing "${expected}"`);
  }

  const seenIds = new Set<string>();
  for (const moment of moments) {
    assert.equal(seenIds.has(moment.id), false);
    seenIds.add(moment.id);
    assert.equal(moment.language, 'es');
    assert.ok(moment.location.includes('Mexico City'));
    assert.ok(moment.settingSummary.trim().length > 10);
    assert.ok(moment.scenarioPrompt.trim().length > 20);
    assert.equal(moment.openingMessage.role, 'penpal');
    assertSpanishWordSegments(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `${moment.id}.opening`,
    );
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const phrase of moment.pocketPhrases) {
      assert.ok(phrase.meaning.trim().length > 0);
      assertSpanishWordSegments(phrase.text, phrase.segments, `${moment.id}.pocket(${phrase.text})`);
    }
  }
});

test('Spanish Vocab Flashcards (7) and Conjugation Muscle cards (16 spoken verbs w/ ustedes + pro-drop) are complete and valid', () => {
  const flashcards = VOCAB_FLASHCARDS.es;
  assert.equal(flashcards.length, 7);
  const seenFlashIds = new Set<string>();
  const allCardText = flashcards.map((c) => `${c.frontText} ${c.exampleText}`).join(' ');
  for (const marker of ['Qué onda', 'qué padre', 'ahorita', 'provecho', 'sobremesa', 'cafecito', 'platicar']) {
    assert.ok(allCardText.includes(marker), `Expected Spanish flashcards to include "${marker}"`);
  }
  for (const card of flashcards) {
    assert.equal(seenFlashIds.has(card.id), false);
    seenFlashIds.add(card.id);
    assert.equal(card.language, 'es');
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
    assertSpanishWordSegments(card.frontText, card.frontSegments, `${card.id}.front`);
    assertSpanishWordSegments(card.exampleText, card.exampleSegments, `${card.id}.example`);
  }

  const conjCards = CONJUGATION_CARDS.es;
  assert.ok(conjCards && conjCards.length >= 16, 'Expected at least 16 Spanish conjugationCards');
  assert.equal(conjCards.length, 16);

  const infinitives = conjCards.map((c) => c.infinitive.toLowerCase()).join(' ');
  for (const verb of ['ser', 'estar', 'ir', 'tener', 'hacer', 'querer']) {
    assert.ok(infinitives.includes(verb), `Expected Spanish conjugation card for "${verb}"`);
  }

  const seenConjIds = new Set<string>();
  for (const card of conjCards) {
    assert.equal(seenConjIds.has(card.id), false);
    seenConjIds.add(card.id);
    assert.equal(card.language, 'es');
    assert.ok(card.pronoun.trim().length > 0);
    assert.ok(card.tenseLabel.trim().length > 0);
    assert.ok(card.promptSentence.includes('___'), `${card.id}: promptSentence must include ___`);
    assert.equal(
      card.promptSentence.replace('___', card.answerForm),
      card.fullSentence,
      `${card.id}: filling ___ with answerForm must equal fullSentence`,
    );
    assertSpanishWordSegments(card.fullSentence, card.fullSegments, `${card.id}.full`);
    assert.equal(
      card.miniPattern.length,
      5,
      `${card.id}: miniPattern must have 5 spoken forms (including ustedes)`,
    );
    assert.ok(
      card.miniPattern.some((form) => form.toLowerCase().includes('ustedes')),
      `${card.id}: miniPattern must include Latin American "ustedes"`,
    );
    assert.ok(
      card.miniPattern.some((form) =>
        form.toLowerCase().includes(card.answerForm.toLowerCase()),
      ),
      `${card.id}: miniPattern must include answerForm "${card.answerForm}"`,
    );
  }

  const irCard = conjCards.find((c) => c.id === 'conj_es_ir');
  assert.deepEqual(irCard?.miniPattern, ['voy', 'vas', 'va', 'vamos', 'ustedes van']);
  const tenerCard = conjCards.find((c) => c.id === 'conj_es_tener');
  assert.equal(tenerCard?.promptSentence, '¿___ hambre ahorita?');
  assert.equal(tenerCard?.answerForm, 'Tienes');
});

test('Spanish Echo items (5), Reply Sparks (4), Offline Echo Coach, Level Check (5), and Clarification Hints work cleanly', () => {
  const echoItems = CURATED_ECHO_ITEMS.es;
  assert.equal(echoItems.length, 5);
  for (const item of echoItems) {
    assert.equal(item.language, 'es');
    assert.equal(item.source, 'curated');
    assertSpanishWordSegments(item.text, item.segments, item.id);
    const coach = getOfflineEchoDemoCoach(item);
    assert.equal(coach.heardText, item.text);
    assert.ok(coach.warmFeedback.length > 0);
    assert.ok(coach.soundSpotlights && coach.soundSpotlights.length === 1);
    assert.ok(coach.soundSpotlights[0].mouthFeelCue.length > 0);
  }

  const deck = buildPracticeDeck('es', []);
  assert.equal(deck.length, 5);

  const sparks = OFFLINE_REPLY_SPARKS.es;
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assert.ok(spark.meaning.trim().length > 0);
    assert.ok(spark.vibe && spark.vibe.trim().length > 0);
    assertSpanishWordSegments(spark.text, spark.segments, `spark(${spark.text})`);
  }

  // Clarification hints (fallback + dynamic slotting from Sofía greeting + custom word)
  const fallbackHints = buildClarificationHints('es');
  assert.equal(fallbackHints.length, 3);
  assert.deepEqual(
    fallbackHints.map((h) => h.kind),
    ['meaning', 'repeat', 'slower'],
  );
  assert.equal(fallbackHints[0].text, '¿Qué significa «esta palabra»?');
  assert.equal(fallbackHints[1].text, '¿Puedes repetir eso, por favor?');
  assert.equal(fallbackHints[2].text, '¿Puedes hablar un poquito más despacio?');
  for (const hint of fallbackHints) {
    assertSpanishWordSegments(hint.text, hint.segments, `hint.${hint.id}`);
  }

  const greetingTurn: TurnMessage = {
    ...PENPALS.es.greeting,
    id: 'es_greet_test',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingTurn);
  assert.ok(extracted.length >= 2 && extracted.length <= 5);
  assert.equal(extracted[0].text, 'platicar un rato');

  const customHints = buildClarificationHints('es', greetingTurn, 'sobremesa');
  assert.equal(customHints[0].text, '¿Qué significa «sobremesa»?');
  assert.equal(customHints[0].meaning, 'What does “sobremesa” mean?');
  assertSpanishWordSegments(customHints[0].text, customHints[0].segments, 'customHint.meaning');

  // Level check-in prompts (5 escalating tiers) & offline estimator
  const prompts = LEVEL_CHECK_PROMPTS.es;
  assert.deepEqual(
    prompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const prompt of prompts) {
    assertSpanishWordSegments(prompt.promptText, prompt.segments, prompt.id);
    assert.ok(prompt.meaning.trim().length > 0);
    assert.ok(prompt.cue.trim().length > 0);
  }
  const offlineEst = estimateLevelOffline('es', [
    {
      promptId: prompts[1].id,
      tier: 'seedling',
      promptText: prompts[1].promptText,
      spokenText: '¡Hola Sofía! Yo prefiero café por la mañana.',
      durationMs: 3600,
    },
    {
      promptId: prompts[2].id,
      tier: 'growing',
      promptText: prompts[2].promptText,
      spokenText: 'El fin de semana fui al mercado y comí tacos al pastor con mis amigos.',
      durationMs: 5200,
    },
  ]);
  assert.equal(offlineEst.recommendedLevel, 'growing');
});

test('Spanish Camera Sample Signs (Taquería & Panadería) have aligned 0..1000 boxes and hit-test accurately', () => {
  const signs = CAMERA_SAMPLE_SIGNS.es;
  assert.equal(signs.length, 2);
  assert.match(signs[0].title, /Taquería Street Board/);
  assert.match(signs[1].title, /Neighborhood Panadería/);

  for (const sign of signs) {
    assert.equal(sign.language, 'es');
    assert.equal(sign.result.detectedLanguage, 'es');
    assert.ok(sign.result.blocks.length === 4);
    assert.ok(sign.result.words.length >= 8);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertSpanishWordSegments(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.equal(word.reading, undefined, `Spanish camera word "${word.text}" must omit reading`);
        assert.ok(word.box, `Camera word "${word.text}" must define a box`);
        assert.ok(word.box.ymin >= block.box.ymin && word.box.ymax <= block.box.ymax);
        assert.ok(word.box.xmin >= block.box.xmin && word.box.xmax <= block.box.xmax);
        assert.ok(word.box.ymax > word.box.ymin && word.box.xmax > word.box.xmin);

        const centerX = ((word.box.xmin + word.box.xmax) / 2 / 1000) * 390;
        const centerY = ((word.box.ymin + word.box.ymax) / 2 / 1000) * 520;
        const hit = findHitWordAtPoint(centerX, centerY, sign.result.words, 390, 520);
        assert.equal(
          hit?.id,
          word.id,
          `Tapping center of "${word.text}" (${word.id}) in ${sign.id} must hit itself`,
        );
      }
    }
  }
});

test('Spanish persona, mouth-feel, camera, echo, sparks, and level-check prompts propagate cleanly', () => {
  const talkPrompt = buildPenpalSystemInstruction('es', 'growing', undefined, 'en');
  assert.match(talkPrompt, /Sofía/);
  assert.match(talkPrompt, /Roma Norte/);
  assert.match(talkPrompt, /pure Spanish vowels/i);
  assert.match(talkPrompt, /tap "r"|rolled "rr"/i);
  assert.match(talkPrompt, /sobremesa/);
  assert.match(talkPrompt, /ahorita/);
  assert.match(talkPrompt, /qué padre/i);
  assert.match(talkPrompt, /provecho/i);

  const echoPrompt = buildEchoCoachPrompt(
    'es',
    '¡Qué padre! Me encantó ese cafecito.',
    'How awesome! I loved that little coffee.',
    'echo',
  );
  assert.match(echoPrompt, /Sofía/);
  assert.match(echoPrompt, /pure Spanish vowels/i);
  assert.match(echoPrompt, /rolled "rr"/i);

  const sparksPrompt = buildReplySparksPrompt('es', 'seedling', []);
  assert.match(sparksPrompt, /Sofía/);
  assert.match(sparksPrompt, /Spanish \(Español\)/);

  const levelPrompt = buildLevelCheckPrompt('es', LEVEL_CHECK_PROMPTS.es, 'en');
  assert.match(levelPrompt, /Sofía/);
  assert.match(levelPrompt, /NEVER a graded placement test/i);

  const camPrompt = buildCameraTranslationPrompt('es', 'capture', 'en');
  assert.match(camPrompt, /Spanish \(Español, code "es"\)/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('es'));

  // Segmentation & parsers for Spanish
  const segs = fallbackSegmentText('¡Qué padre, Sofía!', 'es');
  assertSpanishWordSegments('¡Qué padre, Sofía!', segs, 'fallbackSegmentText');
  const norm = normalizeSegments(
    [
      { text: '¡Qué', reading: 'keh' },
      { text: ' ' },
      { text: 'padre', reading: 'padre' },
      { text: '!' },
    ],
    '¡Qué padre!',
    'es',
  );
  assert.equal(norm[0].reading, 'keh');
  assert.equal(norm[2].text, 'padre!');
  assert.equal(norm[2].reading, undefined);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Hola Sofía, hoy tomé un cafecito',
      heardSegments: [],
      mixedLanguageBridges: [],
      penpalReplyText: '¡Qué padre! ¿Te gustó con canela?',
      penpalReplySegments: [],
      penpalReplyMeaning: 'How awesome! Did you like it with cinnamon?',
      keyPhrases: [{ text: '¡Qué padre!', meaning: 'How awesome!' }],
      fluency: { tier: 3, vibeLabel: 'Super warm and natural!' },
      expressionNotes: [
        {
          expression: '¡Qué padre!',
          segments: [],
          kind: 'slang',
          explanation: 'Warm everyday Mexican Spanish for "how awesome!"',
        },
      ],
    }),
    'es',
  );
  assert.equal(parsedTurn.fluency?.tier, 3);
  assert.equal(parsedTurn.expressionNotes?.[0].kind, 'slang');
  assertSpanishWordSegments(
    parsedTurn.penpalReplyText,
    parsedTurn.penpalReplySegments,
    'parsedTurn.reply',
  );

  const parsedCam = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'es',
      sceneSummary: 'Corner taquería sign',
      fullTranslation: 'Tacos al Pastor',
      blocks: [
        {
          originalText: 'Tacos al Pastor',
          segments: [],
          translation: 'Tacos al Pastor',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 900 },
          words: [
            {
              text: 'Tacos',
              reading: 'strip-me',
              meaning: 'tacos',
              box: { ymin: 110, xmin: 110, ymax: 290, xmax: 400 },
            },
          ],
        },
      ],
    }),
    'es',
  );
  assert.equal(parsedCam.detectedLanguage, 'es');
  assert.equal(parsedCam.words[0].reading, undefined);
});
