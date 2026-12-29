import assert from 'node:assert/strict';
import test from 'node:test';

import { CAMERA_SAMPLE_SIGNS } from '../src/constants/cameraSamples.ts';
import {
  createSampleConversations,
  createStarterConversation,
  DEFAULT_SETTINGS,
  PENPALS,
} from '../src/constants/penpals.ts';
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
import { EN_GB_PACK } from '../src/languages/packs/en-GB.ts';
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
  extractLetterTakeaways,
} from '../src/services/practicePrompt.ts';
import type { TextSegment, TurnMessage } from '../src/types/penpal.ts';
import { findHitWordAtPoint } from '../src/utils/cameraGeometry.ts';
import {
  buildDialectProgressSummary,
  groupConversationsByDialect,
  groupPhrasesByDialect,
  sanitizeConversationForCloud,
} from '../src/utils/syncMerge.ts';

function assertEnglishSegments(text: string, segments: TextSegment[], label: string): void {
  assert.ok(segments.length > 0, `${label}: expected non-empty segments`);
  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
    `${label}: joined segments must exactly equal "${text}"`,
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
}

test('EN_GB_PACK is registered in LANGUAGE_PACKS and CORE_LANGUAGES with exact Oliver · London profile', () => {
  assert.equal(isSupportedLanguageCode('en-GB'), true);
  assert.equal(LANGUAGE_PACKS['en-GB'], EN_GB_PACK);
  assert.equal(getLanguagePack('en-GB'), EN_GB_PACK);
  assert.ok(CORE_LANGUAGES.includes('en-GB'));
  assert.ok(ALL_LANGUAGES.includes('en-GB'));
  assert.ok(getVisibleLanguages(false).includes('en-GB'));
  assert.ok(getVisibleLanguages(true).includes('en-GB'));
  assert.equal(DEFAULT_SETTINGS.levels['en-GB'], 'seedling');
  assert.equal(buildDefaultLevels()['en-GB'], 'seedling');

  assert.equal(EN_GB_PACK.code, 'en-GB');
  assert.equal(EN_GB_PACK.family, 'english');
  assert.equal(EN_GB_PACK.familyLabel, 'English Accents');
  assert.equal(EN_GB_PACK.category, 'accent');
  assert.equal(EN_GB_PACK.hiddenByDefault, undefined);
  assert.equal(EN_GB_PACK.rubySystem, 'none');
  assert.equal(supportsRubyReadings('en-GB'), false);
  assert.equal(getRubyLabel('en-GB'), undefined);
  assert.deepEqual(EN_GB_PACK.constructFeatures, ['accent', 'idiom', 'slang', 'concept']);

  const oliver = PENPALS['en-GB'];
  assert.equal(oliver.id, 'oliver');
  assert.equal(oliver.language, 'en-GB');
  assert.equal(oliver.name, 'Oliver');
  assert.equal(oliver.nativeName, 'Oliver');
  assert.equal(oliver.languageLabel, 'English (UK)');
  assert.equal(oliver.nativeLanguageLabel, 'English · UK');
  assert.equal(oliver.city, 'London');
  assert.equal(oliver.speechLocale, 'en-GB');
  assert.equal(oliver.geminiVoiceName, 'Charon');
  assert.equal(oliver.accent, '#7E3B46');
  assert.equal(oliver.accentDark, '#D47D8B');
  assert.equal(oliver.accentSoft, '#F8EAEC');
  assert.equal(oliver.accentSoftDark, '#331B20');
  assert.equal(oliver.monogram, 'Ol');
  assert.equal(getPenpalAccent('en-GB', false), '#7E3B46');
  assert.equal(getPenpalAccent('en-GB', true), '#D47D8B');

  assert.match(EN_GB_PACK.ttsDialectCue, /Southern British/i);
  assert.match(EN_GB_PACK.ttsDialectCue, /non-rhotic/i);
  assert.match(EN_GB_PACK.ttsDialectCue, /intervocalic t/i);

  assertEnglishSegments(oliver.greeting.text, oliver.greeting.segments, 'greeting');
  assert.ok(oliver.greeting.meaning && oliver.greeting.meaning.length > 0);
  assert.ok(oliver.greeting.keyPhrases && oliver.greeting.keyPhrases.length >= 2);
  for (const kp of oliver.greeting.keyPhrases) {
    assertEnglishSegments(kp.text, kp.segments, `greeting.kp(${kp.text})`);
  }

  const starter = createStarterConversation('en-GB');
  assert.equal(starter.language, 'en-GB');
  assert.equal(starter.penpalId, 'oliver');
  assert.equal(starter.messages.length, 1);
  assert.equal(starter.messages[0].text, oliver.greeting.text);
});

test('EN_GB_PACK Talk, Practice, and Camera prompts encode London persona, mouth-feel, and US→UK contrasts', () => {
  const talkPrompt = buildPenpalSystemInstruction('en-GB', 'growing');
  assert.match(talkPrompt, /Oliver/);
  assert.match(talkPrompt, /Greenwich|London/);
  assert.match(talkPrompt, /non-rhotic/i);
  assert.match(talkPrompt, /water/i);
  assert.match(talkPrompt, /bath/i);
  assert.match(talkPrompt, /chemist/i);
  assert.match(talkPrompt, /takeaway/i);
  assert.match(talkPrompt, /cuppa/i);

  const talkPromptInZh = buildPenpalSystemInstruction('en-GB', 'seedling', undefined, 'zh-TW');
  assert.match(talkPromptInZh, /Traditional Chinese \(繁體中文\)/);

  const echoPrompt = buildEchoCoachPrompt(
    'en-GB',
    'Could I grab a glass of water and a proper cuppa, please?',
    'Could I have a glass of water and a really good cup of tea, please?',
    'echo',
  );
  assert.match(echoPrompt, /Oliver/);
  assert.match(echoPrompt, /non-rhotic/i);

  const sparksPrompt = buildReplySparksPrompt('en-GB', 'growing', []);
  assert.match(sparksPrompt, /Oliver/);

  const levelPrompt = buildLevelCheckPrompt('en-GB', LEVEL_CHECK_PROMPTS['en-GB']);
  assert.match(levelPrompt, /Oliver/);
  assert.match(levelPrompt, /NEVER a graded placement test/i);

  const camPrompt = buildCameraTranslationPrompt('en-GB', 'capture');
  assert.match(camPrompt, /en-GB/);
  assert.match(camPrompt, /Takeaway|Scones|Draught/);
  assert.ok(GEMINI_CAMERA_TRANSLATION_SCHEMA.properties.detectedLanguage.enum.includes('en-GB'));

  // Segmentation attaches trailing punctuation; normalization preserves explicit phonetic cues & strips identical readings
  const fallbackSegs = fallbackSegmentText('Fancy a cuppa, mate?', 'en-GB');
  assertEnglishSegments('Fancy a cuppa, mate?', fallbackSegs, 'fallbackSegmentText');
  assert.ok(fallbackSegs.some((s) => s.text === 'cuppa,'));

  const normalized = normalizeSegments(
    [
      { text: 'Proper', reading: 'proper' },
      { text: ' ' },
      { text: 'water', reading: 'WAW-tuh' },
    ],
    'Proper water',
    'en-GB',
  );
  assert.deepEqual(normalized, [
    { text: 'Proper' },
    { text: ' ' },
    { text: 'water', reading: 'WAW-tuh' },
  ]);

  const parsedTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'I stopped by the pharmacy for takeout.',
      heardSegments: [{ text: 'I stopped by the pharmacy for takeout.' }],
      recast: {
        text: 'I popped into the chemist for a takeaway.',
        segments: [{ text: 'I' }, { text: ' ' }, { text: 'popped' }],
        meaning: 'I stopped by the pharmacy for takeout.',
      },
      mixedLanguageBridges: [{ english: 'pharmacy', target: 'chemist' }],
      penpalReplyText: 'Oh, brilliant! Fancy a cuppa later?',
      penpalReplySegments: [],
      penpalReplyMeaning: 'Oh, awesome! Want tea later?',
      keyPhrases: [{ text: 'Fancy a cuppa?', meaning: 'Want a cup of tea?' }],
      fluency: {
        tier: 2,
        vibeLabel: 'Friendly with a few US turns of phrase',
      },
      expressionNotes: [
        {
          expression: 'cuppa',
          segments: [{ text: 'cuppa', reading: 'KUH-puh' }],
          kind: 'concept',
          explanation: 'Everyday UK shorthand for a comforting cup of tea.',
        },
      ],
    }),
    'en-GB',
  );
  assert.equal(parsedTurn.fluency?.tier, 2);
  assert.equal(parsedTurn.expressionNotes?.[0].kind, 'concept');
  assert.equal(parsedTurn.expressionNotes?.[0].segments[0].reading, 'KUH-puh');
  assertEnglishSegments(
    parsedTurn.penpalReplyText,
    parsedTurn.penpalReplySegments,
    'parsedTurn.penpalReplySegments',
  );

  const parsedCamera = parseCameraTranslationResponse(
    JSON.stringify({
      detectedLanguage: 'en-GB',
      sceneSummary: 'Greenwich corner bakery board',
      fullTranslation: 'Proper Cuppa & Warm Scones',
      blocks: [
        {
          originalText: 'Proper Cuppa',
          segments: [{ text: 'Proper' }, { text: ' ' }, { text: 'Cuppa' }],
          translation: 'Authentic British tea',
          box: { ymin: 100, xmin: 100, ymax: 300, xmax: 900 },
          words: [
            {
              text: 'Cuppa',
              reading: 'strip-me',
              meaning: 'cup of tea',
              box: { ymin: 120, xmin: 450, ymax: 280, xmax: 880 },
            },
          ],
        },
      ],
    }),
    'en-GB',
  );
  assert.equal(parsedCamera.detectedLanguage, 'en-GB');
  assert.equal(parsedCamera.words[0].reading, undefined);
});

test('EN_GB_PACK sample conversation & phrase showcase US→UK upgrade, crisp-t/non-rhotic cue, and accent expression notes', () => {
  const sample = createSampleConversations();
  const conv = sample.conversations.find((c) => c.id === 'sample_en_gb_london_cuppa');
  assert.ok(conv, 'Expected sample_en_gb_london_cuppa in createSampleConversations()');
  assert.equal(conv.language, 'en-GB');
  assert.equal(conv.penpalId, 'oliver');
  assert.equal(conv.messages.length, 3);

  const [greetingMsg, userMsg, replyMsg] = conv.messages;
  assert.equal(greetingMsg.role, 'penpal');
  assert.equal(userMsg.role, 'user');
  assert.equal(userMsg.inputMode, 'voice');
  assert.equal(replyMsg.role, 'penpal');

  for (const msg of conv.messages) {
    assertEnglishSegments(msg.text, msg.segments, `sample.${msg.id}`);
  }

  // US -> UK bridges & recast
  assert.ok(userMsg.recast, 'Sample user turn should include gentle London recast');
  assertEnglishSegments(userMsg.recast.text, userMsg.recast.segments, 'sample.recast');
  assert.match(userMsg.recast.text, /chemist/i);
  assert.match(userMsg.recast.text, /takeaway/i);
  assert.ok(userMsg.mixedLanguageBridges && userMsg.mixedLanguageBridges.length >= 2);
  assert.ok(userMsg.mixedLanguageBridges.some((b) => b.target.includes('chemist')));
  assert.ok(userMsg.mixedLanguageBridges.some((b) => b.target.includes('takeaway')));

  // Crisp-t / non-rhotic mouth-feel cue on "water"
  assert.ok(userMsg.pronunciationCue, 'Sample user turn should include pronunciationCue');
  assert.equal(userMsg.pronunciationCue.targetWord, 'water');
  assert.match(userMsg.pronunciationCue.soundLabel, /non-rhotic|crisp/i);
  assert.match(userMsg.pronunciationCue.mouthFeelCue, /tongue|t|r/i);

  // Fluency meter showing US -> UK upgrade
  assert.ok(userMsg.fluency, 'Sample user turn should include fluency assessment');
  assert.equal(userMsg.fluency.tier, 2);
  assert.ok(userMsg.fluency.upgradeSuggestion);
  assertEnglishSegments(
    userMsg.fluency.upgradeSuggestion.text,
    userMsg.fluency.upgradeSuggestion.segments,
    'sample.upgrade',
  );

  // Accent & British phrasing expression notes on Oliver's reply
  assert.ok(replyMsg.expressionNotes && replyMsg.expressionNotes.length >= 3);
  assert.ok(
    replyMsg.expressionNotes.some((n) => n.kind === 'accent'),
    'Expected at least one accent ExpressionNote on Oliver’s sample reply',
  );
  const noteExprs = replyMsg.expressionNotes.map((n) => n.expression.toLowerCase()).join(' ');
  assert.match(noteExprs, /water/);
  assert.match(noteExprs, /cuppa/);
  assert.match(noteExprs, /cheeky/);
  assert.match(noteExprs, /cheers/);
  for (const note of replyMsg.expressionNotes) {
    assertEnglishSegments(note.expression, note.segments, `sample.note(${note.expression})`);
    assert.ok(note.explanation.trim().length > 0);
  }

  const savedPhrase = sample.phrases.find((p) => p.language === 'en-GB');
  assert.ok(savedPhrase, 'Expected sample saved phrase for en-GB');
  assert.equal(savedPhrase.conversationId, 'sample_en_gb_london_cuppa');
  assertEnglishSegments(savedPhrase.text, savedPhrase.segments, 'samplePhrase');
});

test('EN_GB_PACK provides 4 Everyday Moments, 5 Curated Echo Items, 7 Flashcards, 4 Reply Sparks, and 5 Level Check Prompts', () => {
  // 4 Everyday Moments
  const moments = EVERYDAY_MOMENTS['en-GB'];
  assert.equal(moments.length, 4);
  const expectedTitles = [
    'Corner Tea & Scones in Greenwich',
    'Cosy Sunday Pub Chat',
    'Riding the Tube',
    'Rainy Market Stroll at Borough',
  ];
  assert.deepEqual(
    moments.map((m) => m.title),
    expectedTitles,
  );
  for (const moment of moments) {
    assert.equal(moment.language, 'en-GB');
    assert.ok(moment.location.length > 0);
    assert.ok(moment.scenarioPrompt.length > 40);
    assertEnglishSegments(
      moment.openingMessage.text,
      moment.openingMessage.segments,
      `moment.${moment.id}.opening`,
    );
    assert.ok(moment.pocketPhrases.length >= 4);
    for (const p of moment.pocketPhrases) {
      assertEnglishSegments(p.text, p.segments, `moment.${moment.id}.pocket(${p.text})`);
      assert.ok(p.meaning.trim().length > 0);
    }
  }

  // 5 Curated Echo Items hitting water, better, bath, cuppa, hot/coffee
  const echoItems = CURATED_ECHO_ITEMS['en-GB'];
  assert.equal(echoItems.length, 5);
  const combinedEcho = echoItems.map((i) => i.text.toLowerCase()).join(' ');
  for (const target of ['water', 'cuppa', 'bath', 'better', 'park', 'can’t', 'half', 'hot', 'coffee']) {
    assert.ok(combinedEcho.includes(target), `Expected curated echo items to practice "${target}"`);
  }
  for (const item of echoItems) {
    assert.equal(item.language, 'en-GB');
    assertEnglishSegments(item.text, item.segments, `echo.${item.id}`);
    const coach = getOfflineEchoDemoCoach(item);
    assert.equal(coach.heardText, item.text);
    assert.ok(coach.warmFeedback.length > 0);
    assert.ok(coach.soundSpotlights && coach.soundSpotlights.length === 1);
    assert.ok(coach.soundSpotlights[0].mouthFeelCue.length > 15);
  }

  // Fallback offline echo coach for custom phrasebook item
  const customCoach = getOfflineEchoDemoCoach({
    id: 'phrase_custom_en_gb',
    language: 'en-GB',
    text: 'Pop the kettle on, love!',
    segments: fallbackSegmentText('Pop the kettle on, love!', 'en-GB'),
    meaning: 'Put the kettle on for tea!',
    contextHint: 'From your phrasebook',
    source: 'phrasebook',
    phraseId: 'custom_en_gb',
  });
  assert.equal(customCoach.heardText, 'Pop the kettle on, love!');
  assert.equal(customCoach.soundSpotlights?.length, 1);

  // 7 Vocab/Idiom Flashcards (no conjugationCards)
  const flashcards = VOCAB_FLASHCARDS['en-GB'];
  assert.equal(flashcards.length, 7);
  assert.equal(EN_GB_PACK.conjugationCards, undefined);
  const cardFronts = flashcards.map((c) => c.frontText.toLowerCase());
  for (const expected of ['cuppa', 'pop over', 'cheeky', 'a bit nippy', 'takeaway', 'sorted', 'knackered']) {
    assert.ok(cardFronts.includes(expected), `Expected flashcard for "${expected}"`);
  }
  for (const card of flashcards) {
    assert.equal(card.language, 'en-GB');
    assertEnglishSegments(card.frontText, card.frontSegments, `card.${card.id}.front`);
    assertEnglishSegments(card.exampleText, card.exampleSegments, `card.${card.id}.example`);
    assert.ok(card.meaning.trim().length > 0);
    assert.ok(card.exampleMeaning.trim().length > 0);
  }

  // 4 Offline Reply Sparks
  const sparks = OFFLINE_REPLY_SPARKS['en-GB'];
  assert.equal(sparks.length, 4);
  for (const spark of sparks) {
    assertEnglishSegments(spark.text, spark.segments, `spark(${spark.text})`);
    assert.ok(spark.meaning.trim().length > 0);
  }

  // 5 Escalating Level Check Prompts + offline estimator
  const levelPrompts = LEVEL_CHECK_PROMPTS['en-GB'];
  assert.deepEqual(
    levelPrompts.map((p) => p.tier),
    ['first_words', 'seedling', 'growing', 'conversational', 'local'],
  );
  for (const p of levelPrompts) {
    assertEnglishSegments(p.promptText, p.segments, `level.${p.id}`);
    assert.ok(p.meaning.trim().length > 0);
    assert.ok(p.cue.trim().length > 0);
  }
  const offlineGrowing = estimateLevelOffline('en-GB', [
    {
      promptId: levelPrompts[1].id,
      tier: 'seedling',
      promptText: levelPrompts[1].promptText,
      spokenText: 'Hiya Oliver, I fancy a proper cuppa today!',
      durationMs: 3200,
    },
    {
      promptId: levelPrompts[2].id,
      tier: 'growing',
      promptText: levelPrompts[2].promptText,
      spokenText: 'I popped over to the park and grabbed a cheeky takeaway.',
      durationMs: 4400,
    },
  ]);
  assert.equal(offlineGrowing.recommendedLevel, 'growing');
  assert.match(offlineGrowing.summary, /Oliver/);
});

test('EN_GB_PACK clarification hints and Camera Sample Signs have exact phrasing and hit-testable 0..1000 boxes', () => {
  // Clarification hints (fallback + dynamic slotting)
  const fallbackHints = buildClarificationHints('en-GB');
  assert.equal(fallbackHints.length, 3);
  assert.deepEqual(
    fallbackHints.map((h) => h.kind),
    ['meaning', 'repeat', 'slower'],
  );
  assert.equal(fallbackHints[0].text, "Sorry, what does 'that phrase' mean?");
  assert.equal(fallbackHints[1].text, 'Could you say that again, please?');
  assert.equal(fallbackHints[2].text, 'Mind speaking a touch slower?');
  for (const hint of fallbackHints) {
    assertEnglishSegments(hint.text, hint.segments, `clarify.${hint.id}`);
  }

  const greetingMsg: TurnMessage = {
    ...PENPALS['en-GB'].greeting,
    id: 'en_gb_greet_msg',
    createdAt: '2026-12-29T00:00:00Z',
  };
  const extracted = extractClarificationWords(greetingMsg);
  assert.ok(extracted.length >= 2 && extracted.length <= 5);
  const slotted = buildClarificationHints('en-GB', greetingMsg, 'cuppa');
  assert.equal(slotted[0].text, "Sorry, what does 'cuppa' mean?");
  assert.equal(slotted[0].meaning, 'What does “cuppa” mean?');

  // 2 Camera Sample Signs with valid aligned 0..1000 hit-test boxes
  const signs = CAMERA_SAMPLE_SIGNS['en-GB'];
  assert.equal(signs.length, 2);
  assert.match(signs[0].title, /London Tea & Bakery Chalkboard/);
  assert.match(signs[1].title, /Cosy Pub Board/);

  for (const sign of signs) {
    assert.equal(sign.language, 'en-GB');
    assert.equal(sign.result.detectedLanguage, 'en-GB');
    assert.ok(sign.aspectRatio > 0);
    assert.equal(sign.result.blocks.length, 4);
    assert.equal(sign.result.words.length, 8);

    for (const block of sign.result.blocks) {
      assert.ok(block.box.ymin >= 0 && block.box.ymax <= 1000 && block.box.ymax > block.box.ymin);
      assert.ok(block.box.xmin >= 0 && block.box.xmax <= 1000 && block.box.xmax > block.box.xmin);
      assertEnglishSegments(block.originalText, block.segments, `${sign.id}.${block.id}`);

      for (const word of block.words) {
        assert.ok(word.box, `${sign.id}.${word.id} must have a box`);
        assert.equal(word.reading, undefined, `${sign.id}.${word.id} must omit reading`);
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

test('EN_GB_PACK integrates cleanly with Practice deck, Letter Takeaways, dialect grouping, and cloud sync helpers', () => {
  const sample = createSampleConversations();
  const convByDialect = groupConversationsByDialect(sample.conversations);
  const phraseByDialect = groupPhrasesByDialect(sample.phrases);

  assert.equal(convByDialect['en-GB']?.length, 1);
  assert.equal(phraseByDialect['en-GB']?.length, 1);

  const conv = convByDialect['en-GB']![0];
  const takeaways = extractLetterTakeaways(conv.messages);
  assert.ok(takeaways.bridges.length >= 2);
  assert.equal(takeaways.recasts.length, 1);
  assert.ok(takeaways.keyPhrases.length >= 2);

  const sanitized = sanitizeConversationForCloud(conv);
  assert.equal(sanitized.language, 'en-GB');
  assert.equal(sanitized.messages.length, 3);

  const summary = buildDialectProgressSummary('en-GB', {
    level: 'growing',
    conversations: sample.conversations,
    phrases: sample.phrases,
    cardFamiliarity: { card_en_gb_cuppa: 'natural' },
    existingUpdatedAt: '2026-12-29T00:00:00Z',
  });
  assert.equal(summary.language, 'en-GB');
  assert.equal(summary.conversationCount, 1);
  assert.equal(summary.phraseCount, 1);
  assert.deepEqual(summary.cardFamiliarity, { card_en_gb_cuppa: 'natural' });

  const deck = buildPracticeDeck('en-GB', sample.phrases);
  assert.ok(deck.length >= 6);
  assert.equal(deck[0].source, 'phrasebook');
  assert.equal(deck[0].language, 'en-GB');

  // Verify dark-mode accent contrast differs from light mode and all signature UK phrasing appears
  assert.notEqual(
    EN_GB_PACK.profile.accent.toLowerCase(),
    EN_GB_PACK.profile.accentDark.toLowerCase(),
  );
  const allPackText = [
    EN_GB_PACK.personaPrompt,
    EN_GB_PACK.mouthFeelGuidance,
    EN_GB_PACK.fluencyVibeGuidance,
    EN_GB_PACK.expressionNoteGuidance,
    ...EN_GB_PACK.flashcards.map((c) => `${c.frontText} ${c.exampleText}`),
    ...EN_GB_PACK.curatedEchoItems.map((i) => i.text),
    ...EN_GB_PACK.everydayMoments.map((m) => m.openingMessage.text),
  ]
    .join(' ')
    .toLowerCase();
  for (const ukTerm of [
    'cuppa',
    'pop over',
    'lovely',
    'brilliant',
    'bit nippy',
    'cheeky',
    'takeaway',
    'cheers',
    'sorted',
    'knackered',
  ]) {
    assert.ok(allPackText.includes(ukTerm), `Expected EN_GB_PACK to include "${ukTerm}"`);
  }
});
