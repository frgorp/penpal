import assert from 'node:assert/strict';
import test from 'node:test';

import { DEFAULT_SETTINGS } from '../src/constants/penpals.ts';
import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import {
  fetchLocalHeadlines,
  refreshLocalContext,
} from '../src/services/localContext.ts';
import { buildPenpalSystemInstruction } from '../src/services/penpalPrompt.ts';
import type { AppSettings, LocalContextSnapshot } from '../src/types/penpal.ts';
import {
  describeWmoWeatherCode,
  filterConversationFriendlyHeadlines,
  formatLocalContextForPrompt,
  formatLocalTimeOfDay,
  isLocalContextFresh,
  LOCAL_CONTEXT_TTL_MS,
  MAX_LOCAL_HEADLINES,
  parseGoogleNewsRssXml,
  roundCoarseCoordinate,
} from '../src/utils/localContextHelpers.ts';
import {
  applyRemoteSettings,
  pickSyncableSettings,
  stampUpdatedSettings,
} from '../src/utils/syncMerge.ts';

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

test('roundCoarseCoordinate rounds to 1 decimal place (~11 km) and handles edge cases', () => {
  assert.equal(roundCoarseCoordinate(47.6062), 47.6);
  assert.equal(roundCoarseCoordinate(-122.3321), -122.3);
  assert.equal(roundCoarseCoordinate(35.0116), 35);
  assert.equal(roundCoarseCoordinate(0.04), 0);
  assert.equal(Object.is(roundCoarseCoordinate(-0.04), -0), false);
  assert.equal(roundCoarseCoordinate(-0.04), 0);
  assert.equal(roundCoarseCoordinate(Number.NaN), 0);
  assert.equal(roundCoarseCoordinate(Number.POSITIVE_INFINITY), 0);
});

test('describeWmoWeatherCode maps WMO codes to natural everyday weather phrases', () => {
  assert.equal(describeWmoWeatherCode(0), 'clear skies');
  assert.equal(describeWmoWeatherCode(1), 'mostly clear');
  assert.equal(describeWmoWeatherCode(2), 'partly cloudy');
  assert.equal(describeWmoWeatherCode(3), 'overcast');
  assert.equal(describeWmoWeatherCode(45), 'foggy');
  assert.equal(describeWmoWeatherCode(51), 'light drizzle');
  assert.equal(describeWmoWeatherCode(61), 'light rain');
  assert.equal(describeWmoWeatherCode(63), 'rainy');
  assert.equal(describeWmoWeatherCode(73), 'snowy');
  assert.equal(describeWmoWeatherCode(80), 'rain showers');
  assert.equal(describeWmoWeatherCode(95), 'thunderstorms');
  assert.equal(describeWmoWeatherCode(Number.NaN), 'mild weather');
});

test('formatLocalTimeOfDay categorizes morning, afternoon, evening, and late night accurately', () => {
  const makeLocalTime = (hour: number, minute = 0) => new Date(2026, 5, 15, hour, minute, 0);

  assert.equal(formatLocalTimeOfDay(makeLocalTime(5, 0)), 'morning');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(11, 59)), 'morning');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(12, 0)), 'afternoon');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(16, 59)), 'afternoon');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(17, 0)), 'evening');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(21, 59)), 'evening');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(22, 0)), 'late night');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(0, 30)), 'late night');
  assert.equal(formatLocalTimeOfDay(makeLocalTime(4, 59)), 'late night');
});

test('parseGoogleNewsRssXml extracts item titles, unwraps CDATA, decodes entities, and strips trailing publisher', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0">
    <channel>
      <title>Seattle - Google News</title>
      <item>
        <title><![CDATA[Pike Place Market&#39;s Spring Flower &amp; Craft Festival returns - The Seattle Times]]></title>
      </item>
      <item>
        <title>New &quot;Waterfront Park&quot; promenade opens with local food trucks - KING 5 News</title>
      </item>
      <item>
        <title>Mariners rally late for &amp;#39;magic&amp;#39; home win - ESPN</title>
      </item>
      <item>
        <title>Community lantern walk lights up Green Lake</title>
      </item>
    </channel>
  </rss>`;

  const parsed = parseGoogleNewsRssXml(xml, 10);
  assert.deepEqual(parsed, [
    "Pike Place Market's Spring Flower & Craft Festival returns",
    'New "Waterfront Park" promenade opens with local food trucks',
    "Mariners rally late for 'magic' home win",
    'Community lantern walk lights up Green Lake',
  ]);

  // Respects maxItems and handles empty/non-RSS strings cleanly
  assert.equal(parseGoogleNewsRssXml(xml, 2).length, 2);
  assert.deepEqual(parseGoogleNewsRssXml(''), []);
  assert.deepEqual(parseGoogleNewsRssXml('<rss><channel></channel></rss>'), []);
});

test('filterConversationFriendlyHeadlines filters grim news, keeps upbeat items, deduplicates, clamps <= 110 chars, and caps at 3', () => {
  assert.equal(MAX_LOCAL_HEADLINES, 3);

  const longUpbeat =
    'Downtown botanical garden launches an expanded late-night autumn lantern exhibition featuring live acoustic cello ensembles and seasonal street pastries every weekend';
  assert.ok(longUpbeat.length > 110);

  const input = [
    'Police investigate downtown homicide near transit stop',
    'Suspect arrested after overnight shooting on highway',
    'Obituary: Beloved local baker remembered by community',
    'Deadly crash closes interstate lanes for hours',
    'Seattle Cherry Blossom Festival draws sunny weekend crowds',
    'Seattle Cherry Blossom Festival draws sunny weekend crowds!',
    'New neighborhood ramen pop-up opens in Capitol Hill',
    longUpbeat,
    'Local soccer club clinches dramatic home victory',
  ];

  const filtered = filterConversationFriendlyHeadlines(input);
  assert.equal(filtered.length, 3, 'Should cap at MAX_LOCAL_HEADLINES (3)');
  assert.equal(filtered[0], 'Seattle Cherry Blossom Festival draws sunny weekend crowds');
  assert.equal(filtered[1], 'New neighborhood ramen pop-up opens in Capitol Hill');
  assert.ok(
    filtered[2].length <= 110,
    `Expected clamped headline <= 110 chars, got ${filtered[2].length}`,
  );
  assert.ok(filtered[2].endsWith('…'), 'Clamped headline should end with ellipsis');

  // Verify zero grim items survive
  for (const item of filtered) {
    assert.equal(/homicide|shooting|obituary|deadly crash/i.test(item), false);
  }
});

test('isLocalContextFresh enforces 4-hour TTL and expectedManualCity mismatch invalidation', () => {
  assert.equal(LOCAL_CONTEXT_TTL_MS, 4 * 60 * 60 * 1000);

  const nowMs = Date.parse('2026-12-29T18:00:00.000Z');
  const twoHoursAgo = new Date(nowMs - 2 * 60 * 60 * 1000).toISOString();
  const fourHoursAgo = new Date(nowMs - 4 * 60 * 60 * 1000).toISOString();
  const fiveHoursAgo = new Date(nowMs - 5 * 60 * 60 * 1000).toISOString();

  const seattleManual: LocalContextSnapshot = {
    city: 'Seattle',
    region: 'Washington',
    country: 'United States',
    countryCode: 'US',
    latitude: 47.6,
    longitude: -122.3,
    weatherSummary: '13°C, light rain',
    headlines: ['Waterfront night market returns'],
    source: 'manual',
    fetchedAt: twoHoursAgo,
  };

  assert.equal(isLocalContextFresh(null, { nowMs }), false);
  assert.equal(isLocalContextFresh(undefined, { nowMs }), false);
  assert.equal(isLocalContextFresh(seattleManual, { nowMs }), true);
  assert.equal(
    isLocalContextFresh(seattleManual, { expectedManualCity: 'Seattle', nowMs }),
    true,
  );
  assert.equal(
    isLocalContextFresh(seattleManual, { expectedManualCity: 'Seattle, Washington', nowMs }),
    true,
  );
  assert.equal(
    isLocalContextFresh(seattleManual, { expectedManualCity: 'Seattle, US', nowMs }),
    true,
  );

  // Mismatching expectedManualCity invalidates cache
  assert.equal(
    isLocalContextFresh(seattleManual, { expectedManualCity: 'Kyoto', nowMs }),
    false,
  );
  assert.equal(
    isLocalContextFresh(seattleManual, { expectedManualCity: 'Seattle, Oregon', nowMs }),
    false,
  );

  // GPS source does not satisfy expectedManualCity
  const seattleGps: LocalContextSnapshot = { ...seattleManual, source: 'gps' };
  assert.equal(isLocalContextFresh(seattleGps, { nowMs }), true);
  assert.equal(
    isLocalContextFresh(seattleGps, { expectedManualCity: 'Seattle', nowMs }),
    false,
  );

  // Exact TTL boundary (>= 4h) or older is stale
  assert.equal(
    isLocalContextFresh({ ...seattleManual, fetchedAt: fourHoursAgo }, { nowMs }),
    false,
  );
  assert.equal(
    isLocalContextFresh({ ...seattleManual, fetchedAt: fiveHoursAgo }, { nowMs }),
    false,
  );
});

test('formatLocalContextForPrompt and buildPenpalSystemInstruction inject restrained local context only when present', () => {
  const sampleDate = new Date(2026, 9, 10, 19, 15, 0); // evening
  const snapshot: LocalContextSnapshot = {
    city: 'Seattle',
    region: 'Washington',
    countryCode: 'US',
    weatherSummary: '14°C, light rain',
    headlines: [
      'Autumn coffee & pastry festival opens downtown',
      'Police arrest suspect in downtown robbery',
      'Local ferry adds scenic sunset sailings',
    ],
    source: 'manual',
    fetchedAt: sampleDate.toISOString(),
  };

  assert.equal(formatLocalContextForPrompt(null, sampleDate), null);
  assert.equal(formatLocalContextForPrompt(undefined, sampleDate), null);

  const formatted = formatLocalContextForPrompt(snapshot, sampleDate);
  assert.ok(formatted, 'Expected formatted local context block');
  assert.ok(formatted.includes('Location: Seattle, Washington, US (evening)'));
  assert.ok(formatted.includes('Local weather: 14°C, light rain'));
  assert.ok(formatted.includes('Autumn coffee & pastry festival opens downtown'));
  assert.ok(formatted.includes('Local ferry adds scenic sunset sailings'));
  assert.equal(
    formatted.includes('robbery'),
    false,
    'Grim headlines should be stripped even if cached',
  );

  // System instruction WITH localContext
  const promptWithContext = buildPenpalSystemInstruction('ja', 'growing', undefined, 'en', {
    localContext: snapshot,
  });
  assert.ok(promptWithContext.includes("Learner's approximate local context"));
  assert.ok(promptWithContext.includes('Location: Seattle, Washington, US'));
  assert.ok(promptWithContext.includes('Local weather: 14°C, light rain'));
  assert.ok(promptWithContext.includes('NEVER recite headlines like a news anchor'));
  assert.ok(promptWithContext.includes('NEVER mention GPS, location tracking, or APIs'));

  // System instruction WITHOUT localContext (null / omitted)
  const promptNull = buildPenpalSystemInstruction('ja', 'growing', undefined, 'en', {
    localContext: null,
  });
  const promptAbsent = buildPenpalSystemInstruction('ja', 'growing', undefined, 'en');
  assert.equal(promptNull.includes("Learner's approximate local context"), false);
  assert.equal(promptAbsent.includes("Learner's approximate local context"), false);
  assert.equal(promptAbsent.includes('Local weather:'), false);
});

test('syncMerge pickSyncableSettings and applyRemoteSettings sync useLocalContext and manualCity cleanly', () => {
  const baseMs = Date.parse('2026-12-29T12:00:00.000Z');
  const earlierIso = '2026-12-29T11:00:00.000Z';
  const laterIso = '2026-12-29T11:30:00.000Z';

  // Defaults start strictly opt-out
  assert.equal(DEFAULT_SETTINGS.useLocalContext, false);
  assert.equal(DEFAULT_SETTINGS.manualCity, '');

  const localBase: AppSettings = {
    ...DEFAULT_SETTINGS,
    geminiApiKey: 'local-secret-key',
    useLocalContext: true,
    manualCity: '  Seattle, WA  ',
  };
  const stampedLocal = stampUpdatedSettings(
    DEFAULT_SETTINGS,
    localBase,
    ['useLocalContext', 'manualCity'],
    earlierIso,
    baseMs,
  );

  const picked = pickSyncableSettings(stampedLocal, baseMs);
  assert.equal(picked.useLocalContext, true);
  assert.equal(picked.manualCity, 'Seattle, WA');
  assert.equal('geminiApiKey' in picked, false, 'geminiApiKey must never sync');

  // Newer remote changes win cleanly while keeping local API key intact
  const remoteSettings: AppSettings = stampUpdatedSettings(
    DEFAULT_SETTINGS,
    {
      ...DEFAULT_SETTINGS,
      useLocalContext: false,
      manualCity: 'Kyoto',
    },
    ['useLocalContext', 'manualCity'],
    laterIso,
    baseMs,
  );
  const remoteSyncable = pickSyncableSettings(remoteSettings, baseMs);
  const mergedNewerRemote = applyRemoteSettings(stampedLocal, remoteSyncable, baseMs);
  assert.equal(mergedNewerRemote.useLocalContext, false);
  assert.equal(mergedNewerRemote.manualCity, 'Kyoto');
  assert.equal(mergedNewerRemote.geminiApiKey, 'local-secret-key');

  // Newer local changes beat older remote values
  const localNewer = stampUpdatedSettings(
    stampedLocal,
    {
      ...stampedLocal,
      useLocalContext: true,
      manualCity: 'Lyon',
    },
    ['useLocalContext', 'manualCity'],
    '2026-12-29T11:50:00.000Z',
    baseMs,
  );
  const mergedLocalWins = applyRemoteSettings(localNewer, remoteSyncable, baseMs);
  assert.equal(mergedLocalWins.useLocalContext, true);
  assert.equal(mergedLocalWins.manualCity, 'Lyon');
  assert.equal(mergedLocalWins.geminiApiKey, 'local-secret-key');
});

test('refreshLocalContext fetches manual city geocoding, Open-Meteo weather, and RSS headlines with mocked fetch', async () => {
  const originalFetch = globalThis.fetch;
  const calledUrls: string[] = [];

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calledUrls.push(url);

    if (url.startsWith('https://geocoding-api.open-meteo.com/v1/search')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              name: 'Seattle',
              admin1: 'Washington',
              country: 'United States',
              country_code: 'US',
              latitude: 47.60621,
              longitude: -122.33207,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.startsWith('https://api.open-meteo.com/v1/forecast')) {
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 14.4,
            weather_code: 2,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.startsWith('https://news.google.com/rss/search')) {
      const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0"><channel>
        <item><title>Downtown homicide investigation continues - Local News</title></item>
        <item><title><![CDATA[Seattle Coffee &amp; Pastry Week returns downtown - Seattle Met]]></title></item>
        <item><title>Ferry adds sunset music cruises on Puget Sound - KUOW</title></item>
      </channel></rss>`;
      return new Response(rssXml, {
        status: 200,
        headers: { 'Content-Type': 'application/xml' },
      });
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  }) as typeof fetch;

  try {
    const result = await refreshLocalContext({
      manualCity: 'Seattle',
      force: true,
      apiKey: 'fake-api-key',
      quotaSaverMode: false,
    });

    assert.equal(result.errorReason, undefined);
    assert.ok(result.snapshot, 'Expected snapshot from refreshLocalContext');
    assert.equal(result.snapshot.city, 'Seattle');
    assert.equal(result.snapshot.region, 'Washington');
    assert.equal(result.snapshot.countryCode, 'US');
    assert.equal(result.snapshot.latitude, 47.6);
    assert.equal(result.snapshot.longitude, -122.3);
    assert.equal(result.snapshot.weatherSummary, '14°C, partly cloudy');
    assert.equal(result.snapshot.source, 'manual');
    assert.deepEqual(result.snapshot.headlines, [
      'Seattle Coffee & Pastry Week returns downtown',
      'Ferry adds sunset music cruises on Puget Sound',
    ]);

    // Verify Open-Meteo weather received coarse rounded coordinates, and Gemini was NOT called since RSS succeeded
    const weatherCall = calledUrls.find((u) => u.startsWith('https://api.open-meteo.com/v1/forecast'));
    assert.ok(weatherCall?.includes('latitude=47.6'));
    assert.ok(weatherCall?.includes('longitude=-122.3'));
    assert.equal(
      calledUrls.some((u) => u.includes('generativelanguage.googleapis.com')),
      false,
      'Gemini search fallback should not be called when Google News RSS succeeds',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('refreshLocalContext and fetchLocalHeadlines skip Gemini search fallback when quotaSaverMode is true, and allow it when false', async () => {
  const originalFetch = globalThis.fetch;
  let geminiCalls = 0;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

    if (url.startsWith('https://geocoding-api.open-meteo.com/v1/search')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              name: 'Kyoto',
              admin1: 'Kyoto',
              country: 'Japan',
              country_code: 'JP',
              latitude: 35.0116,
              longitude: 135.7681,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.startsWith('https://api.open-meteo.com/v1/forecast')) {
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 18.8,
            weather_code: 0,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (url.startsWith('https://news.google.com/rss/search')) {
      // Simulate empty/unavailable RSS so fallback path is exercised
      return new Response('<rss><channel></channel></rss>', {
        status: 200,
        headers: { 'Content-Type': 'application/xml' },
      });
    }

    if (url.includes('generativelanguage.googleapis.com')) {
      geminiCalls += 1;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '1. Kamogawa evening riverside dining decks open\n2. Uji matcha autumn tasting market this weekend\n3. Police investigate local robbery case',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  }) as typeof fetch;

  try {
    // quotaSaverMode: true -> MUST skip Gemini search fallback cleanly!
    const savedResult = await refreshLocalContext({
      manualCity: 'Kyoto',
      force: true,
      apiKey: 'fake-api-key',
      quotaSaverMode: true,
    });
    assert.ok(savedResult.snapshot);
    assert.equal(savedResult.snapshot.city, 'Kyoto');
    assert.equal(savedResult.snapshot.weatherSummary, '19°C, clear skies');
    assert.deepEqual(savedResult.snapshot.headlines, []);
    assert.equal(geminiCalls, 0, 'quotaSaverMode: true must skip Gemini search fallback');

    // quotaSaverMode: false + apiKey -> uses Gemini search fallback when RSS is empty and still filters grim items
    const fallbackHeadlines = await fetchLocalHeadlines({
      city: 'Kyoto',
      countryCode: 'JP',
      apiKey: 'fake-api-key',
      quotaSaverMode: false,
    });
    assert.equal(geminiCalls, 1, 'Expected 1 Gemini search fallback call when quotaSaverMode is false');
    assert.deepEqual(fallbackHeadlines, [
      'Kamogawa evening riverside dining decks open',
      'Uji matcha autumn tasting market this weekend',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('all 9 UI locales include all 14 localContext settings keys (>= 610 total leaf keys)', () => {
  const enLeaves = collectLeafStrings(UI_TRANSLATIONS.en as unknown as Record<string, unknown>);
  assert.ok(
    Object.keys(enLeaves).length >= 610,
    `Expected >= 610 leaf keys in UI_TRANSLATIONS.en, got ${Object.keys(enLeaves).length}`,
  );

  const localContextKeys = [
    'localContextTitle',
    'localContextSubtitle',
    'localContextPrivacy',
    'useMyLocation',
    'detectingLocation',
    'manualCityPlaceholder',
    'saveCity',
    'refreshLocalContext',
    'localTopicsCount',
    'localContextPermissionDenied',
    'localContextUnavailable',
    'localContextReady',
    'localContextNoCity',
    'localContextUpdated',
  ] as const;

  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    const settingsTable = UI_TRANSLATIONS[locale].settings;
    for (const key of localContextKeys) {
      assert.ok(
        typeof settingsTable[key] === 'string' && settingsTable[key].trim().length > 0,
        `Missing or empty ${locale}.settings.${key}`,
      );
    }
    if (locale !== 'en') {
      assert.notEqual(
        settingsTable.localContextTitle,
        UI_TRANSLATIONS.en.settings.localContextTitle,
        `${locale}.settings.localContextTitle should be localized`,
      );
    }
  }
});
