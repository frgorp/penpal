import assert from 'node:assert/strict';
import test from 'node:test';

import { createStarterConversation } from '../src/constants/penpals.ts';
import {
  ALTERNATE_STARTER_GREETINGS,
  buildOfflineLocalStarterOptions,
  getStarterGreetingsForLanguage,
  pickOfflineLocalStarterGreeting,
  pickStarterGreeting,
} from '../src/constants/starterGreetings.ts';
import { ALL_LANGUAGES, getLanguagePack } from '../src/languages/registry.ts';
import { generateLocalStarterGreetingWithGemini } from '../src/services/gemini.ts';
import {
  buildLocalStarterPrompt,
  getLocalStarterSchemaForLanguage,
  LOCAL_STARTER_COMPACT_SCHEMA,
  LOCAL_STARTER_FULL_SCHEMA,
  parseLocalStarterResponse,
} from '../src/services/penpalPrompt.ts';
import type { LanguageCode, LocalContextSnapshot } from '../src/types/penpal.ts';

const SIMPLIFIED_ONLY_CHARS =
  /[这为说来时们么个国点进过还对会里发关开见经动现后头实长体电学车书门问间谢请边儿俩啥咱]/;
const KANJI_REGEX = /[\u4E00-\u9FFF]/;
const CJK_REGEX = /[\u4E00-\u9FFF]/;

const SAMPLE_LOCAL_CONTEXT: LocalContextSnapshot = {
  city: 'Seattle',
  region: 'Washington',
  country: 'United States',
  countryCode: 'US',
  source: 'manual',
  weatherSummary: '58°F, light rain',
  headlines: [
    'Night market returns to Ballard waterfront this weekend',
    'New espresso roastery opens near Pike Place',
  ],
  fetchedAt: '2026-05-01T18:00:00.000Z',
};

test('all 21 penpals ship 5 distinct starter topics with valid segments, ruby readings, and script invariants', () => {
  for (const lang of ALL_LANGUAGES) {
    const pack = getLanguagePack(lang);
    const alts = ALTERNATE_STARTER_GREETINGS[lang];
    assert.ok(Array.isArray(alts) && alts.length === 4, `${lang} must define 4 alternate starters`);

    const all = getStarterGreetingsForLanguage(lang);
    assert.equal(all.length, 5, `${lang} must have 5 total starter topics`);

    const uniqueTexts = new Set(all.map((opt) => opt.message.text.trim()));
    assert.equal(uniqueTexts.size, 5, `${lang} starter greetings must all have distinct text`);

    for (const opt of all) {
      const msg = opt.message;
      assert.equal(msg.role, 'penpal');
      assert.ok(msg.text.trim().length > 0, `${opt.id} text must be non-empty`);
      assert.ok(msg.meaning && msg.meaning.trim().length > 0, `${opt.id} meaning must be non-empty`);
      assert.equal(
        msg.segments.map((s) => s.text).join(''),
        msg.text,
        `${opt.id} segments must concatenate cleanly back to text`,
      );

      // Traditional Chinese packs must stay 100% Traditional
      if (lang === 'zh-TW' || lang === 'yue' || lang === 'zh-CL') {
        assert.equal(
          SIMPLIFIED_ONLY_CHARS.test(msg.text),
          false,
          `${opt.id} (${lang}) must be 100% Traditional Chinese: "${msg.text}"`,
        );
      }

      // Ruby packs must include readings on every CJK/kanji segment
      if (pack.rubySystem === 'furigana') {
        for (const seg of msg.segments) {
          if (KANJI_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} kanji segment "${seg.text}" must include furigana reading`,
            );
          }
        }
      } else if (pack.rubySystem === 'pinyin' || pack.rubySystem === 'jyutping') {
        for (const seg of msg.segments) {
          if (CJK_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} CJK segment "${seg.text}" must include ${pack.rubySystem} reading`,
            );
          }
        }
      }
    }
  }
});

test('pickStarterGreeting and createStarterConversation rotate through fresh topics without repeating', () => {
  const sampleLangs: LanguageCode[] = ['ja', 'ja-OSA', 'zh-TW', 'yue', 'en-VAL', 'fr'];

  for (const lang of sampleLangs) {
    const all = getStarterGreetingsForLanguage(lang);
    const seen: string[] = [];

    // Walking 5 picks while excluding previously seen texts visits all 5 distinct topics
    for (let i = 0; i < 5; i += 1) {
      const picked = pickStarterGreeting(lang, seen, () => 0);
      assert.equal(
        seen.includes(picked.message.text),
        false,
        `${lang} pick #${i + 1} repeated an already-seen topic`,
      );
      seen.push(picked.message.text);
    }
    assert.equal(seen.length, all.length);

    // Even when all 5 texts are excluded, it still avoids repeating excludeTexts[0] (the immediate previous opener)
    const afterFullCycle = pickStarterGreeting(lang, seen, () => 0);
    assert.notEqual(afterFullCycle.message.text, seen[0]);

    // createStarterConversation respects excludeTexts
    const first = createStarterConversation(lang);
    const second = createStarterConversation(lang, {
      excludeTexts: [first.messages[0].text],
      randomFn: () => 0,
    });
    assert.notEqual(second.messages[0].text, first.messages[0].text);
  }
});

test('buildOfflineLocalStarterOptions produces authentic location-grounded starters for all 21 penpals', () => {
  const fixedDate = new Date('2026-05-01T14:30:00Z');

  for (const lang of ALL_LANGUAGES) {
    const pack = getLanguagePack(lang);
    const options = buildOfflineLocalStarterOptions(lang, SAMPLE_LOCAL_CONTEXT, fixedDate);

    assert.ok(options.length >= 3, `${lang} must produce at least 3 local starter options with headlines`);
    const uniqueTexts = new Set(options.map((opt) => opt.message.text.trim()));
    assert.equal(uniqueTexts.size, options.length, `${lang} local starter texts must be unique`);

    for (const opt of options) {
      const msg = opt.message;
      assert.equal(opt.topic, 'local');
      assert.equal(msg.role, 'penpal');
      assert.ok(msg.text.includes('Seattle'), `${opt.id} must reference the learner's city`);
      assert.ok(msg.meaning && msg.meaning.trim().length > 0, `${opt.id} must have a non-empty meaning`);
      assert.equal(
        msg.segments.map((s) => s.text).join(''),
        msg.text,
        `${opt.id} segments must concatenate cleanly back to text`,
      );

      if (lang === 'zh-TW' || lang === 'yue' || lang === 'zh-CL') {
        assert.equal(
          SIMPLIFIED_ONLY_CHARS.test(msg.text),
          false,
          `${opt.id} (${lang}) local starter must stay 100% Traditional Chinese: "${msg.text}"`,
        );
      }

      if (pack.rubySystem === 'furigana') {
        for (const seg of msg.segments) {
          if (KANJI_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} kanji segment "${seg.text}" must include furigana reading`,
            );
          }
        }
      } else if (pack.rubySystem === 'pinyin' || pack.rubySystem === 'jyutping') {
        for (const seg of msg.segments) {
          if (CJK_REGEX.test(seg.text)) {
            assert.ok(
              seg.reading && seg.reading.trim().length > 0,
              `${opt.id} CJK segment "${seg.text}" must include ${pack.rubySystem} reading`,
            );
          }
        }
      }
    }

    // Headline option should weave in the local headline
    assert.ok(
      options.some((opt) => opt.message.text.includes('Ballard waterfront')),
      `${lang} local starters should include a headline-grounded topic when headlines exist`,
    );
  }
});

test('pickOfflineLocalStarterGreeting and createStarterConversation prefer local context and rotate cleanly', () => {
  assert.equal(pickOfflineLocalStarterGreeting('ja', null), null);
  assert.equal(
    pickOfflineLocalStarterGreeting('ja', { ...SAMPLE_LOCAL_CONTEXT, city: '   ' }),
    null,
  );

  const first = createStarterConversation('en-VAL', {
    localContext: SAMPLE_LOCAL_CONTEXT,
    randomFn: () => 0,
  });
  assert.ok(first.messages[0].text.includes('Seattle'));

  const second = createStarterConversation('en-VAL', {
    localContext: SAMPLE_LOCAL_CONTEXT,
    excludeTexts: [first.messages[0].text],
    randomFn: () => 0,
  });
  assert.ok(second.messages[0].text.includes('Seattle'));
  assert.notEqual(second.messages[0].text, first.messages[0].text);
});

test('local starter prompt, schema selection, and response parsing work for ruby and compact packs', () => {
  assert.equal(getLocalStarterSchemaForLanguage('ja'), LOCAL_STARTER_FULL_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('zh-TW'), LOCAL_STARTER_FULL_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('fr'), LOCAL_STARTER_COMPACT_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('en-VAL'), LOCAL_STARTER_COMPACT_SCHEMA);

  const prompt = buildLocalStarterPrompt({
    language: 'ja-OSA',
    level: 'seedling',
    localContext: SAMPLE_LOCAL_CONTEXT,
    nativeLanguage: 'en',
    excludeTexts: ['前回のトピック'],
  });
  assert.ok(prompt.includes('Seattle'));
  assert.ok(prompt.includes('58°F, light rain'));
  assert.ok(prompt.includes('Ballard waterfront'));
  assert.ok(prompt.includes('前回のトピック'));
  assert.ok(prompt.includes('Seedling'));

  const parsedJa = parseLocalStarterResponse(
    JSON.stringify({
      text: 'Seattleは今日雨なんやね！',
      segments: [
        { text: 'Seattle' },
        { text: 'は' },
        { text: '今日', reading: 'きょう' },
        { text: '雨', reading: 'あめ' },
        { text: 'なんやね！' },
      ],
      meaning: 'Sounds like it is rainy in Seattle today!',
      keyPhrases: [
        {
          text: '雨なんやね',
          segments: [{ text: '雨', reading: 'あめ' }, { text: 'なんやね' }],
          meaning: 'it is rainy, huh (Osaka casual)',
        },
      ],
    }),
    'ja-OSA',
  );
  assert.ok(parsedJa);
  assert.equal(parsedJa.role, 'penpal');
  assert.equal(parsedJa.text, 'Seattleは今日雨なんやね！');
  assert.equal(parsedJa.segments.map((s) => s.text).join(''), parsedJa.text);
  assert.equal(parsedJa.keyPhrases?.length, 1);

  assert.equal(parseLocalStarterResponse('not valid json', 'fr'), null);
});

test('generateLocalStarterGreetingWithGemini returns null without apiKey/city and parses Gemini JSON when present', async () => {
  assert.equal(
    await generateLocalStarterGreetingWithGemini({
      apiKey: '',
      model: 'gemini-3.5-flash-lite',
      language: 'fr',
      level: 'growing',
      localContext: SAMPLE_LOCAL_CONTEXT,
    }),
    null,
  );

  const originalFetch = globalThis.fetch;
  try {
    let capturedUrl = '';
    globalThis.fetch = (async (url: string | URL | Request) => {
      capturedUrl = String(url);
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      text: 'Il pleut doucement à Seattle aujourd’hui ! Tu vas au marché de nuit à Ballard ce week-end ?',
                      meaning: 'It is raining softly in Seattle today! Are you heading to the Ballard night market this weekend?',
                      keyPhrases: [
                        {
                          text: 'marché de nuit',
                          meaning: 'night market',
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

    const result = await generateLocalStarterGreetingWithGemini({
      apiKey: 'test-key-123',
      model: 'gemini-3.5-flash-lite',
      language: 'fr',
      level: 'growing',
      localContext: SAMPLE_LOCAL_CONTEXT,
      nativeLanguage: 'en',
    });

    assert.ok(capturedUrl.includes('gemini-3.5-flash-lite:generateContent'));
    assert.ok(result);
    assert.equal(result.role, 'penpal');
    assert.ok(result.text.includes('Seattle'));
    assert.ok(result.meaning?.includes('Ballard'));
    assert.equal(result.keyPhrases?.length, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
