import assert from 'node:assert/strict';
import test from 'node:test';

import { createStarterConversation } from '../src/constants/penpals.ts';
import {
  ALTERNATE_STARTER_GREETINGS,
  buildOfflineLocalStarterOptions,
  getStarterGreetingsForLanguage,
  pickOfflineLocalStarterGreeting,
  pickStarterGreeting,
  pickVariedStarterGreeting,
  type StarterGreetingTopic,
} from '../src/constants/starterGreetings.ts';
import {
  getAvailableStarterPrompts,
  PENPAL_CULTURE_STARTER_PROMPTS,
  pickStarterPrompt,
  renderStarterPromptDirective,
  SHARED_STARTER_PROMPTS,
  type StarterPromptCategory,
} from '../src/constants/starterPrompts.ts';
import { ALL_LANGUAGES, getLanguagePack } from '../src/languages/registry.ts';
import {
  generateLocalStarterGreetingWithGemini,
  generateStarterGreetingWithGemini,
} from '../src/services/gemini.ts';
import {
  buildLocalStarterPrompt,
  buildStarterGreetingPrompt,
  getLocalStarterSchemaForLanguage,
  LOCAL_STARTER_ANGLES,
  LOCAL_STARTER_COMPACT_SCHEMA,
  LOCAL_STARTER_FULL_SCHEMA,
  parseLocalStarterResponse,
  pickLocalStarterAngle,
  type LocalStarterAngle,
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

test('buildOfflineLocalStarterOptions produces varied subtle, regional, hobby, and city starters for all 21 penpals', () => {
  const fixedDate = new Date('2026-05-01T14:30:00Z');

  for (const lang of ALL_LANGUAGES) {
    const pack = getLanguagePack(lang);
    const options = buildOfflineLocalStarterOptions(lang, SAMPLE_LOCAL_CONTEXT, fixedDate);

    assert.ok(options.length >= 6, `${lang} must produce at least 6 varied starter options with headlines`);
    const uniqueTexts = new Set(options.map((opt) => opt.message.text.trim()));
    assert.equal(uniqueTexts.size, options.length, `${lang} local starter texts must be unique`);

    const topics = new Set(options.map((opt) => opt.topic));
    assert.ok(topics.has('weather_subtle'), `${lang} must include a subtle weather starter`);
    assert.ok(topics.has('region_roots'), `${lang} must include a broader state/region roots starter`);
    assert.ok(topics.has('hobby'), `${lang} must include a hobby starter`);
    assert.ok(topics.has('local'), `${lang} must include local city/headline starters`);

    for (const opt of options) {
      const msg = opt.message;
      assert.equal(msg.role, 'penpal');
      assert.ok(msg.meaning && msg.meaning.trim().length > 0, `${opt.id} must have a non-empty meaning`);
      assert.equal(
        msg.segments.map((s) => s.text).join(''),
        msg.text,
        `${opt.id} segments must concatenate cleanly back to text`,
      );

      // Subtle weather and hobby starters must NOT reveal the exact city!
      if (opt.topic === 'weather_subtle' || opt.topic === 'hobby') {
        assert.equal(
          msg.text.includes('Seattle'),
          false,
          `${opt.id} (${opt.topic}) must NOT reveal the learner's exact city`,
        );
      } else if (opt.topic === 'region_roots') {
        assert.ok(
          msg.text.includes('Washington'),
          `${opt.id} (region_roots) must reference the broader region/state "Washington"`,
        );
        assert.equal(
          msg.text.includes('Seattle'),
          false,
          `${opt.id} (region_roots) should stay broad instead of naming the exact city`,
        );
      } else if (opt.topic === 'local') {
        assert.ok(msg.text.includes('Seattle'), `${opt.id} (local) must reference the learner's city`);
      }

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

test('pickVariedStarterGreeting and pickOfflineLocalStarterGreeting blend topics and rotate cleanly across penpals', () => {
  assert.equal(pickOfflineLocalStarterGreeting('ja', null), null);
  assert.equal(
    pickOfflineLocalStarterGreeting('ja', { ...SAMPLE_LOCAL_CONTEXT, city: '   ' }),
    null,
  );

  // Walking across multiple penpals while excluding recently used topics guarantees topic diversity
  const usedTopics: StarterGreetingTopic[] = [];
  const samplePenpals: LanguageCode[] = ['ja', 'ja-TYO', 'fr', 'en-VAL', 'zh-TW', 'es'];
  for (const lang of samplePenpals) {
    const picked = pickVariedStarterGreeting(lang, {
      localContext: SAMPLE_LOCAL_CONTEXT,
      excludeTopics: usedTopics,
      randomFn: () => 0.4,
    });
    assert.equal(
      usedTopics.includes(picked.topic),
      false,
      `${lang} repeated recently used starter topic "${picked.topic}"`,
    );
    usedTopics.push(picked.topic);
  }

  // createStarterConversation respects localContext + excludeTexts without repeating
  const first = createStarterConversation('en-VAL', {
    localContext: SAMPLE_LOCAL_CONTEXT,
    randomFn: () => 0,
  });
  const second = createStarterConversation('en-VAL', {
    localContext: SAMPLE_LOCAL_CONTEXT,
    excludeTexts: [first.messages[0].text],
    randomFn: () => 0,
  });
  assert.notEqual(second.messages[0].text, first.messages[0].text);
});

test('local starter angles, prompt, schema selection, and response parsing support varied non-revealing angles', () => {
  assert.equal(getLocalStarterSchemaForLanguage('ja'), LOCAL_STARTER_FULL_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('zh-TW'), LOCAL_STARTER_FULL_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('fr'), LOCAL_STARTER_COMPACT_SCHEMA);
  assert.equal(getLocalStarterSchemaForLanguage('en-VAL'), LOCAL_STARTER_COMPACT_SCHEMA);

  // Angle rotation visits all 7 angles without repeating when headlines exist
  const seenAngles: LocalStarterAngle[] = [];
  for (let i = 0; i < LOCAL_STARTER_ANGLES.length; i += 1) {
    const angle = pickLocalStarterAngle(SAMPLE_LOCAL_CONTEXT, seenAngles, () => 0);
    assert.equal(seenAngles.includes(angle), false);
    seenAngles.push(angle);
  }
  assert.equal(seenAngles.length, LOCAL_STARTER_ANGLES.length);

  // When headlines are empty, local_buzz is never chosen
  const noHeadlineCtx: LocalContextSnapshot = { ...SAMPLE_LOCAL_CONTEXT, headlines: [] };
  const noHeadlineAngles = new Set<LocalStarterAngle>();
  for (let i = 0; i < 6; i += 1) {
    noHeadlineAngles.add(
      pickLocalStarterAngle(noHeadlineCtx, Array.from(noHeadlineAngles), () => 0),
    );
  }
  assert.equal(noHeadlineAngles.has('local_buzz'), false);

  const subtlePrompt = buildLocalStarterPrompt({
    language: 'ja-OSA',
    level: 'seedling',
    localContext: SAMPLE_LOCAL_CONTEXT,
    nativeLanguage: 'en',
    angle: 'subtle_weather',
    excludeTexts: ['前回のトピック'],
  });
  assert.ok(subtlePrompt.includes('DO NOT reveal their exact city'));
  assert.ok(subtlePrompt.includes('前回のトピック'));
  assert.ok(subtlePrompt.includes('Seedling'));

  const regionPrompt = buildLocalStarterPrompt({
    language: 'en-TX',
    level: 'growing',
    localContext: SAMPLE_LOCAL_CONTEXT,
    nativeLanguage: 'en',
    angle: 'region_roots',
  });
  assert.ok(regionPrompt.includes('Washington'));
  assert.ok(regionPrompt.includes('how long'));

  const hobbyPrompt = buildLocalStarterPrompt({
    language: 'fr',
    level: 'growing',
    localContext: SAMPLE_LOCAL_CONTEXT,
    nativeLanguage: 'en',
    angle: 'hobbies_passions',
  });
  assert.ok(hobbyPrompt.includes('NO location mention'));
  assert.ok(hobbyPrompt.includes('hobbies'));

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

    // Also works without localContext using the shared general starter prompts
    const generalResult = await generateStarterGreetingWithGemini({
      apiKey: 'test-key-123',
      model: 'gemini-3.5-flash-lite',
      language: 'fr',
      level: 'growing',
      localContext: null,
      nativeLanguage: 'en',
    });
    assert.ok(generalResult);
    assert.equal(generalResult.role, 'penpal');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('SHARED_STARTER_PROMPTS provides >= 25 shared prompts + optional cultural add-ons with clean location gating & rotation', () => {
  assert.ok(
    SHARED_STARTER_PROMPTS.length >= 25,
    `expected at least 25 shared starter prompts, got ${SHARED_STARTER_PROMPTS.length}`,
  );
  const uniqueIds = new Set(SHARED_STARTER_PROMPTS.map((p) => p.id));
  assert.equal(uniqueIds.size, SHARED_STARTER_PROMPTS.length, 'shared prompt IDs must be unique');

  const generalOnly = SHARED_STARTER_PROMPTS.filter((p) => !p.requiresLocation);
  const locationAware = SHARED_STARTER_PROMPTS.filter((p) => p.requiresLocation);
  assert.ok(generalOnly.length >= 20, 'should provide >= 20 non-location general prompts');
  assert.ok(locationAware.length >= 8, 'should provide >= 8 location-informed prompts');

  // Includes explicit city prompts AND broader region/state roots AND subtle weather
  assert.ok(SHARED_STARTER_PROMPTS.some((p) => p.id === 'loc_visit_city'));
  assert.ok(SHARED_STARTER_PROMPTS.some((p) => p.id === 'loc_love_about_city'));
  assert.ok(SHARED_STARTER_PROMPTS.some((p) => p.id === 'loc_region_how_long'));
  assert.ok(SHARED_STARTER_PROMPTS.some((p) => p.id === 'gen_weather_casual'));
  assert.ok(SHARED_STARTER_PROMPTS.some((p) => p.id === 'gen_hobbies'));

  // Without location, only general + optional cultural add-ons are returned
  const noLocJa = getAvailableStarterPrompts('ja', null);
  assert.equal(noLocJa.some((p) => p.requiresLocation), false);
  assert.equal(
    noLocJa.length,
    generalOnly.length + (PENPAL_CULTURE_STARTER_PROMPTS.ja?.length ?? 0),
  );

  // With full location snapshot, all 32 shared + cultural add-ons are eligible
  const withLocJa = getAvailableStarterPrompts('ja', SAMPLE_LOCAL_CONTEXT);
  assert.equal(
    withLocJa.length,
    SHARED_STARTER_PROMPTS.length + (PENPAL_CULTURE_STARTER_PROMPTS.ja?.length ?? 0),
  );

  // Directive interpolation replaces {city}, {region}, and {penpalCity}
  const visitPrompt = SHARED_STARTER_PROMPTS.find((p) => p.id === 'loc_visit_city')!;
  const renderedVisit = renderStarterPromptDirective(visitPrompt, {
    penpalCity: 'Kyoto',
    localContext: SAMPLE_LOCAL_CONTEXT,
  });
  assert.ok(renderedVisit.includes('Seattle'));
  assert.equal(renderedVisit.includes('{city}'), false);

  const regionPrompt = SHARED_STARTER_PROMPTS.find((p) => p.id === 'loc_region_how_long')!;
  const renderedRegion = renderStarterPromptDirective(regionPrompt, {
    penpalCity: 'Kyoto',
    localContext: SAMPLE_LOCAL_CONTEXT,
  });
  assert.ok(renderedRegion.includes('Washington'));
  assert.equal(renderedRegion.includes('{region}'), false);

  // Rotating across 12 penpals never repeats a prompt ID or consecutive category
  const seenIds: string[] = [];
  const recentCategories: StarterPromptCategory[] = [];
  for (const lang of ALL_LANGUAGES.slice(0, 12)) {
    const picked = pickStarterPrompt(lang, {
      localContext: SAMPLE_LOCAL_CONTEXT,
      excludeIds: seenIds,
      excludeCategories: recentCategories,
      randomFn: () => 0.35,
    });
    assert.equal(seenIds.includes(picked.id), false);
    assert.equal(recentCategories.includes(picked.category), false);
    seenIds.push(picked.id);
    recentCategories.unshift(picked.category);
    if (recentCategories.length > 2) recentCategories.pop();
  }

  // buildStarterGreetingPrompt works cleanly with an explicit shared prompt even without localContext
  const noLocPrompt = buildStarterGreetingPrompt({
    language: 'ja-OSA',
    level: 'growing',
    localContext: null,
    starterPrompt: SHARED_STARTER_PROMPTS.find((p) => p.id === 'gen_hobbies')!,
  });
  assert.ok(noLocPrompt.includes('STARTER TOPIC IDEA:'));
  assert.ok(noLocPrompt.includes('hobbies'));
  assert.equal(noLocPrompt.includes('OPTIONAL BACKGROUND HINT'), false);
});
