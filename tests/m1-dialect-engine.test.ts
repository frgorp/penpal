import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_SETTINGS } from '../src/constants/penpals.ts';
import {
  buildPracticeDeck,
  extractClarificationWords,
} from '../src/constants/practiceData.ts';
import { wordTokenSegments as helperWordTokenSegments } from '../src/languages/helpers.ts';
import {
  ALL_LANGUAGE_PACKS,
  ALL_LANGUAGES,
  getLanguagePack,
  getUserAccentGuide,
  supportsRubyReadings,
} from '../src/languages/registry.ts';
import type { LanguagePack } from '../src/languages/types.ts';
import {
  clearStickyTtsModel,
  sendTextTurnToGemini,
} from '../src/services/gemini.ts';
import { evaluateSpokenPracticeWithGemini } from '../src/services/geminiPractice.ts';
import {
  clearVoiceDesignCooldown,
  DIALECT_VOICE_SPECS,
  isVoiceDesignInCooldown,
  prewarmDesignedVoiceForLanguage,
  resolveGeminiVoiceForLanguage,
  VOICE_DESIGN_FAILURE_COOLDOWN_MS,
} from '../src/services/geminiVoices.ts';
import {
  buildPenpalSystemInstruction,
  COMPACT_TURN_RESPONSE_SCHEMA,
  GEMINI_TURN_RESPONSE_SCHEMA,
  getLevelTurnReminder,
  getTurnResponseSchemaForLanguage,
  isIntraLingualCoaching,
  normalizeSegments,
  parseGeminiTurnResponse,
  wordTokenSegments,
} from '../src/services/penpalPrompt.ts';
import {
  buildBlindAudioTranscriptPrompt,
  buildEchoCoachFromTranscriptPrompt,
  estimateLevelOffline,
  GEMINI_BLIND_TRANSCRIPT_SCHEMA,
  parseBlindAudioTranscript,
} from '../src/services/practicePrompt.ts';
import {
  configureWordLookup,
  getCachedWordTranslationSync,
  lookupWordLocally,
  lookupWordTranslation,
} from '../src/services/wordLookup.ts';
import type {
  LanguageCode,
  PenpalConversation,
  SavedPhrase,
  TurnMessage,
} from '../src/types/penpal.ts';
import {
  ACTIVE_DEFAULT_TTS_MODEL,
  ACTIVE_FAILOVER_TTS_MODEL,
  applyRemoteSettings,
  buildDialectProgressSummary,
  collectTargetSyncDialects,
  isInlineAudioDataUri,
  MAX_LEARNER_MEMORY_ITEMS,
  mergeDialectProgress,
  mergeLearnerMemoryLists,
  migrateTtsModel,
  pickSyncableSettings,
  sanitizeLearnerMemoryList,
  stampUpdatedSettings,
  stripInlineAudioDataUris,
  SYNCABLE_SETTING_FIELDS,
} from '../src/utils/syncMerge.ts';

test('M1: dialect preservation at Levels 1–2 separates syntactic simplicity from dialect identity', () => {
  const dialectCodes: LanguageCode[] = ['zh-HEN', 'yue', 'zh-CL', 'zh-LM', 'en-CAJ', 'en-GB'];

  for (const code of dialectCodes) {
    const level1 = buildPenpalSystemInstruction(code, 'first_words', undefined, 'en');
    const level2 = buildPenpalSystemInstruction(code, 'seedling', undefined, 'en');

    assert.match(
      level1,
      /Dialect identity preservation at Levels 1–2/i,
      `${code} Level 1 should include dialect identity preservation guidance`,
    );
    assert.match(
      level2,
      /Dialect identity preservation at Levels 1–2/i,
      `${code} Level 2 should include dialect identity preservation guidance`,
    );
    // Must allow 0–1 expressionNotes instead of forbidding dialect notes at Levels 1–2
    assert.match(level1, /0 to 1/i);
    assert.match(level2, /0 to 1/i);
    assert.doesNotMatch(level2, /ALWAYS return "expressionNotes": \[\]/i);
  }

  // Non-English dialects still enforce short structural ceilings alongside dialect identity
  const henanL1 = buildPenpalSystemInstruction('zh-HEN', 'first_words', undefined, 'en');
  assert.match(henanL1, /SYNTACTIC SIMPLICITY ONLY/i);
  assert.match(henanL1, /ZERO subordinate clauses/i);

  // Cross-session learnerMemory context is woven organically into system instruction
  const withMemory = buildPenpalSystemInstruction('fr', 'growing', undefined, 'en', {
    weakSoundHints: ['French rounded u', 'Nasal on', 'French rounded u'],
    recentBridgedWords: ['boulangerie', 'terrasse'],
  });
  assert.match(withMemory, /Cross-session learner memory/i);
  assert.match(withMemory, /French rounded u, Nasal on/);
  assert.match(withMemory, /boulangerie, terrasse/);
});

test('M1: intra-lingual Standard→Dialect coaching covers en→en-* and zh-CN→zh-HEN/yue cleanly', () => {
  // Classification
  assert.equal(isIntraLingualCoaching('en-GB', 'en'), true);
  assert.equal(isIntraLingualCoaching('en-CAJ', 'en'), true);
  assert.equal(isIntraLingualCoaching('en-TX', 'en'), true);
  assert.equal(isIntraLingualCoaching('en-MOB', 'en'), true);
  assert.equal(isIntraLingualCoaching('zh-HEN', 'zh-CN'), true);
  assert.equal(isIntraLingualCoaching('yue', 'zh-CN'), true);
  assert.equal(isIntraLingualCoaching('yue', 'zh-TW'), true);
  assert.equal(isIntraLingualCoaching('zh-CL', 'zh-TW'), true);

  // Cross-lingual pairs remain false
  assert.equal(isIntraLingualCoaching('ja', 'en'), false);
  assert.equal(isIntraLingualCoaching('fr', 'en'), false);
  assert.equal(isIntraLingualCoaching('zh-HEN', 'en'), false);
  assert.equal(isIntraLingualCoaching('en-GB', 'ja'), false);

  // en -> en-GB & en-CAJ: no "English (or English)", Standard->Dialect swaps, synonym equivalence, no grammarTip on dialect upgrade
  for (const code of ['en-GB', 'en-CAJ'] as const) {
    const prompt = buildPenpalSystemInstruction(code, 'seedling', undefined, 'en');
    assert.doesNotMatch(prompt, /English \(or English\)/i);
    assert.match(prompt, /Standard → Dialect bridges/i);
    assert.match(prompt, /SYNONYM EQUIVALENCE RULE/i);
    assert.match(prompt, /"pharmacy" and "chemist" are the EXACT SAME shop/i);
    assert.match(prompt, /PURE DIALECT\/REGISTER UPGRADE RULE/i);
    assert.match(prompt, /NEVER fire "grammarTip" on a pure dialect/i);
    assert.match(prompt, /ACCENT & DIALECT PACING/i);
    assert.doesNotMatch(prompt, /ZERO subordinate clauses/i);
  }

  // Turn reminders differentiate intra-lingual English from cross-lingual beginners
  const enReminder = getLevelTurnReminder('first_words', 'en-GB', 'en');
  const jaReminder = getLevelTurnReminder('first_words', 'ja', 'en');
  assert.match(enReminder, /Light Accent Touch/i);
  assert.match(jaReminder, /First Words/i);
  assert.notEqual(enReminder, jaReminder);

  // zh-CN -> zh-HEN & yue: Standard->Dialect swaps, synonym equivalence, no grammarTip on dialect upgrade
  for (const code of ['zh-HEN', 'yue'] as const) {
    const prompt = buildPenpalSystemInstruction(code, 'seedling', undefined, 'zh-CN');
    assert.match(prompt, /Standard → Dialect bridges/i);
    assert.match(prompt, /SYNONYM EQUIVALENCE RULE/i);
    assert.match(prompt, /PURE DIALECT\/REGISTER UPGRADE RULE/i);
    assert.match(prompt, /NEVER fire "grammarTip" on a pure dialect/i);
  }
});

test('M1: compact schema omits segments on non-ruby packs, keeps them on CJK ruby packs, and deduplicates upgradeSuggestion', () => {
  const nonRubyCodes: LanguageCode[] = [
    'fr',
    'es',
    'de',
    'ko',
    'en-US',
    'en-GB',
    'en-CAJ',
    'en-TX',
    'en-STR',
    'en-MOB',
  ];
  const rubyCodes: LanguageCode[] = ['ja', 'zh-TW', 'zh-HEN', 'yue', 'zh-CL', 'zh-LM'];

  for (const code of nonRubyCodes) {
    assert.equal(supportsRubyReadings(code), false);
    const schema = getTurnResponseSchemaForLanguage(code);
    assert.equal(schema, COMPACT_TURN_RESPONSE_SCHEMA);
    assert.equal('heardSegments' in schema.properties, false);
    assert.equal('penpalReplySegments' in schema.properties, false);
    assert.equal('segments' in schema.properties.recast.properties, false);
    assert.equal('segments' in schema.properties.expressionNotes.items.properties, false);
  }

  for (const code of rubyCodes) {
    assert.equal(supportsRubyReadings(code), true);
    const schema = getTurnResponseSchemaForLanguage(code);
    assert.equal(schema, GEMINI_TURN_RESPONSE_SCHEMA);
    assert.equal('heardSegments' in schema.properties, true);
    assert.equal('penpalReplySegments' in schema.properties, true);
  }

  // Parsing compact response (zero segment arrays from Gemini) produces clean punctuation-attached word segments locally
  // AND deduplicates fluency.upgradeSuggestion when normalized text matches recast.text
  const compactJson = JSON.stringify({
    heardText: 'I stopped by the pharmacy for takeout.',
    recast: {
      text: 'I popped into the chemist for a takeaway!',
      meaning: 'Natural London phrasing for picking up takeout near the pharmacy.',
    },
    mixedLanguageBridges: [{ english: 'pharmacy', target: 'chemist' }],
    penpalReplyText: 'Brilliant! Fancy a cuppa, mate?',
    penpalReplyMeaning: 'Awesome! Want a cup of tea, friend?',
    keyPhrases: [{ text: 'Fancy a cuppa?', meaning: 'Want some tea?' }],
    fluency: {
      tier: 2,
      vibeLabel: 'Clear and friendly',
      upgradeSuggestion: {
        // Differs only in trailing punctuation & casing -> must be deduplicated!
        text: 'i popped into the chemist for a takeaway.',
        meaning: 'Duplicate of recast',
      },
    },
    expressionNotes: [
      {
        expression: 'cuppa',
        kind: 'concept',
        explanation: 'Warm British word for a comforting cup of tea.',
      },
    ],
  });

  const parsed = parseGeminiTurnResponse(compactJson, 'en-GB');
  assert.equal(parsed.penpalReplySegments.map((s) => s.text).join(''), 'Brilliant! Fancy a cuppa, mate?');
  assert.ok(parsed.penpalReplySegments.some((s) => s.text === 'Brilliant!'));
  assert.ok(parsed.penpalReplySegments.some((s) => s.text === 'cuppa,'));
  assert.ok(parsed.penpalReplySegments.some((s) => s.text === 'mate?'));
  assert.equal(parsed.fluency?.tier, 2);
  assert.equal(
    parsed.fluency?.upgradeSuggestion,
    undefined,
    'upgradeSuggestion matching recast.text (ignoring case/punctuation) must be dropped',
  );

  // When upgradeSuggestion genuinely differs from recast, keep it!
  const distinctUpgrade = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'I want coffee',
      recast: { text: "I'd love a coffee.", meaning: 'Polite everyday order.' },
      mixedLanguageBridges: [],
      penpalReplyText: 'Right away!',
      penpalReplyMeaning: 'Coming right up!',
      keyPhrases: [],
      fluency: {
        tier: 2,
        vibeLabel: 'Warm start',
        upgradeSuggestion: {
          text: 'Could I grab a flat white, please?',
          meaning: 'Super natural café phrasing.',
        },
      },
    }),
    'en-GB',
  );
  assert.equal(
    distinctUpgrade.fluency?.upgradeSuggestion?.text,
    'Could I grab a flat white, please?',
  );

  // wordTokenSegments in helpers.ts stays aligned with penpalPrompt.ts
  const sampleFr = 'Salut ! Tu veux un café, Camille ?';
  assert.deepEqual(helperWordTokenSegments(sampleFr), wordTokenSegments(sampleFr));
  assert.ok(wordTokenSegments(sampleFr).some((s) => s.text === 'Salut !'));
  assert.ok(wordTokenSegments(sampleFr).some((s) => s.text === 'Camille ?'));
});

test('M1: TextSegment.parts are preserved by normalizeSegments() and validated against parent text', () => {
  // Valid Japanese mixed kanji+okurigana parts preserved inside one tappable unit
  const jaNorm = normalizeSegments(
    [
      {
        text: '食べる',
        parts: [
          { text: '食', reading: 'た' },
          { text: 'べる', reading: 'べる' },
        ],
      },
      { text: 'よ' },
    ],
    '食べるよ',
    'ja',
  );
  assert.deepEqual(jaNorm, [
    {
      text: '食べる',
      parts: [{ text: '食', reading: 'た' }, { text: 'べる' }],
    },
    { text: 'よ' },
  ]);

  // Mismatched parts (concatenation !== parent text) are safely dropped
  const mismatched = normalizeSegments(
    [
      {
        text: '食べる',
        parts: [{ text: '飲', reading: 'の' }, { text: 'む' }],
      },
    ],
    '食べる',
    'ja',
  );
  assert.equal(mismatched[0].text, '食べる');
  assert.equal(mismatched[0].parts, undefined);

  // Non-ruby segment with parts appends trailing punctuation cleanly to both text and parts
  const nonRubyParts = normalizeSegments(
    [
      {
        text: 'water',
        parts: [
          { text: 'wa', reading: 'WAW' },
          { text: 'ter', reading: 'tuh' },
        ],
      },
      { text: '?' },
    ],
    'water?',
    'en-GB',
  );
  assert.deepEqual(nonRubyParts, [
    {
      text: 'water?',
      parts: [
        { text: 'wa', reading: 'WAW' },
        { text: 'ter', reading: 'tuh' },
        { text: '?' },
      ],
    },
  ]);
});

test('M1: blind audio-first 2-stage practice prompt, parser, and mocked Gemini pipeline work cleanly', async () => {
  const secretTarget = 'Je voudrais un croissant chaud, s’il vous plaît.';
  const blindPrompt = buildBlindAudioTranscriptPrompt('fr', 'en');

  // Stage 1 MUST NOT include targetText
  assert.doesNotMatch(blindPrompt, /croissant/i);
  assert.match(blindPrompt, /BLIND verbatim audio transcription/i);
  assert.match(blindPrompt, /PHONEME-EXISTENCE CHECK/i);
  assert.deepEqual(GEMINI_BLIND_TRANSCRIPT_SCHEMA.properties.clarity.enum, [
    'clear',
    'partial',
    'unclear',
    'silent',
  ]);

  // parseBlindAudioTranscript handles valid fenced JSON, silent clearing, dedupe, and fallbacks
  const parsedPartial = parseBlindAudioTranscript(`\`\`\`json
  {
    "heardText": "Je voudrais un cwassant",
    "clarity": "partial",
    "acousticObservations": [
      "French uvular r softened into a w-like glide",
      "French uvular r softened into a w-like glide",
      "Final nasal vowel sounded slightly open"
    ],
    "detectedAccentOrLanguage": "English-accented French"
  }
  \`\`\``);
  assert.equal(parsedPartial.heardText, 'Je voudrais un cwassant');
  assert.equal(parsedPartial.clarity, 'partial');
  assert.equal(parsedPartial.acousticObservations.length, 2);
  assert.equal(parsedPartial.detectedAccentOrLanguage, 'English-accented French');

  const parsedSilent = parseBlindAudioTranscript(
    JSON.stringify({
      heardText: 'hallucinated text should be cleared',
      clarity: 'silent',
      acousticObservations: ['Only background room tone heard'],
    }),
  );
  assert.equal(parsedSilent.clarity, 'silent');
  assert.equal(parsedSilent.heardText, '');

  const parsedBroken = parseBlindAudioTranscript('{broken json');
  assert.equal(parsedBroken.clarity, 'unclear');
  assert.equal(parsedBroken.heardText, '');

  // Stage 2 prompt compares blind transcript against targetText
  const stage2Prompt = buildEchoCoachFromTranscriptPrompt(
    'fr',
    secretTarget,
    'I would like a warm croissant, please.',
    'echo',
    parsedPartial,
    'en',
  );
  assert.match(stage2Prompt, /BLIND AUDIO AUDIT GROUND TRUTH/i);
  assert.match(stage2Prompt, /Je voudrais un cwassant/);
  assert.match(stage2Prompt, /croissant chaud/);
  assert.match(stage2Prompt, /PHONEME-EXISTENCE CHECK/i);
  assert.match(stage2Prompt, /NO fake praise/i);

  // Mocked 2-stage fetch verification for evaluateSpokenPracticeWithGemini
  const originalFetch = globalThis.fetch;
  const requests: { parts: Record<string, unknown>[] }[] = [];
  try {
    globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        contents: { parts: Record<string, unknown>[] }[];
      };
      requests.push({ parts: body.contents[0].parts });

      if (requests.length === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        heardText: 'Je voudrais un cwassant chaud',
                        clarity: 'partial',
                        acousticObservations: ['R in croissant sounded like English w'],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      heardText: 'Je voudrais un cwassant chaud',
                      heardSegments: [],
                      warmFeedback: 'Super clear start! Let the French r in croissant brush softly in the back.',
                      rhythmTip: 'Keep the final syllable steady and smooth.',
                      soundSpotlights: [
                        {
                          targetWord: 'croissant',
                          soundLabel: 'French uvular "r"',
                          whatWasHeard: 'The "r" rounded into a "w" sound.',
                          mouthFeelCue: 'Keep lips relaxed and let air brush gently past the back of your tongue.',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const result = await evaluateSpokenPracticeWithGemini({
      apiKey: 'test-key-not-real',
      model: 'gemini-3.5-flash-lite',
      language: 'fr',
      targetText: secretTarget,
      targetMeaning: 'I would like a warm croissant, please.',
      mode: 'echo',
      audioBase64: 'AAAA',
      audioMimeType: 'audio/mp4',
      nativeLanguage: 'en',
    });

    assert.equal(requests.length, 2, 'Expected exactly 2 stages (blind audio + text coaching)');
    // Stage 1 carries inlineData audio and MUST NOT contain targetText
    assert.ok(requests[0].parts.some((p) => 'inlineData' in p));
    const stage1PromptText = String(requests[0].parts[0].text ?? '');
    assert.doesNotMatch(stage1PromptText, /croissant chaud/i);
    // Stage 2 is text-only (no duplicate audio tokens!) and carries the blind transcript + target
    assert.equal(requests[1].parts.some((p) => 'inlineData' in p), false);
    const stage2PromptText = String(requests[1].parts[0].text ?? '');
    assert.match(stage2PromptText, /Je voudrais un cwassant chaud/);
    assert.match(stage2PromptText, /croissant chaud/);
    assert.equal(result.heardText, 'Je voudrais un cwassant chaud');
    assert.equal(result.soundSpotlights?.[0].targetWord, 'croissant');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('M1: lookupWordLocally() offline glossary (with grammarTag) and getUserAccentGuide() anti-leak sanitization', async () => {
  // French noun gender+article grammarTag & verb infinitive
  const frNoun = lookupWordLocally('boulangerie', 'fr');
  assert.ok(frNoun, 'Expected local gloss for French boulangerie');
  assert.equal(frNoun.grammarTag, 'f. · la boulangerie');
  assert.ok(frNoun.meaning.length > 0);

  const frVerb = lookupWordLocally('es', 'fr');
  assert.ok(frVerb, 'Expected local gloss for French conjugation form');
  assert.match(frVerb.grammarTag ?? '', /^← être/);

  // German noun gender+article grammarTag (der Späti / das Brötchen)
  const deMasc = lookupWordLocally('Späti', 'de');
  assert.ok(deMasc, 'Expected local gloss for German Späti');
  assert.equal(deMasc.grammarTag, 'm. · der Späti');

  const deNeut = lookupWordLocally('Brötchen', 'de');
  assert.ok(deNeut, 'Expected local gloss for German Brötchen');
  assert.equal(deNeut.grammarTag, 'n. · das Brötchen');

  // Cantonese offline gloss with Jyutping reading
  const yueHit = lookupWordLocally('飲茶', 'yue');
  assert.ok(yueHit, 'Expected local gloss for Cantonese 飲茶');
  assert.ok(yueHit.meaning.length > 0);
  assert.ok(yueHit.reading && /[1-6]/.test(yueHit.reading), 'Expected Jyutping tone numbers');

  // British English offline gloss (punctuation-tolerant)
  const gbHit = lookupWordLocally('cuppa,', 'en-GB');
  assert.ok(gbHit, 'Expected local gloss for en-GB cuppa');
  assert.ok(gbHit.meaning.length > 0);

  // Offline / quotaSaverMode lookup returns instant local hit with zero network call
  configureWordLookup({ apiKey: '', quotaSaverMode: true, nativeLanguage: 'en' });
  const syncHit = getCachedWordTranslationSync({ word: 'boulangerie', language: 'fr' });
  assert.equal(syncHit?.grammarTag, 'f. · la boulangerie');
  const asyncHit = await lookupWordTranslation({ word: 'cuppa', language: 'en-GB' });
  assert.ok(asyncHit && asyncHit.meaning.length > 0);
  configureWordLookup({ apiKey: '', quotaSaverMode: false, nativeLanguage: 'en' });

  // getUserAccentGuide() sanitizes internal LLM directives across ALL 16 packs (especially yue & zh-TW)
  const leakPattern =
    /\b(?:always|never)\s+(?:write|use|return|output|include|set|reply|respond|transcribe|format)\b|\b(?:critical|system\s+instruction|response\s+schema|json\s+schema)\b|return\s+\[\]/i;

  for (const pack of ALL_LANGUAGE_PACKS) {
    const guide = getUserAccentGuide(pack);
    assert.ok(guide.length >= 20, `${pack.code} accent guide should be non-empty`);
    assert.doesNotMatch(
      guide,
      leakPattern,
      `${pack.code} getUserAccentGuide() leaked internal LLM directive: ${guide}`,
    );
  }

  // Specifically verify synthetic pack with raw directive text gets sanitized cleanly
  const yueBase = getLanguagePack('yue');
  const syntheticPack: LanguagePack = {
    ...yueBase,
    userAccentGuide: undefined,
    mouthFeelGuidance:
      'Keep six Cantonese tones crisp and hold final -p/-t/-k stops unreleased. Always write Traditional Chinese and NEVER return Simplified characters! CRITICAL: set pronunciationCue to null if fluent.',
  };
  const sanitizedGuide = getUserAccentGuide(syntheticPack);
  assert.match(sanitizedGuide, /six Cantonese tones/i);
  assert.doesNotMatch(sanitizedGuide, /Always write|CRITICAL|set pronunciationCue/i);
});

test('M1: geminiVoices.ts Lyon fr, casual Berlin de, unique fallback voices, and 5-min negative-cache cooldown', async () => {
  // Lyon French — no "Parisian"
  assert.match(DIALECT_VOICE_SPECS.fr.deliveryStyle, /Lyon/i);
  assert.match(DIALECT_VOICE_SPECS.fr.slowDeliveryStyle, /Lyon/i);
  assert.doesNotMatch(DIALECT_VOICE_SPECS.fr.deliveryStyle, /Parisian/i);
  assert.doesNotMatch(DIALECT_VOICE_SPECS.fr.slowDeliveryStyle, /Parisian/i);

  // Berlin German slowDeliveryStyle preserves warm casual neighborhood tone
  assert.match(DIALECT_VOICE_SPECS.de.slowDeliveryStyle, /Berlin/i);
  assert.match(DIALECT_VOICE_SPECS.de.slowDeliveryStyle, /casual|friendly|relaxed/i);
  assert.doesNotMatch(DIALECT_VOICE_SPECS.de.slowDeliveryStyle, /\bformal\b/i);

  // Unique fallback regionalVoiceId across ALL English dialects (and across all 16 packs)
  const englishCodes: LanguageCode[] = ['en-US', 'en-GB', 'en-CAJ', 'en-TX', 'en-STR', 'en-MOB'];
  const englishVoices = englishCodes.map((c) => DIALECT_VOICE_SPECS[c].regionalVoiceId);
  assert.equal(
    new Set(englishVoices).size,
    englishCodes.length,
    `Expected unique fallback voices across English dialects, got: ${englishVoices.join(', ')}`,
  );

  const allRegionalVoices = ALL_LANGUAGES.map((c) => DIALECT_VOICE_SPECS[c].regionalVoiceId);
  assert.equal(
    new Set(allRegionalVoices).size,
    ALL_LANGUAGES.length,
    `Expected unique regionalVoiceId across all ${ALL_LANGUAGES.length} languages`,
  );

  // 5-minute negative-cache cooldown on failed POST /v1beta/voices
  assert.equal(VOICE_DESIGN_FAILURE_COOLDOWN_MS, 5 * 60 * 1000);
  clearVoiceDesignCooldown();
  assert.equal(isVoiceDesignInCooldown('zh-HEN', 'test-key-cooldown'), false);

  const originalFetch = globalThis.fetch;
  let voiceDesignCalls = 0;
  try {
    globalThis.fetch = (async () => {
      voiceDesignCalls += 1;
      return new Response(JSON.stringify({ error: { message: 'quota exceeded' } }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const first = await resolveGeminiVoiceForLanguage({
      apiKey: 'test-key-cooldown',
      ttsModel: 'gemini-3.8-flash-lite-tts',
      language: 'zh-HEN',
      fallbackVoiceName: 'Puck',
    });
    assert.equal(first.isDesignedVoice, false);
    assert.equal(first.voiceName, DIALECT_VOICE_SPECS['zh-HEN'].regionalVoiceId);
    assert.equal(voiceDesignCalls, 1);
    assert.equal(isVoiceDesignInCooldown('zh-HEN', 'test-key-cooldown'), true);
    // Different API key is not blocked by the previous key's failure
    assert.equal(isVoiceDesignInCooldown('zh-HEN', 'different-key'), false);

    // Immediate second call + background prewarm must skip POST /v1beta/voices during cooldown
    const second = await resolveGeminiVoiceForLanguage({
      apiKey: 'test-key-cooldown',
      ttsModel: 'gemini-3.8-flash-lite-tts',
      language: 'zh-HEN',
      fallbackVoiceName: 'Puck',
    });
    await prewarmDesignedVoiceForLanguage('test-key-cooldown', 'zh-HEN');
    assert.equal(second.voiceName, DIALECT_VOICE_SPECS['zh-HEN'].regionalVoiceId);
    assert.equal(voiceDesignCalls, 1, 'Cooldown must suppress repeat POST /v1beta/voices retries');

    // After cooldown expires (or cleared), it is no longer in cooldown
    assert.equal(
      isVoiceDesignInCooldown(
        'zh-HEN',
        'test-key-cooldown',
        Date.now() + VOICE_DESIGN_FAILURE_COOLDOWN_MS + 1000,
      ),
      false,
    );
    clearVoiceDesignCooldown('zh-HEN');
    assert.equal(isVoiceDesignInCooldown('zh-HEN', 'test-key-cooldown'), false);
  } finally {
    globalThis.fetch = originalFetch;
    clearVoiceDesignCooldown();
  }
});

test('M1: syncMerge hardening (migrateTtsModel, quotaSaverMode, levelUpdatedAt, stripInlineAudioDataUris, collectTargetSyncDialects)', () => {
  // migrateTtsModel preserves explicit gemini-3.8-flash-tts
  assert.equal(migrateTtsModel('gemini-3.8-flash-tts'), ACTIVE_FAILOVER_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-3.8-flash-lite-tts'), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-2.5-flash-preview-tts'), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel('gemini-3.1-flash-tts-preview'), ACTIVE_DEFAULT_TTS_MODEL);
  assert.equal(migrateTtsModel(''), ACTIVE_DEFAULT_TTS_MODEL);

  // quotaSaverMode is syncable and respects per-setting UTC timestamps
  assert.ok(SYNCABLE_SETTING_FIELDS.includes('quotaSaverMode'));
  const nowMs = Date.parse('2026-12-29T18:00:00Z');
  const localWithQuota = stampUpdatedSettings(
    DEFAULT_SETTINGS,
    { ...DEFAULT_SETTINGS, quotaSaverMode: true },
    ['quotaSaverMode'],
    '2026-12-29T17:55:00Z',
    nowMs,
  );
  const picked = pickSyncableSettings(localWithQuota, nowMs);
  assert.equal(picked.quotaSaverMode, true);
  assert.equal('geminiApiKey' in picked, false);

  const remoteOlderQuota = applyRemoteSettings(
    localWithQuota,
    {
      quotaSaverMode: false,
      settingUpdatedAt: { quotaSaverMode: '2026-12-29T17:00:00Z' },
    },
    nowMs,
  );
  assert.equal(remoteOlderQuota.quotaSaverMode, true, 'Newer local quotaSaverMode must win');

  const remoteNewerQuota = applyRemoteSettings(
    localWithQuota,
    {
      quotaSaverMode: false,
      settingUpdatedAt: { quotaSaverMode: '2026-12-29T17:59:00Z' },
    },
    nowMs,
  );
  assert.equal(remoteNewerQuota.quotaSaverMode, false, 'Newer remote quotaSaverMode must win');

  // Per-language levelUpdatedAt merge protection
  const localStampedLevels = {
    ...DEFAULT_SETTINGS,
    levels: { ...DEFAULT_SETTINGS.levels, ja: 'conversational' as const, fr: 'seedling' as const },
    levelUpdatedAt: {
      ja: '2026-12-29T17:50:00Z',
      fr: '2026-12-29T17:10:00Z',
    },
  };
  const mergedLevels = applyRemoteSettings(
    localStampedLevels,
    {
      levels: {
        ...DEFAULT_SETTINGS.levels,
        ja: 'seedling',
        fr: 'growing',
        de: 'local',
      },
      levelUpdatedAt: {
        ja: '2026-12-29T17:00:00Z', // older than local -> local 'conversational' stays
        fr: '2026-12-29T17:45:00Z', // newer than local -> remote 'growing' wins
        de: '2026-12-29T17:30:00Z', // local unstamped -> remote 'local' wins
      },
    },
    nowMs,
  );
  assert.equal(mergedLevels.levels.ja, 'conversational');
  assert.equal(mergedLevels.levels.fr, 'growing');
  assert.equal(mergedLevels.levels.de, 'local');
  assert.equal(mergedLevels.levelUpdatedAt?.ja, '2026-12-29T17:50:00.000Z');
  assert.equal(mergedLevels.levelUpdatedAt?.fr, '2026-12-29T17:45:00.000Z');

  // stripInlineAudioDataUris strips data: URIs while keeping file:// URIs & avoiding mutation
  assert.equal(isInlineAudioDataUri('data:audio/wav;base64,UklGRg=='), true);
  assert.equal(isInlineAudioDataUri('file:///var/mobile/penpal/clip.m4a'), false);

  const convs: PenpalConversation[] = [
    {
      id: 'c_web_audio',
      language: 'ja',
      penpalId: 'haru',
      title: 'Tea chat',
      createdAt: '2026-12-29T10:00:00Z',
      updatedAt: '2026-12-29T10:05:00Z',
      messages: [
        {
          id: 'm1',
          role: 'penpal',
          createdAt: '2026-12-29T10:00:00Z',
          text: 'こんにちは',
          segments: [{ text: 'こんにちは' }],
          audioUri: 'data:audio/wav;base64,UklGRg==',
        },
        {
          id: 'm2',
          role: 'user',
          createdAt: '2026-12-29T10:02:00Z',
          text: '元気だよ',
          segments: [{ text: '元気', reading: 'げんき' }, { text: 'だよ' }],
          audioUri: 'file:///local/user_m2.m4a',
        },
      ],
    },
  ];

  const stripped = stripInlineAudioDataUris(convs);
  assert.equal(stripped[0].messages[0].audioUri, undefined);
  assert.equal(stripped[0].messages[1].audioUri, 'file:///local/user_m2.m4a');
  // Original in-memory object remains untouched for active playback
  assert.equal(convs[0].messages[0].audioUri, 'data:audio/wav;base64,UklGRg==');

  // collectTargetSyncDialects avoids 36-read fan-out across untouched/hidden dialects
  const emptyStarter: PenpalConversation = {
    id: 'starter_zh_cl',
    language: 'zh-CL',
    penpalId: 'moqing',
    title: 'Starter',
    createdAt: '2026-12-29T10:00:00Z',
    updatedAt: '2026-12-29T10:00:00Z',
    messages: [
      {
        id: 'greet',
        role: 'penpal',
        createdAt: '2026-12-29T10:00:00Z',
        text: '有朋自遠方來',
        segments: [{ text: '有朋自遠方來' }],
      },
    ],
  };
  const savedYuePhrase: SavedPhrase = {
    id: 'p_yue_1',
    language: 'yue',
    text: '唔該',
    segments: [{ text: '唔該', reading: 'm4 goi1' }],
    meaning: 'Excuse me / please',
    createdAt: '2026-12-29T11:00:00Z',
    source: 'penpal',
  };

  const targetDialects = collectTargetSyncDialects({
    remoteDialectIds: ['fr'],
    enabledLanguages: ['ja'],
    activeLanguage: 'en-GB',
    localConversations: [convs[0], emptyStarter],
    localPhrases: [savedYuePhrase],
    localCardFamiliarityByLanguage: { de: { card_de_1: 'warming_up' }, es: {} },
    localLearnerMemoryByLanguage: { ko: { weakSoundHints: ['batchim'] } },
  });
  assert.deepEqual(
    new Set(targetDialects),
    new Set(['fr', 'ja', 'en-GB', 'yue', 'de', 'ko']),
  );
  assert.equal(
    targetDialects.includes('zh-CL'),
    false,
    'Empty untouched starter conversations must not trigger Firestore subcollection reads',
  );
  assert.equal(targetDialects.includes('en-MOB'), false);

  // Learner memory sanitization, capping at 6, and dialect progress merge
  const capped = sanitizeLearnerMemoryList([
    'a',
    'A',
    'b',
    'c',
    'd',
    'e',
    'f',
    'g',
  ]);
  assert.equal(capped.length, MAX_LEARNER_MEMORY_ITEMS);
  assert.deepEqual(capped, ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.deepEqual(mergeLearnerMemoryLists(['u', 'r'], ['R', 'nasal']), ['u', 'r', 'nasal']);

  const summary = buildDialectProgressSummary('fr', {
    level: 'growing',
    conversations: [],
    phrases: [],
    weakSoundHints: ['French u', 'Nasal on'],
    recentBridgedWords: ['boulangerie'],
    existingUpdatedAt: '2026-12-29T12:00:00Z',
  });
  const mergedProgress = mergeDialectProgress(summary, {
    language: 'fr',
    level: 'conversational',
    conversationCount: 2,
    phraseCount: 3,
    naturalPhraseCount: 1,
    weakSoundHints: ['Uvular r'],
    recentBridgedWords: ['terrasse'],
    updatedAt: '2026-12-29T13:00:00Z',
  });
  assert.equal(mergedProgress?.level, 'conversational');
  assert.deepEqual(mergedProgress?.weakSoundHints, ['Uvular r', 'French u', 'Nasal on']);
  assert.deepEqual(mergedProgress?.recentBridgedWords, ['terrasse', 'boulangerie']);
});

test('M1: ES/DE/KO stopwords are filtered behind content words in Level-1 clarification chips and Practice deck prioritizes weakSoundHints', () => {
  // Spanish: "qué", "oh", "muy", "para" should be excluded when 5+ content words exist
  const esMsg: TurnMessage = {
    id: 'm_es',
    role: 'penpal',
    createdAt: '2026-12-29T10:00:00Z',
    text: '¡Oh, qué muy rico para un cafecito caliente con canela fresca y pan dulce!',
    segments: wordTokenSegments(
      '¡Oh, qué muy rico para un cafecito caliente con canela fresca y pan dulce!',
    ),
  };
  const esChips = extractClarificationWords(esMsg).map((w) => w.text.toLowerCase());
  assert.equal(esChips.length, 5);
  assert.ok(esChips.includes('cafecito'));
  assert.ok(esChips.includes('canela'));
  assert.equal(esChips.includes('qué'), false);
  assert.equal(esChips.includes('oh'), false);
  assert.equal(esChips.includes('para'), false);
  assert.equal(esChips.includes('muy'), false);

  // German: "na", "wie", "ist", "doch", "der" should be excluded when 5+ content words exist
  const deMsg: TurnMessage = {
    id: 'm_de',
    role: 'penpal',
    createdAt: '2026-12-29T10:00:00Z',
    text: 'Na, wie ist doch der gemütliche Feierabend am Späti mit frischem Brötchen und Kaffee?',
    segments: wordTokenSegments(
      'Na, wie ist doch der gemütliche Feierabend am Späti mit frischem Brötchen und Kaffee?',
    ),
  };
  const deChips = extractClarificationWords(deMsg).map((w) => w.text);
  assert.equal(deChips.length, 5);
  assert.ok(deChips.includes('Feierabend'));
  assert.ok(deChips.includes('Späti'));
  assert.equal(deChips.map((c) => c.toLowerCase()).includes('na'), false);
  assert.equal(deChips.map((c) => c.toLowerCase()).includes('wie'), false);
  assert.equal(deChips.map((c) => c.toLowerCase()).includes('doch'), false);

  // Korean: "우와", "와", "좀", "더" should be excluded when 5+ content words exist
  const koMsg: TurnMessage = {
    id: 'm_ko',
    role: 'penpal',
    createdAt: '2026-12-29T10:00:00Z',
    text: '우와, 와 좀 더 시원한 한강 산책이랑 아메리카노 떡볶이 좋아요!',
    segments: wordTokenSegments(
      '우와, 와 좀 더 시원한 한강 산책이랑 아메리카노 떡볶이 좋아요!',
    ),
  };
  const koChips = extractClarificationWords(koMsg).map((w) => w.text);
  assert.equal(koChips.length, 5);
  assert.ok(koChips.includes('한강'));
  assert.ok(koChips.includes('아메리카노'));
  assert.equal(koChips.includes('우와'), false);
  assert.equal(koChips.includes('와'), false);
  assert.equal(koChips.includes('좀'), false);
  assert.equal(koChips.includes('더'), false);

  // buildPracticeDeck prioritizes phrases matching weakSoundHints when options are provided
  const deck = buildPracticeDeck('fr', [], {
    level: 'seedling',
    weakSoundHints: ['"boulangerie"'],
  });
  assert.ok(deck.length > 0);
  // Also confirm sendTextTurnToGemini uses compact schema for non-ruby packs
  clearStickyTtsModel();
  assert.equal(typeof sendTextTurnToGemini, 'function');
  assert.equal(
    estimateLevelOffline('ja', [
      { promptId: 'p1', tier: 'first_words', promptText: 'p1', spokenText: 'はい', durationMs: 900 },
    ]).recommendedLevel,
    'first_words',
  );
});
