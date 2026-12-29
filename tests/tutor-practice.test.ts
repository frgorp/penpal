import assert from 'node:assert/strict';
import test from 'node:test';

import {
  formatTemplate,
  UI_TRANSLATIONS,
  type UiLocale,
} from '../src/i18n/translations.ts';
import {
  buildConversationHistoryContext,
  buildPenpalSystemInstruction,
  COMPACT_TURN_RESPONSE_SCHEMA,
  GEMINI_TURN_RESPONSE_SCHEMA,
  getTurnResponseSchemaForLanguage,
  parseGeminiTurnResponse,
  wordTokenSegments,
} from '../src/services/penpalPrompt.ts';
import type { TurnMessage } from '../src/types/penpal.ts';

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

test('buildPenpalSystemInstruction includes Guided Phrase Tutoring rule across dialects (zh-TW, en-GB, ja)', () => {
  for (const language of ['zh-TW', 'en-GB', 'ja'] as const) {
    const prompt = buildPenpalSystemInstruction(language, 'growing', undefined, 'en');
    assert.ok(
      prompt.includes('Guided Phrase Tutoring ("practiceTarget")'),
      `${language} system prompt must include Guided Phrase Tutoring section`,
    );
    assert.ok(
      prompt.includes('NEVER the full "penpalReplyText" wrapper sentence'),
      `${language} system prompt must forbid putting full wrapper sentence into practiceTarget`,
    );
    assert.ok(
      prompt.includes('set "practiceTarget" to null'),
      `${language} system prompt must keep practiceTarget null on normal conversational turns`,
    );
  }
});

test('getTurnResponseSchemaForLanguage includes segments on ruby packs (ja) and omits segments on compact packs (en-GB)', () => {
  const jaSchema = getTurnResponseSchemaForLanguage('ja');
  assert.equal(jaSchema, GEMINI_TURN_RESPONSE_SCHEMA);
  assert.ok(jaSchema.properties.practiceTarget, 'ja schema must define practiceTarget');
  assert.equal(jaSchema.properties.practiceTarget.nullable, true);
  assert.ok(
    'segments' in jaSchema.properties.practiceTarget.properties,
    'ja (ruby) practiceTarget schema must include segments',
  );
  assert.ok(
    jaSchema.properties.practiceTarget.required.includes('segments'),
    'ja (ruby) practiceTarget schema must require segments',
  );

  const enGbSchema = getTurnResponseSchemaForLanguage('en-GB');
  assert.equal(enGbSchema, COMPACT_TURN_RESPONSE_SCHEMA);
  assert.ok(enGbSchema.properties.practiceTarget, 'en-GB compact schema must define practiceTarget');
  assert.equal(enGbSchema.properties.practiceTarget.nullable, true);
  assert.equal(
    'segments' in enGbSchema.properties.practiceTarget.properties,
    false,
    'en-GB compact practiceTarget schema must omit segments to preserve ~60% token savings',
  );
  assert.deepEqual(enGbSchema.properties.practiceTarget.required, ['text', 'meaning']);

  // Verify parseGeminiTurnResponse computes clean local wordTokenSegments() when compact schema omits segments
  const rawCompactReply = JSON.stringify({
    heardText: 'How do you say I am about to leave in London?',
    mixedLanguageBridges: [],
    penpalReplyText: "Ah! Here we'd say \"I'm off in a tick!\" — fancy trying it?",
    penpalReplyMeaning: 'Here we say "I\'m off in a tick!" — want to try saying it?',
    keyPhrases: [{ text: "I'm off in a tick!", meaning: 'I am leaving in just a moment.' }],
    practiceTarget: {
      text: "I'm off in a tick!",
      meaning: 'I am about to leave in a moment.',
      tip: 'Keep "tick" crisp and light.',
    },
  });

  const parsed = parseGeminiTurnResponse(rawCompactReply, 'en-GB');
  assert.ok(parsed.practiceTarget, 'compact en-GB practiceTarget should parse cleanly');
  assert.equal(parsed.practiceTarget.text, "I'm off in a tick!");
  assert.equal(parsed.practiceTarget.meaning, 'I am about to leave in a moment.');
  assert.equal(parsed.practiceTarget.tip, 'Keep "tick" crisp and light.');
  assert.deepEqual(parsed.practiceTarget.segments, wordTokenSegments("I'm off in a tick!"));
  assert.ok(
    parsed.practiceTarget.segments.some((s) => s.text === 'tick!'),
    'trailing punctuation should stay attached to the preceding word',
  );
});

test('parseGeminiTurnResponse wrapper-sentence safety guard keeps short focused phrases and drops wrapper duplicates', () => {
  // 1. Accepts short focused Taipei phrase with ruby segments
  const validZhTw = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'How do I say less sugar and less ice in Taipei?',
      heardSegments: [{ text: 'How do I say less sugar and less ice in Taipei?' }],
      mixedLanguageBridges: [],
      penpalReplyText: '在台北點手搖飲可以說「半糖微冰」喔！試著說說看「半糖微冰」？',
      penpalReplySegments: [
        { text: '在台北點手搖飲可以說「' },
        { text: '半糖微冰', reading: 'bàn táng wēi bīng' },
        { text: '」喔！' },
      ],
      penpalReplyMeaning:
        'When ordering boba in Taipei you can say "half sugar, light ice"! Want to try saying it?',
      keyPhrases: [
        {
          text: '半糖微冰',
          segments: [{ text: '半糖微冰', reading: 'bàn táng wēi bīng' }],
          meaning: 'Half sugar, light ice',
        },
      ],
      practiceTarget: {
        text: '半糖微冰',
        segments: [
          { text: '半糖', reading: 'bàn táng' },
          { text: '微冰', reading: 'wēi bīng' },
        ],
        meaning: 'Half sugar, light ice',
        tip: 'Keep 微 (wēi) smooth and rising into crisp 冰 (bīng).',
      },
    }),
    'zh-TW',
  );
  assert.ok(validZhTw.practiceTarget, 'Should accept focused short phrase "半糖微冰"');
  assert.equal(validZhTw.practiceTarget.text, '半糖微冰');
  assert.deepEqual(validZhTw.practiceTarget.segments, [
    { text: '半糖', reading: 'bàn táng' },
    { text: '微冰', reading: 'wēi bīng' },
  ]);

  // 2. Accepts short focused English dialect phrase
  const validEnTx = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'How do you say I am about to leave in Texas?',
      mixedLanguageBridges: [],
      penpalReplyText: "Easy! Down here we'd say \"I'm fixin' to head out\" — give it a whirl!",
      penpalReplyMeaning: "Down here we say \"I'm fixin' to head out\" — give it a try!",
      keyPhrases: [],
      practiceTarget: {
        text: "I'm fixin' to head out",
        meaning: "I'm about to leave",
        tip: 'Relax the -ing into a warm "fixin\'" glide.',
      },
    }),
    'en-TX',
  );
  assert.ok(validEnTx.practiceTarget, 'Should accept short focused phrase "I\'m fixin\' to head out"');
  assert.equal(validEnTx.practiceTarget.text, "I'm fixin' to head out");
  assert.deepEqual(
    validEnTx.practiceTarget.segments,
    wordTokenSegments("I'm fixin' to head out"),
  );

  // 3. Drops practiceTarget when it mistakenly duplicates a long multi-sentence wrapper reply
  const wrapperDuplicate = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'How do I say half sugar light ice?',
      heardSegments: [{ text: 'How do I say half sugar light ice?' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'Ah! This is how you say it: 半糖微冰. Can you repeat after me?',
      penpalReplySegments: [
        { text: 'Ah! This is how you say it: 半糖微冰. Can you repeat after me?' },
      ],
      penpalReplyMeaning: 'This is how you say half sugar, light ice. Repeat after me.',
      keyPhrases: [],
      practiceTarget: {
        text: 'Ah! This is how you say it: 半糖微冰. Can you repeat after me?',
        segments: [
          { text: 'Ah! This is how you say it: 半糖微冰. Can you repeat after me?' },
        ],
        meaning: 'Half sugar, light ice',
      },
    }),
    'zh-TW',
  );
  assert.equal(
    wrapperDuplicate.practiceTarget,
    undefined,
    'Must drop practiceTarget when it duplicates a multi-sentence meta-tutoring wrapper reply',
  );

  // 4. Drops practiceTarget even if slightly paraphrased from reply when it is a long meta-tutoring wrapper
  const metaWrapperInTarget = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'How do I order less ice in Taipei?',
      heardSegments: [{ text: 'How do I order less ice in Taipei?' }],
      mixedLanguageBridges: [],
      penpalReplyText: '在台北可以說微糖微冰喔！你要不要跟著我試著說說看微糖微冰？',
      penpalReplySegments: [{ text: '在台北可以說微糖微冰喔！你要不要跟著我試著說說看微糖微冰？' }],
      penpalReplyMeaning: 'In Taipei you can say light sugar, light ice! Want to try saying it?',
      keyPhrases: [],
      practiceTarget: {
        text: '你可以這麼說：微糖微冰，跟著我試著說說看！',
        segments: [{ text: '你可以這麼說：微糖微冰，跟著我試著說說看！' }],
        meaning: 'Light sugar, light ice',
      },
    }),
    'zh-TW',
  );
  assert.equal(
    metaWrapperInTarget.practiceTarget,
    undefined,
    'Must drop long CJK meta-tutoring wrapper sentences in practiceTarget',
  );

  // 5. Keeps practiceTarget undefined on normal turns when null
  const normalTurn = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '今天天氣很好',
      heardSegments: [{ text: '今天天氣很好' }],
      mixedLanguageBridges: [],
      penpalReplyText: '對呀，超適合出門走走！',
      penpalReplySegments: [{ text: '對呀，超適合出門走走！' }],
      penpalReplyMeaning: 'Yeah, perfect weather for going out for a walk!',
      keyPhrases: [],
      practiceTarget: null,
    }),
    'zh-TW',
  );
  assert.equal(normalTurn.practiceTarget, undefined);
});

test('buildConversationHistoryContext annotates penpal messages that carry a practiceTarget', () => {
  const messages: TurnMessage[] = [
    {
      id: 'm1',
      role: 'user',
      createdAt: '2026-12-29T20:00:00.000Z',
      text: 'How do I say half sugar, light ice?',
      segments: [{ text: 'How do I say half sugar, light ice?' }],
    },
    {
      id: 'm2',
      role: 'penpal',
      createdAt: '2026-12-29T20:00:05.000Z',
      text: '在台北點飲料都會說「半糖微冰」喔！試著說說看？',
      segments: [{ text: '在台北點飲料都會說「半糖微冰」喔！試著說說看？' }],
      practiceTarget: {
        text: '半糖微冰',
        segments: [
          { text: '半糖', reading: 'bàn táng' },
          { text: '微冰', reading: 'wēi bīng' },
        ],
        meaning: 'Half sugar, light ice',
      },
    },
    {
      id: 'm3',
      role: 'penpal',
      createdAt: '2026-12-29T20:00:10.000Z',
      text: '你平常都喝什麼口味？',
      segments: [{ text: '你平常都喝什麼口味？' }],
    },
  ];

  const history = buildConversationHistoryContext(messages);
  assert.ok(
    history.includes('(invited learner to practice saying: "半糖微冰")'),
    'Penpal message with practiceTarget must append practice invitation annotation',
  );
  const lines = history.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(
    lines[0].includes('invited learner to practice saying'),
    false,
    'User message must not carry practice invitation annotation',
  );
  assert.equal(
    lines[2].includes('invited learner to practice saying'),
    false,
    'Normal penpal message without practiceTarget must not carry annotation',
  );
});

test('all 9 locales include the 9 guided tutoring i18n keys (>= 546 leaf keys per locale)', () => {
  const locales = Object.keys(UI_TRANSLATIONS) as UiLocale[];
  assert.equal(locales.length, 9);

  const enLeaves = collectLeafStrings(UI_TRANSLATIONS.en as unknown as Record<string, unknown>);
  const enLeafCount = Object.keys(enLeaves).length;
  assert.ok(
    enLeafCount >= 546,
    `Expected at least 546 leaf keys in UI_TRANSLATIONS.en, got ${enLeafCount}`,
  );

  for (const locale of locales) {
    const t = UI_TRANSLATIONS[locale];
    const leaves = collectLeafStrings(t as unknown as Record<string, unknown>);
    assert.equal(
      Object.keys(leaves).length,
      enLeafCount,
      `${locale} must match UI_TRANSLATIONS.en leaf key count (${enLeafCount})`,
    );

    assert.ok(t.talk.trySayingLabel.trim().length > 0);
    assert.ok(t.talk.trySayingCta.trim().length > 0);
    assert.ok(t.talk.repeatAfterPenpal.includes('{name}'));
    assert.ok(t.talk.micHintPracticePhrase.includes('{phrase}'));
    assert.ok(t.talk.practicePhraseDone.trim().length > 0);
    assert.ok(t.talk.skipPracticePhrase.trim().length > 0);
    assert.ok(t.sparks.askHowToSayLabel.trim().length > 0);
    assert.ok(t.sparks.askHowToSayPrompt.includes('{language}'));
    assert.ok(t.sparks.askHowToSayStarter.trim().length > 0);

    // Interpolation leaves no raw braces
    assert.equal(
      formatTemplate(t.talk.repeatAfterPenpal, { name: 'An' }).includes('{name}'),
      false,
    );
    assert.equal(
      formatTemplate(t.talk.micHintPracticePhrase, { phrase: '半糖微冰' }).includes('{phrase}'),
      false,
    );
    assert.equal(
      formatTemplate(t.sparks.askHowToSayPrompt, {
        language: t.languageNames['zh-TW'],
      }).includes('{language}'),
      false,
    );
  }
});
