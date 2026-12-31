import type {
  ExtractedPenpalFact,
  LanguageCode,
  PenpalFact,
  PenpalFactCategory,
} from '@/types/penpal';

export const PENPAL_FACT_HALF_LIFE_DAYS = 14;
export const PENPAL_FACT_PRUNE_THRESHOLD = 0.22;
export const PENPAL_FACT_FADING_THRESHOLD = 0.55;
export const MAX_PENPAL_FACTS = 6;

export type PenpalFactFreshnessStage = 'pinned' | 'fresh' | 'fading' | 'expired';

const MS_PER_DAY = 86_400_000;
const MAX_FACT_TEXT_LENGTH = 140;
const NEAR_DUPLICATE_JACCARD_THRESHOLD = 0.55;
const CJK_CHAR_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\u{20000}-\u{2a6df}]/u;
const VALID_FACT_CATEGORIES = new Set<PenpalFactCategory>([
  'life',
  'favorite',
  'quirk',
  'recent',
]);

export function isValidPenpalFactCategory(value: unknown): value is PenpalFactCategory {
  return typeof value === 'string' && VALID_FACT_CATEGORIES.has(value as PenpalFactCategory);
}

function clampFactText(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (collapsed.length <= MAX_FACT_TEXT_LENGTH) {
    return collapsed;
  }
  return collapsed.slice(0, MAX_FACT_TEXT_LENGTH).trim();
}

function normalizeFactText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+/g, ' ')
    .trim();
}

function tokenizeNormalizedFact(normalized: string): Set<string> {
  const tokens = new Set<string>();
  if (!normalized) return tokens;

  for (const part of normalized.split(' ')) {
    if (!part) continue;
    if (CJK_CHAR_REGEX.test(part)) {
      const chars = Array.from(part);
      if (chars.length <= 2) {
        tokens.add(part);
      } else {
        for (let i = 0; i < chars.length - 1; i += 1) {
          tokens.add(chars[i] + chars[i + 1]);
        }
      }
    } else {
      tokens.add(part);
    }
  }
  return tokens;
}

function computeTokenJaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) {
      intersection += 1;
    }
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function areFactsNearDuplicate(textA: string, textB: string): boolean {
  const normA = normalizeFactText(textA);
  const normB = normalizeFactText(textB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  if (normA.length >= 4 && normB.length >= 4) {
    if (normA.includes(normB) || normB.includes(normA)) {
      return true;
    }
  }

  const tokensA = tokenizeNormalizedFact(normA);
  const tokensB = tokenizeNormalizedFact(normB);
  return computeTokenJaccard(tokensA, tokensB) >= NEAR_DUPLICATE_JACCARD_THRESHOLD;
}

function hashFactKey(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function createFactId(text: string, nowMs: number): string {
  const norm = normalizeFactText(text);
  return `fact_${hashFactKey(norm || text)}_${Math.max(0, Math.floor(nowMs)).toString(36)}`;
}

function parseTimestampMs(iso?: string): number | null {
  if (typeof iso !== 'string' || !iso.trim()) return null;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function pickEarliestIso(a: string, b: string): string {
  const aMs = parseTimestampMs(a);
  const bMs = parseTimestampMs(b);
  if (aMs !== null && bMs !== null) {
    return aMs <= bMs ? a : b;
  }
  return aMs !== null ? a : b;
}

function pickLatestIso(a: string, b: string): string {
  const aMs = parseTimestampMs(a);
  const bMs = parseTimestampMs(b);
  if (aMs !== null && bMs !== null) {
    return bMs > aMs ? b : a;
  }
  return bMs !== null ? b : a;
}

function mergeTwoFacts(base: PenpalFact, incoming: PenpalFact): PenpalFact {
  const baseMs = parseTimestampMs(base.lastMentionedAt) ?? 0;
  const incomingMs = parseTimestampMs(incoming.lastMentionedAt) ?? 0;
  const incomingIsNewer = incomingMs > baseMs;
  const preferredText = incomingIsNewer
    ? incoming.text.length >= base.text.length
      ? incoming.text
      : base.text
    : base.text.length >= incoming.text.length
      ? base.text
      : incoming.text;
  const category = incomingIsNewer
    ? (incoming.category ?? base.category)
    : (base.category ?? incoming.category);
  const pinned = Boolean(base.pinned || incoming.pinned);

  return {
    id: base.id || incoming.id,
    text: preferredText,
    ...(category ? { category } : {}),
    learnedAt: pickEarliestIso(base.learnedAt, incoming.learnedAt),
    lastMentionedAt: pickLatestIso(base.lastMentionedAt, incoming.lastMentionedAt),
    mentions: Math.max(1, Math.floor(base.mentions || 1), Math.floor(incoming.mentions || 1)),
    ...(pinned ? { pinned: true } : {}),
  };
}

/**
 * Sanitizes an untrusted array of candidate `PenpalFact` items (e.g. from AsyncStorage or Firestore)
 * and prunes expired/duplicate entries against `nowMs`.
 */
export function sanitizePenpalFacts(raw: unknown, nowMs: number = Date.now()): PenpalFact[] {
  if (!Array.isArray(raw)) return [];
  const fallbackIso = new Date(nowMs).toISOString();
  const valid: PenpalFact[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const candidate = item as Record<string, unknown>;
    const text = typeof candidate.text === 'string' ? clampFactText(candidate.text) : '';
    if (!text) continue;

    const rawLearnedAt =
      typeof candidate.learnedAt === 'string' && parseTimestampMs(candidate.learnedAt) !== null
        ? candidate.learnedAt.trim()
        : undefined;
    const rawLastMentionedAt =
      typeof candidate.lastMentionedAt === 'string' &&
      parseTimestampMs(candidate.lastMentionedAt) !== null
        ? candidate.lastMentionedAt.trim()
        : undefined;

    const learnedAt = rawLearnedAt ?? rawLastMentionedAt ?? fallbackIso;
    const lastMentionedAt = rawLastMentionedAt ?? rawLearnedAt ?? fallbackIso;
    const mentions =
      typeof candidate.mentions === 'number' && Number.isFinite(candidate.mentions)
        ? Math.max(1, Math.floor(candidate.mentions))
        : 1;
    const id =
      typeof candidate.id === 'string' && candidate.id.trim().length > 0
        ? candidate.id.trim()
        : createFactId(text, parseTimestampMs(learnedAt) ?? nowMs);
    const category = isValidPenpalFactCategory(candidate.category) ? candidate.category : undefined;
    const pinned = candidate.pinned === true;

    valid.push({
      id,
      text,
      ...(category ? { category } : {}),
      learnedAt,
      lastMentionedAt,
      mentions,
      ...(pinned ? { pinned: true } : {}),
    });
  }

  return pruneDecayedFacts(valid, nowMs);
}

/**
 * Computes organic memory freshness in `[0, 1]`.
 * Pinned facts stay at `1.0`. Unpinned facts decay exponentially with a 14-day base half-life
 * that stretches as a detail is mentioned again across letters.
 */
export function computeFactFreshness(fact: PenpalFact, nowMs: number = Date.now()): number {
  if (fact.pinned) {
    return 1.0;
  }

  const lastMs =
    parseTimestampMs(fact.lastMentionedAt) ?? parseTimestampMs(fact.learnedAt) ?? nowMs;
  const ageDays = Math.max(0, (nowMs - lastMs) / MS_PER_DAY);
  const mentions = Math.max(1, Number.isFinite(fact.mentions) ? Math.floor(fact.mentions) : 1);
  const effectiveHalfLife =
    PENPAL_FACT_HALF_LIFE_DAYS * (1 + Math.min(2, Math.max(0, mentions - 1) * 0.45));
  const freshness = Math.pow(0.5, ageDays / effectiveHalfLife);

  if (!Number.isFinite(freshness)) {
    return 0;
  }
  return Math.min(1, Math.max(0, freshness));
}

export function getFactFreshnessStage(
  fact: PenpalFact,
  nowMs: number = Date.now(),
): PenpalFactFreshnessStage {
  if (fact.pinned) {
    return 'pinned';
  }
  const freshness = computeFactFreshness(fact, nowMs);
  if (freshness < PENPAL_FACT_PRUNE_THRESHOLD) {
    return 'expired';
  }
  if (freshness < PENPAL_FACT_FADING_THRESHOLD) {
    return 'fading';
  }
  return 'fresh';
}

/**
 * Drops expired facts, deduplicates by ID or normalized text, sorts pinned first then freshest
 * (`freshness` / `lastMentionedAt` desc), and caps at `MAX_PENPAL_FACTS` (6).
 */
export function pruneDecayedFacts(
  facts: PenpalFact[],
  nowMs: number = Date.now(),
): PenpalFact[] {
  if (!Array.isArray(facts) || facts.length === 0) {
    return [];
  }

  const deduped: PenpalFact[] = [];
  for (const fact of facts) {
    if (!fact || typeof fact.text !== 'string') continue;
    const text = clampFactText(fact.text);
    if (!text) continue;
    const normalizedItem: PenpalFact = {
      ...fact,
      text,
      mentions: Math.max(1, Math.floor(fact.mentions || 1)),
      ...(fact.category && isValidPenpalFactCategory(fact.category)
        ? { category: fact.category }
        : { category: undefined }),
      ...(fact.pinned ? { pinned: true } : { pinned: undefined }),
    };
    if (!normalizedItem.category) delete normalizedItem.category;
    if (!normalizedItem.pinned) delete normalizedItem.pinned;

    const normText = normalizeFactText(text);
    const existingIdx = deduped.findIndex(
      (existing) =>
        (normalizedItem.id && existing.id === normalizedItem.id) ||
        normalizeFactText(existing.text) === normText,
    );
    if (existingIdx >= 0) {
      deduped[existingIdx] = mergeTwoFacts(deduped[existingIdx], normalizedItem);
    } else {
      deduped.push(normalizedItem);
    }
  }

  const surviving = deduped.filter(
    (fact) => getFactFreshnessStage(fact, nowMs) !== 'expired',
  );

  surviving.sort((a, b) => {
    const pinnedDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinnedDiff !== 0) return pinnedDiff;

    const freshnessA = computeFactFreshness(a, nowMs);
    const freshnessB = computeFactFreshness(b, nowMs);
    if (Math.abs(freshnessB - freshnessA) > 1e-6) {
      return freshnessB - freshnessA;
    }

    const aMs = parseTimestampMs(a.lastMentionedAt) ?? 0;
    const bMs = parseTimestampMs(b.lastMentionedAt) ?? 0;
    if (bMs !== aMs) return bMs - aMs;

    const mentionDiff = (b.mentions || 1) - (a.mentions || 1);
    if (mentionDiff !== 0) return mentionDiff;

    return a.id.localeCompare(b.id);
  });

  return surviving.slice(0, MAX_PENPAL_FACTS);
}

/**
 * Inserts or refreshes a learned fact about a penpal:
 * - Trims & clamps text to `<= 140` chars
 * - Detects near-duplicates (exact normalized match, substring match, or token Jaccard `>= 0.55`)
 * - Refreshes `lastMentionedAt`, increments `mentions`, keeps richer wording & existing `pinned`/`learnedAt`
 * - Otherwise prepends a new fact with a stable `fact_<hash>_<ts>` ID
 * - Prunes decayed entries and caps at `MAX_PENPAL_FACTS`
 */
export function upsertPenpalFact(
  existing: PenpalFact[],
  incoming: ExtractedPenpalFact,
  nowIso: string = new Date().toISOString(),
): PenpalFact[] {
  const parsedNow = parseTimestampMs(nowIso);
  const safeNowMs = parsedNow ?? Date.now();
  const safeNowIso = parsedNow !== null ? nowIso : new Date(safeNowMs).toISOString();

  const cleanedText = typeof incoming?.text === 'string' ? clampFactText(incoming.text) : '';
  if (!cleanedText) {
    return pruneDecayedFacts(existing, safeNowMs);
  }

  const incomingCategory = isValidPenpalFactCategory(incoming.category)
    ? incoming.category
    : undefined;

  const matchIdx = existing.findIndex((fact) => areFactsNearDuplicate(fact.text, cleanedText));

  if (matchIdx >= 0) {
    const matched = existing[matchIdx];
    const nextText =
      cleanedText.length > matched.text.trim().length ? cleanedText : matched.text.trim();
    const nextCategory = incomingCategory ?? matched.category;
    const refreshed: PenpalFact = {
      id: matched.id,
      text: nextText,
      ...(nextCategory ? { category: nextCategory } : {}),
      learnedAt: matched.learnedAt,
      lastMentionedAt: safeNowIso,
      mentions: Math.max(1, Math.floor(matched.mentions || 1)) + 1,
      ...(matched.pinned ? { pinned: true } : {}),
    };

    const nextList = existing.map((item, idx) => (idx === matchIdx ? refreshed : item));
    return pruneDecayedFacts(nextList, safeNowMs);
  }

  const created: PenpalFact = {
    id: createFactId(cleanedText, safeNowMs),
    text: cleanedText,
    ...(incomingCategory ? { category: incomingCategory } : {}),
    learnedAt: safeNowIso,
    lastMentionedAt: safeNowIso,
    mentions: 1,
  };

  return pruneDecayedFacts([created, ...existing], safeNowMs);
}

export function togglePinPenpalFact(facts: PenpalFact[], factId: string): PenpalFact[] {
  const toggled: PenpalFact[] = facts.map((fact): PenpalFact => {
    if (fact.id !== factId) return fact;
    if (fact.pinned) {
      const { pinned: _removed, ...rest } = fact;
      return rest;
    }
    return { ...fact, pinned: true };
  });

  return [
    ...toggled.filter((fact) => Boolean(fact.pinned)),
    ...toggled.filter((fact) => !fact.pinned),
  ];
}

export function removePenpalFact(facts: PenpalFact[], factId: string): PenpalFact[] {
  return facts.filter((fact) => fact.id !== factId);
}

/**
 * Conflict-free merge of local and remote penpal fact lists:
 * deduplicates by `id` or normalized text, keeping latest `lastMentionedAt`,
 * max `mentions`, preserving `pinned`, and running `pruneDecayedFacts`.
 */
export function mergePenpalFactLists(
  local: PenpalFact[] = [],
  remote: PenpalFact[] = [],
  nowMs: number = Date.now(),
): PenpalFact[] {
  const merged: PenpalFact[] = [];

  for (const source of [local, remote]) {
    if (!Array.isArray(source)) continue;
    for (const fact of source) {
      if (!fact || typeof fact.text !== 'string') continue;
      const text = clampFactText(fact.text);
      if (!text) continue;
      const cleaned: PenpalFact = {
        id: fact.id || createFactId(text, parseTimestampMs(fact.learnedAt) ?? nowMs),
        text,
        ...(isValidPenpalFactCategory(fact.category) ? { category: fact.category } : {}),
        learnedAt: fact.learnedAt || fact.lastMentionedAt || new Date(nowMs).toISOString(),
        lastMentionedAt: fact.lastMentionedAt || fact.learnedAt || new Date(nowMs).toISOString(),
        mentions: Math.max(1, Math.floor(fact.mentions || 1)),
        ...(fact.pinned ? { pinned: true } : {}),
      };

      const normText = normalizeFactText(cleaned.text);
      const matchIdx = merged.findIndex(
        (existing) =>
          existing.id === cleaned.id || normalizeFactText(existing.text) === normText,
      );
      if (matchIdx >= 0) {
        merged[matchIdx] = mergeTwoFacts(merged[matchIdx], cleaned);
      } else {
        merged.push(cleaned);
      }
    }
  }

  return pruneDecayedFacts(merged, nowMs);
}

interface StarterFactSpec {
  fresh: { text: string; category: PenpalFactCategory };
  fading: { text: string; category: PenpalFactCategory };
}

const STARTER_FACTS_BY_LANGUAGE: Record<LanguageCode, StarterFactSpec> = {
  ja: {
    fresh: {
      text: 'Always grabs an iced pour-over coffee near Demachiyanagi after rain.',
      category: 'favorite',
    },
    fading: {
      text: 'Stops to watch herons along the Kamo River stepping stones on Sundays.',
      category: 'quirk',
    },
  },
  'ja-TYO': {
    fresh: {
      text: 'Carries a vintage 35mm film camera on Shimokitazawa side-street walks.',
      category: 'quirk',
    },
    fading: {
      text: 'Found a hidden vinyl-bar kissaten three minutes from Nakameguro Station.',
      category: 'recent',
    },
  },
  'ja-OSA': {
    fresh: {
      text: 'Knows the crispiest sauce-and-ponzu takoyaki stand tucked under Tenma Station.',
      category: 'favorite',
    },
    fading: {
      text: 'Laughed so hard at a Namba manzai show last Sunday he nearly dropped his tea.',
      category: 'recent',
    },
  },
  'ja-KYU': {
    fresh: {
      text: 'Brews fragrant Kyushu Yame green tea after sunny Ohori Park walks.',
      category: 'favorite',
    },
    fading: {
      text: 'Stopped by a Nakasu riverside yatai stall and ordered firm kaedama noodles.',
      category: 'recent',
    },
  },
  fr: {
    fresh: {
      text: 'Has a soft spot for warm praline rose brioche from Croix-Rousse.',
      category: 'favorite',
    },
    fading: {
      text: 'Knows a shortcut through three hidden traboules down to the Saône.',
      category: 'life',
    },
  },
  'zh-TW': {
    fresh: {
      text: 'Always orders oolong milk tea half-sugar with less ice (半糖微冰).',
      category: 'favorite',
    },
    fading: {
      text: 'Just found a late-night scallion pancake cart near Da’an Park.',
      category: 'recent',
    },
  },
  'zh-HEN': {
    fresh: {
      text: 'Never misses a steaming bowl of spicy beef soup (胡辣汤) before eight.',
      category: 'life',
    },
    fading: {
      text: 'Cycled past Lijing Gate in Luoyang Old Town to catch the peony lanterns.',
      category: 'recent',
    },
  },
  yue: {
    fresh: {
      text: 'Always asks for iced lemon tea with less sweetness (凍檸茶少甜) at lunch.',
      category: 'favorite',
    },
    fading: {
      text: 'Rides the Star Ferry across Victoria Harbour just to clear his head.',
      category: 'quirk',
    },
  },
  ko: {
    fresh: {
      text: 'Drinks iced americano (아아) even on freezing winter mornings in Yeonnam-dong.',
      category: 'quirk',
    },
    fading: {
      text: 'Found a quiet rooftop bakery overlooking Gyeongui Line Forest Park.',
      category: 'recent',
    },
  },
  es: {
    fresh: {
      text: 'Swears by corner tacos al pastor with extra charred pineapple after dusk.',
      category: 'favorite',
    },
    fading: {
      text: 'Turns Sunday lunch into a two-hour sobremesa over cinnamon café de olla.',
      category: 'life',
    },
  },
  de: {
    fresh: {
      text: 'Picks up a warm buttered pretzel from the corner Bäckerei every Saturday.',
      category: 'life',
    },
    fading: {
      text: 'Keeps a folded blanket by the door for unhurried Feierabend chats in Mauerpark.',
      category: 'quirk',
    },
  },
  'en-US': {
    fresh: {
      text: 'Orders a toasted everything bagel with scallion cream cheese at her corner bodega.',
      category: 'favorite',
    },
    fading: {
      text: 'Started jogging the Prospect Park loop before the Saturday farmers market.',
      category: 'recent',
    },
  },
  'en-GB': {
    fresh: {
      text: 'Insists the tea bag stays in a proper builder’s cuppa for three full minutes.',
      category: 'quirk',
    },
    fading: {
      text: 'Takes the Thames footpath past the Cutty Sark whenever London mist rolls in.',
      category: 'life',
    },
  },
  'en-CAJ': {
    fresh: {
      text: 'Drives out to Scott on Saturday mornings just for hot smoked boudin.',
      category: 'favorite',
    },
    fading: {
      text: 'Stirs his dark gumbo roux slow for forty minutes with zero shortcuts.',
      category: 'life',
    },
  },
  'en-TX': {
    fresh: {
      text: 'Gets in line early for oak-smoked brisket before the Austin noon rush.',
      category: 'life',
    },
    fading: {
      text: 'Keeps an old acoustic guitar on the porch for golden-hour Hill Country jams.',
      category: 'quirk',
    },
  },
  'en-VAL': {
    fresh: {
      text: 'Always spots the best hidden patio seat for iced oat matcha on Ventura Boulevard.',
      category: 'favorite',
    },
    fading: {
      text: 'Keeps rose-tinted sunglasses perched on her head even during overcast June Gloom mornings.',
      category: 'quirk',
    },
  },
  'zh-CL': {
    fresh: {
      text: 'Simmers fragrant Tang cake tea (團茶) by lantern light after evening rain.',
      category: 'life',
    },
    fading: {
      text: 'Keeps a worn bamboo brush ready whenever a fresh line of verse strikes.',
      category: 'quirk',
    },
  },
  'zh-LM': {
    fresh: {
      text: 'Always saves the crispiest cumin lamb skewers for regulars who show up late.',
      category: 'favorite',
    },
    fading: {
      text: 'Talks tough over the charcoal grill, yet slips extra flatbread onto your plate.',
      category: 'quirk',
    },
  },
  'zh-DJ': {
    fresh: {
      text: 'Insists the sunlit Sanlitun café window seat is his by law of heaven and earth solely because he wore his burgundy trench coat.',
      category: 'quirk',
    },
    fading: {
      text: 'Ate your last Beijing hutong soup dumpling "to save you calories" and demanded a 3-minute dossier on missing chili oil.',
      category: 'recent',
    },
  },
  'en-STR': {
    fresh: {
      text: 'Knows the exact corner taco truck that parks by the barbershop after nine.',
      category: 'favorite',
    },
    fading: {
      text: 'Spends Sunday afternoons polishing his ride and trading classic West Coast vinyl.',
      category: 'life',
    },
  },
  'en-MOB': {
    fresh: {
      text: 'Judges every Little Italy espresso bar by whether the cannoli box is tied with string.',
      category: 'quirk',
    },
    fading: {
      text: 'Starts simmering Sunday gravy at dawn and never rushes the meatballs.',
      category: 'favorite',
    },
  },
};

/**
 * Returns 2 culturally grounded starter facts per language (1 fresh today + 1 gently fading
 * ~16 days ago) so offline sample previews showcase both Fresh and Fading memories right away.
 */
export function getStarterPenpalFacts(
  language: LanguageCode,
  nowIso: string = new Date().toISOString(),
): PenpalFact[] {
  const parsedNow = parseTimestampMs(nowIso);
  const safeNowMs = parsedNow ?? Date.now();
  const freshIso = parsedNow !== null ? nowIso : new Date(safeNowMs).toISOString();
  const fadingIso = new Date(safeNowMs - 16 * MS_PER_DAY).toISOString();
  const spec = STARTER_FACTS_BY_LANGUAGE[language] ?? STARTER_FACTS_BY_LANGUAGE.ja;

  return [
    {
      id: `starter_${language}_1`,
      text: spec.fresh.text,
      category: spec.fresh.category,
      learnedAt: freshIso,
      lastMentionedAt: freshIso,
      mentions: 1,
    },
    {
      id: `starter_${language}_2`,
      text: spec.fading.text,
      category: spec.fading.category,
      learnedAt: fadingIso,
      lastMentionedAt: fadingIso,
      mentions: 1,
    },
  ];
}
