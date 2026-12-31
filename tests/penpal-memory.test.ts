import assert from 'node:assert/strict';
import test from 'node:test';

import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import { ALL_LANGUAGES } from '../src/languages/registry.ts';
import {
  buildPenpalSystemInstruction,
  COMPACT_TURN_RESPONSE_SCHEMA,
  GEMINI_TURN_RESPONSE_SCHEMA,
  parseGeminiTurnResponse,
} from '../src/services/penpalPrompt.ts';
import type { LanguageCode, PenpalFact } from '../src/types/penpal.ts';
import {
  computeFactFreshness,
  getFactFreshnessStage,
  getStarterPenpalFacts,
  MAX_PENPAL_FACTS,
  mergePenpalFactLists,
  PENPAL_FACT_FADING_THRESHOLD,
  PENPAL_FACT_HALF_LIFE_DAYS,
  PENPAL_FACT_PRUNE_THRESHOLD,
  pruneDecayedFacts,
  removePenpalFact,
  sanitizePenpalFacts,
  togglePinPenpalFact,
  upsertPenpalFact,
} from '../src/utils/penpalMemory.ts';
import {
  buildDialectProgressSummary,
  collectTargetSyncDialects,
  mergeDialectProgress,
} from '../src/utils/syncMerge.ts';

const MS_PER_DAY = 86_400_000;
const BASE_NOW_ISO = '2026-12-29T12:00:00.000Z';
const BASE_NOW_MS = Date.parse(BASE_NOW_ISO);

function makeFact(overrides: Partial<PenpalFact> & { id: string; text: string }): PenpalFact {
  return {
    learnedAt: BASE_NOW_ISO,
    lastMentionedAt: BASE_NOW_ISO,
    mentions: 1,
    ...overrides,
  };
}

test('computeFactFreshness and getFactFreshnessStage decay organically with half-life, mention boost, and pin immunity', () => {
  assert.equal(PENPAL_FACT_HALF_LIFE_DAYS, 14);
  assert.equal(PENPAL_FACT_PRUNE_THRESHOLD, 0.22);
  assert.equal(PENPAL_FACT_FADING_THRESHOLD, 0.55);
  assert.equal(MAX_PENPAL_FACTS, 6);

  // Day 0 -> fresh (1.0)
  const day0 = makeFact({ id: 'f0', text: 'Drinks iced pour-over coffee near Demachiyanagi.' });
  assert.equal(computeFactFreshness(day0, BASE_NOW_MS), 1.0);
  assert.equal(getFactFreshnessStage(day0, BASE_NOW_MS), 'fresh');

  // Day 16 -> fading (~0.453, strictly between 0.22 and 0.55)
  const day16Iso = new Date(BASE_NOW_MS - 16 * MS_PER_DAY).toISOString();
  const day16 = makeFact({
    id: 'f16',
    text: 'Watches herons along the Kamo River.',
    learnedAt: day16Iso,
    lastMentionedAt: day16Iso,
    mentions: 1,
  });
  const day16Freshness = computeFactFreshness(day16, BASE_NOW_MS);
  assert.ok(
    day16Freshness >= PENPAL_FACT_PRUNE_THRESHOLD && day16Freshness < PENPAL_FACT_FADING_THRESHOLD,
    `Expected day 16 single-mention freshness in [0.22, 0.55), got ${day16Freshness}`,
  );
  assert.equal(getFactFreshnessStage(day16, BASE_NOW_MS), 'fading');

  // Day 35 -> expired (< 0.22)
  const day35Iso = new Date(BASE_NOW_MS - 35 * MS_PER_DAY).toISOString();
  const day35 = makeFact({
    id: 'f35',
    text: 'Bought a green umbrella last month.',
    learnedAt: day35Iso,
    lastMentionedAt: day35Iso,
    mentions: 1,
  });
  const day35Freshness = computeFactFreshness(day35, BASE_NOW_MS);
  assert.ok(
    day35Freshness < PENPAL_FACT_PRUNE_THRESHOLD,
    `Expected day 35 single-mention freshness < 0.22, got ${day35Freshness}`,
  );
  assert.equal(getFactFreshnessStage(day35, BASE_NOW_MS), 'expired');

  // Repeated mentions (mentions: 3) stretch effective half-life (14 * (1 + 2*0.45) = 26.6d)
  // so at day 16 it is still fresh (~0.659 >= 0.55), and even at day 35 it stays fading (~0.402 >= 0.22)
  const day16Revisited = { ...day16, mentions: 3 };
  const day16RevisitedFreshness = computeFactFreshness(day16Revisited, BASE_NOW_MS);
  assert.ok(
    day16RevisitedFreshness > day16Freshness &&
      day16RevisitedFreshness >= PENPAL_FACT_FADING_THRESHOLD,
    `Expected mentions:3 at day 16 to remain fresh, got ${day16RevisitedFreshness}`,
  );
  assert.equal(getFactFreshnessStage(day16Revisited, BASE_NOW_MS), 'fresh');

  const day35Revisited = { ...day35, mentions: 3 };
  assert.equal(getFactFreshnessStage(day35Revisited, BASE_NOW_MS), 'fading');

  // Pinned facts ALWAYS stay at 1.0 / 'pinned' even after 365 days
  const yearAgoIso = new Date(BASE_NOW_MS - 365 * MS_PER_DAY).toISOString();
  const pinnedOld = makeFact({
    id: 'fpinned',
    text: 'Grew up near Gion in Kyoto.',
    learnedAt: yearAgoIso,
    lastMentionedAt: yearAgoIso,
    mentions: 1,
    pinned: true,
  });
  assert.equal(computeFactFreshness(pinnedOld, BASE_NOW_MS), 1.0);
  assert.equal(getFactFreshnessStage(pinnedOld, BASE_NOW_MS), 'pinned');
});

test('pruneDecayedFacts drops expired unpinned facts, sorts pinned first then freshest, and caps at MAX_PENPAL_FACTS (6)', () => {
  const isoDaysAgo = (days: number) => new Date(BASE_NOW_MS - days * MS_PER_DAY).toISOString();

  const facts: PenpalFact[] = [
    makeFact({ id: 'expired_1', text: 'Expired fact from 40 days ago.', lastMentionedAt: isoDaysAgo(40), learnedAt: isoDaysAgo(40) }),
    makeFact({ id: 'fading_1', text: 'Fading fact from 18 days ago.', lastMentionedAt: isoDaysAgo(18), learnedAt: isoDaysAgo(18) }),
    makeFact({ id: 'fresh_5', text: 'Fact from 5 days ago.', lastMentionedAt: isoDaysAgo(5), learnedAt: isoDaysAgo(5) }),
    makeFact({ id: 'fresh_3', text: 'Fact from 3 days ago.', lastMentionedAt: isoDaysAgo(3), learnedAt: isoDaysAgo(3) }),
    makeFact({ id: 'fresh_2', text: 'Fact from 2 days ago.', lastMentionedAt: isoDaysAgo(2), learnedAt: isoDaysAgo(2) }),
    makeFact({ id: 'fresh_1', text: 'Fact from 1 day ago.', lastMentionedAt: isoDaysAgo(1), learnedAt: isoDaysAgo(1) }),
    makeFact({ id: 'fresh_0', text: 'Brand new fact from today.', lastMentionedAt: isoDaysAgo(0), learnedAt: isoDaysAgo(0) }),
    makeFact({ id: 'pinned_old', text: 'Pinned classic fact from 200 days ago.', lastMentionedAt: isoDaysAgo(200), learnedAt: isoDaysAgo(200), pinned: true }),
    makeFact({ id: 'fresh_4', text: 'Fact from 4 days ago.', lastMentionedAt: isoDaysAgo(4), learnedAt: isoDaysAgo(4) }),
  ];

  const pruned = pruneDecayedFacts(facts, BASE_NOW_MS);
  assert.equal(pruned.length, MAX_PENPAL_FACTS);
  assert.equal(pruned.some((f) => f.id === 'expired_1'), false, 'Expired unpinned fact must be dropped');
  assert.equal(pruned[0].id, 'pinned_old', 'Pinned fact must sort first regardless of age');
  assert.deepEqual(
    pruned.map((f) => f.id),
    ['pinned_old', 'fresh_0', 'fresh_1', 'fresh_2', 'fresh_3', 'fresh_4'],
  );
});

test('upsertPenpalFact refreshes near-duplicates (preserving pinned & learnedAt), increments mentions, and clamps >140 chars', () => {
  const earlierIso = new Date(BASE_NOW_MS - 10 * MS_PER_DAY).toISOString();
  const initial: PenpalFact[] = [
    makeFact({
      id: 'fact_coffee',
      text: 'Loves iced pour-over coffee near Demachiyanagi',
      category: 'favorite',
      learnedAt: earlierIso,
      lastMentionedAt: earlierIso,
      mentions: 1,
      pinned: true,
    }),
  ];

  // Near-duplicate fuzzy refresh (high token Jaccard / phrasing overlap)
  const afterRefresh = upsertPenpalFact(
    initial,
    {
      text: 'Always loves iced pour-over coffee near Demachiyanagi station!',
      category: 'life',
    },
    BASE_NOW_ISO,
  );

  assert.equal(afterRefresh.length, 1, 'Near-duplicate should refresh existing fact rather than duplicate');
  assert.equal(afterRefresh[0].id, 'fact_coffee');
  assert.equal(afterRefresh[0].mentions, 2);
  assert.equal(afterRefresh[0].learnedAt, earlierIso, 'learnedAt must be preserved on refresh');
  assert.equal(afterRefresh[0].lastMentionedAt, BASE_NOW_ISO, 'lastMentionedAt must advance on refresh');
  assert.equal(afterRefresh[0].pinned, true, 'pinned flag must be preserved on refresh');
  assert.equal(
    afterRefresh[0].text,
    'Always loves iced pour-over coffee near Demachiyanagi station!',
    'Richer wording should replace shorter wording',
  );

  // Clamping > 140 chars on brand-new fact
  const longText = `Bakes sourdough loaves every weekend in Lyon ${'with rosemary and flaky sea salt '.repeat(6)}`;
  assert.ok(longText.length > 140);
  const afterLong = upsertPenpalFact(afterRefresh, { text: longText, category: 'quirk' }, BASE_NOW_ISO);
  assert.equal(afterLong.length, 2);
  const added = afterLong.find((f) => f.id !== 'fact_coffee');
  assert.ok(added, 'New clamped fact should be inserted');
  assert.ok(added.text.length <= 140, `Clamped fact must be <= 140 chars, got ${added.text.length}`);
  assert.equal(added.category, 'quirk');
  assert.equal(added.mentions, 1);

  // Empty/whitespace incoming fact does not create a garbage entry
  const afterEmpty = upsertPenpalFact(afterLong, { text: '   \n\t  ' }, BASE_NOW_ISO);
  assert.equal(afterEmpty.length, 2);
});

test('togglePinPenpalFact, removePenpalFact, sanitizePenpalFacts, and mergePenpalFactLists work cleanly', () => {
  const day5Iso = new Date(BASE_NOW_MS - 5 * MS_PER_DAY).toISOString();
  const day2Iso = new Date(BASE_NOW_MS - 2 * MS_PER_DAY).toISOString();
  const day40Iso = new Date(BASE_NOW_MS - 40 * MS_PER_DAY).toISOString();

  const list: PenpalFact[] = [
    makeFact({ id: 'a', text: 'Plays acoustic guitar on the porch.', lastMentionedAt: day2Iso, learnedAt: day2Iso }),
    makeFact({ id: 'b', text: 'Simmers gumbo roux for forty minutes.', lastMentionedAt: day5Iso, learnedAt: day5Iso }),
  ];

  // Pin 'b' -> moves ahead of 'a' and sets pinned: true
  const pinned = togglePinPenpalFact(list, 'b');
  assert.equal(pinned[0].id, 'b');
  assert.equal(pinned[0].pinned, true);

  // Unpin 'b' -> clears pinned property
  const unpinned = togglePinPenpalFact(pinned, 'b');
  const unpinnedB = unpinned.find((f) => f.id === 'b');
  assert.ok(unpinnedB);
  assert.equal(unpinnedB.pinned, undefined);

  // Remove 'a'
  const removed = removePenpalFact(pinned, 'a');
  assert.deepEqual(
    removed.map((f) => f.id),
    ['b'],
  );

  // Cloud merge: merges same fact across devices (earliest learnedAt, latest lastMentionedAt, max mentions, OR pinned)
  // and drops expired unpinned remote facts
  const local: PenpalFact[] = [
    makeFact({
      id: 'shared_1',
      text: 'Orders iced lemon tea less sweet',
      category: 'favorite',
      learnedAt: day5Iso,
      lastMentionedAt: day5Iso,
      mentions: 1,
      pinned: true,
    }),
  ];
  const remote: PenpalFact[] = [
    makeFact({
      id: 'shared_1',
      text: 'Orders iced lemon tea less sweet at lunch',
      category: 'favorite',
      learnedAt: day2Iso,
      lastMentionedAt: BASE_NOW_ISO,
      mentions: 3,
    }),
    makeFact({
      id: 'remote_fresh',
      text: 'Takes the Star Ferry across Victoria Harbour.',
      category: 'quirk',
      learnedAt: day2Iso,
      lastMentionedAt: day2Iso,
      mentions: 1,
    }),
    makeFact({
      id: 'remote_expired',
      text: 'Old forgotten remark from 40 days ago.',
      learnedAt: day40Iso,
      lastMentionedAt: day40Iso,
      mentions: 1,
    }),
  ];

  const merged = mergePenpalFactLists(local, remote, BASE_NOW_MS);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'shared_1');
  assert.equal(merged[0].pinned, true);
  assert.equal(merged[0].mentions, 3);
  assert.equal(merged[0].learnedAt, day5Iso);
  assert.equal(merged[0].lastMentionedAt, BASE_NOW_ISO);
  assert.equal(merged[0].text, 'Orders iced lemon tea less sweet at lunch');
  assert.equal(merged[1].id, 'remote_fresh');

  // sanitizePenpalFacts drops malformed entries & expired unpinned facts
  const sanitized = sanitizePenpalFacts(
    [
      null,
      42,
      { text: '   ' },
      { text: 'Valid sanitized note', category: 'invalid_cat', mentions: 0 },
      { text: 'Expired remote entry', learnedAt: day40Iso, lastMentionedAt: day40Iso },
    ],
    BASE_NOW_MS,
  );
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].text, 'Valid sanitized note');
  assert.equal(sanitized[0].category, undefined);
  assert.equal(sanitized[0].mentions, 1);
});

test('getStarterPenpalFacts returns 1 fresh + 1 fading culturally grounded fact for ALL 20 LanguageCodes', () => {
  assert.equal(ALL_LANGUAGES.length, 20);

  const seenTexts = new Set<string>();
  for (const lang of ALL_LANGUAGES as readonly LanguageCode[]) {
    const starters = getStarterPenpalFacts(lang, BASE_NOW_ISO);
    assert.equal(starters.length, 2, `${lang} must return exactly 2 starter facts`);

    const stages = starters.map((f) => getFactFreshnessStage(f, BASE_NOW_MS));
    assert.deepEqual(
      stages,
      ['fresh', 'fading'],
      `${lang} starter facts must be ['fresh', 'fading'], got ${JSON.stringify(stages)}`,
    );

    for (const fact of starters) {
      assert.ok(fact.id.includes(lang), `${lang} starter id should include language code`);
      assert.ok(fact.text.trim().length > 10 && fact.text.length <= 140, `${lang} starter text length invalid`);
      assert.ok(fact.category, `${lang} starter fact should carry a category`);
      assert.equal(seenTexts.has(fact.text), false, `Duplicate starter text across packs: ${fact.text}`);
      seenTexts.add(fact.text);
    }
  }
});

test('buildPenpalSystemInstruction injects penpalFacts continuity & Rule 13, schemas expose nullable penpalFact, and parseGeminiTurnResponse parses it cleanly', () => {
  const promptWithFacts = buildPenpalSystemInstruction('ja', 'growing', undefined, 'en', {
    penpalFacts: [
      'Always grabs an iced pour-over coffee near Demachiyanagi after rain.',
      'Watches herons along the Kamo River on Sundays.',
    ],
  });

  assert.ok(
    promptWithFacts.includes('Personal continuity — details you\'ve previously shared with the learner'),
    'System prompt must inject personal continuity memory line when penpalFacts are provided',
  );
  assert.ok(
    promptWithFacts.includes('Demachiyanagi'),
    'System prompt must include provided penpalFact text',
  );
  assert.ok(
    promptWithFacts.includes('13. Restrained penpal continuity fact ("penpalFact")'),
    'System prompt must include Rule 13 for penpalFact extraction',
  );

  // Without penpalFacts, no continuity bullet is injected
  const promptWithoutFacts = buildPenpalSystemInstruction('fr', 'seedling', undefined, 'en', {});
  assert.equal(
    promptWithoutFacts.includes('Personal continuity — details you\'ve previously shared'),
    false,
  );
  assert.ok(promptWithoutFacts.includes('13. Restrained penpal continuity fact ("penpalFact")'));

  // Both full and compact schemas include nullable penpalFact
  for (const [label, schema] of [
    ['GEMINI_TURN_RESPONSE_SCHEMA', GEMINI_TURN_RESPONSE_SCHEMA],
    ['COMPACT_TURN_RESPONSE_SCHEMA', COMPACT_TURN_RESPONSE_SCHEMA],
  ] as const) {
    const prop = schema.properties.penpalFact;
    assert.ok(prop, `${label} must define properties.penpalFact`);
    assert.equal(prop.type, 'OBJECT', `${label}.penpalFact must be OBJECT`);
    assert.equal(prop.nullable, true, `${label}.penpalFact must be nullable`);
    assert.equal(prop.properties.text.type, 'STRING');
    assert.equal(prop.properties.category.nullable, true);
    assert.deepEqual(prop.properties.category.enum, ['life', 'favorite', 'quirk', 'recent']);
  }

  // parseGeminiTurnResponse parses valid penpalFact
  const withFact = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: '京都のコーヒー美味しい？',
      heardSegments: [{ text: '京都', reading: 'きょうと' }, { text: 'のコーヒー美味しい？' }],
      mixedLanguageBridges: [],
      penpalReplyText: 'うん！雨の日は出町柳の近くでアイスコーヒー飲むのが好きなんだ。',
      penpalReplySegments: [{ text: 'うん！雨の日は出町柳の近くでアイスコーヒー飲むのが好きなんだ。' }],
      penpalReplyMeaning: 'Yeah! On rainy days I love drinking iced coffee near Demachiyanagi.',
      keyPhrases: [],
      penpalFact: {
        text: 'Loves drinking iced coffee near Demachiyanagi on rainy days.',
        category: 'favorite',
      },
    }),
    'ja',
  );
  assert.deepEqual(withFact.penpalFact, {
    text: 'Loves drinking iced coffee near Demachiyanagi on rainy days.',
    category: 'favorite',
  });

  // parseGeminiTurnResponse ignores null or empty penpalFact
  const withNullFact = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Salut Camille !',
      mixedLanguageBridges: [],
      penpalReplyText: 'Salut ! Ça va bien aujourd’hui ?',
      penpalReplyMeaning: 'Hey! Doing well today?',
      keyPhrases: [],
      penpalFact: null,
    }),
    'fr',
  );
  assert.equal(withNullFact.penpalFact, undefined);

  const withEmptyFact = parseGeminiTurnResponse(
    JSON.stringify({
      heardText: 'Salut Camille !',
      mixedLanguageBridges: [],
      penpalReplyText: 'Salut ! Ça va bien aujourd’hui ?',
      penpalReplyMeaning: 'Hey! Doing well today?',
      keyPhrases: [],
      penpalFact: { text: '   ', category: 'life' },
    }),
    'fr',
  );
  assert.equal(withEmptyFact.penpalFact, undefined);
});

test('syncMerge preserves and merges penpalFacts across buildDialectProgressSummary, mergeDialectProgress, and collectTargetSyncDialects', () => {
  const day3Iso = new Date(BASE_NOW_MS - 3 * MS_PER_DAY).toISOString();
  const day45Iso = new Date(BASE_NOW_MS - 45 * MS_PER_DAY).toISOString();

  const localFact = makeFact({
    id: 'fact_lyon_1',
    text: 'Loves praline rose brioche from Croix-Rousse.',
    category: 'favorite',
    learnedAt: day3Iso,
    lastMentionedAt: day3Iso,
    mentions: 1,
    pinned: true,
  });
  const expiredFact = makeFact({
    id: 'fact_lyon_old',
    text: 'Mentioned a rainy Tuesday weeks ago.',
    learnedAt: day45Iso,
    lastMentionedAt: day45Iso,
    mentions: 1,
  });
  const remoteFact = makeFact({
    id: 'fact_lyon_2',
    text: 'Knows a shortcut through three hidden traboules.',
    category: 'life',
    learnedAt: BASE_NOW_ISO,
    lastMentionedAt: BASE_NOW_ISO,
    mentions: 2,
  });

  const localSummary = buildDialectProgressSummary('fr', {
    level: 'growing',
    conversations: [],
    phrases: [],
    penpalFacts: [localFact, expiredFact],
    existingUpdatedAt: day3Iso,
    nowMs: BASE_NOW_MS,
  });
  assert.equal(localSummary.penpalFacts?.length, 1, 'Expired fact should be pruned in summary');
  assert.equal(localSummary.penpalFacts?.[0].id, 'fact_lyon_1');

  const remoteSummary = buildDialectProgressSummary('fr', {
    level: 'conversational',
    conversations: [],
    phrases: [],
    penpalFacts: [remoteFact],
    existingUpdatedAt: BASE_NOW_ISO,
    nowMs: BASE_NOW_MS,
  });

  const merged = mergeDialectProgress(localSummary, remoteSummary, BASE_NOW_MS);
  assert.ok(merged);
  assert.equal(merged.level, 'conversational');
  assert.equal(merged.penpalFacts?.length, 2);
  assert.equal(merged.penpalFacts?.[0].id, 'fact_lyon_1', 'Pinned local fact stays first');
  assert.equal(merged.penpalFacts?.[0].pinned, true);
  assert.equal(merged.penpalFacts?.[1].id, 'fact_lyon_2');

  // collectTargetSyncDialects includes a dialect that only has penpalFacts in learner memory
  const targets = collectTargetSyncDialects({
    remoteDialectIds: [],
    enabledLanguages: ['ja'],
    activeLanguage: 'ja',
    localConversations: [],
    localPhrases: [],
    localLearnerMemoryByLanguage: {
      'zh-CL': {
        penpalFacts: [
          makeFact({
            id: 'fact_moqing',
            text: 'Simmers fragrant Tang cake tea after evening rain.',
            category: 'life',
          }),
        ],
      },
    },
  });
  assert.ok(targets.includes('ja'));
  assert.ok(
    targets.includes('zh-CL'),
    'Dialect with local penpalFacts must be included in collectTargetSyncDialects',
  );
  assert.equal(targets.includes('de'), false, 'Untouched dialect must remain skipped');
});

test('all 9 UI locales include complete, non-empty profile translations with {name} placeholders', () => {
  const locales = Object.keys(UI_TRANSLATIONS) as UiLocale[];
  assert.equal(locales.length, 9);

  for (const locale of locales) {
    const p = UI_TRANSLATIONS[locale].profile;
    assert.ok(p.title.includes('{name}'), `${locale}.profile.title must include {name}`);
    assert.ok(p.emptyMemories.includes('{name}'), `${locale}.profile.emptyMemories must include {name}`);
    assert.ok(p.startChatCta.includes('{name}'), `${locale}.profile.startChatCta must include {name}`);
    assert.ok(p.viewProfileA11y.includes('{name}'), `${locale}.profile.viewProfileA11y must include {name}`);
    assert.ok(p.accentGuideHeading.trim().length > 0);
    assert.ok(p.thingsYouLearned.trim().length > 0);
    assert.ok(p.decayHint.trim().length > 0);
    assert.ok(p.freshBadge.trim().length > 0);
    assert.ok(p.fadingBadge.trim().length > 0);
    assert.ok(p.pinnedBadge.trim().length > 0);
    assert.ok(p.pinMemory.trim().length > 0);
    assert.ok(p.unpinMemory.trim().length > 0);
    assert.ok(p.forgetMemory.trim().length > 0);
    assert.ok(p.categories.life.trim().length > 0);
    assert.ok(p.categories.favorite.trim().length > 0);
    assert.ok(p.categories.quirk.trim().length > 0);
    assert.ok(p.categories.recent.trim().length > 0);
  }

  // Japanese locale uses アクセント rather than なまり
  const jaProfileText = JSON.stringify(UI_TRANSLATIONS.ja.profile);
  assert.equal(jaProfileText.includes('なまり'), false, 'ja.profile must avoid なまり');
});
