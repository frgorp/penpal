import type { LocalContextSnapshot } from '@/types/penpal';

export const LOCAL_CONTEXT_TTL_MS = 4 * 60 * 60 * 1000;
export const MAX_LOCAL_HEADLINES = 3;

const MAX_HEADLINE_LENGTH = 110;
const MAX_CLOCK_DRIFT_MS = 5 * 60 * 1000;

const GRIM_OR_VIOLENT_HEADLINE_REGEX =
  /\b(?:homicides?|murders?|murdered|manslaughter|shootings?|shot\s+dead|gunfire|gunman|gunmen|stabbings?|stabbed|assaults?|assaulted|rape|raped|kidnap(?:ped|ping)?|abduct(?:ed|ion)|hostages?|arson|robbery|robberies|carjacking|terror(?:ism|ist|ists)?|bombings?|explosions?|massacres?|slaughter|executions?|beheading|torture|trafficking|abuse|abused|domestic\s+violence|hate\s+crime|gang\s+violence|fatal(?:ity|ities)?|dead|deaths?|died|dies|dying|killed|killings?|suicides?|overdoses?|obituar(?:y|ies)|funerals?|morgues?|corpses?|bod(?:y|ies)\s+found|casualt(?:y|ies)|drown(?:ed|ing)|arrests?|arrested|indictments?|indicted|charged\s+with|convicted|sentenced|prisons?|jails?|inmates?|felon(?:y|ies)|fugitives?|manhunts?|suspects?|war|airstrikes?|missiles?|genocide|famine|deadly\s+crash|fatal\s+crash|plane\s+crash|crash\s+kills|wildfire\s+deaths|earthquake\s+kills)\b/i;

/**
 * Rounds a geographic coordinate to 1 decimal place (~11 km city-level accuracy only)
 * so exact home/street locations are never persisted or transmitted.
 */
export function roundCoarseCoordinate(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Maps an Open-Meteo WMO weather interpretation code (0–99) to a natural everyday phrase.
 */
export function describeWmoWeatherCode(code: number): string {
  if (!Number.isFinite(code)) {
    return 'mild weather';
  }
  const normalized = Math.round(code);
  switch (normalized) {
    case 0:
      return 'clear skies';
    case 1:
      return 'mostly clear';
    case 2:
      return 'partly cloudy';
    case 3:
      return 'overcast';
    case 45:
    case 48:
      return 'foggy';
    case 51:
    case 53:
      return 'light drizzle';
    case 55:
      return 'drizzle';
    case 56:
    case 57:
      return 'freezing drizzle';
    case 61:
      return 'light rain';
    case 63:
    case 65:
      return 'rainy';
    case 66:
    case 67:
      return 'freezing rain';
    case 71:
      return 'light snow';
    case 73:
    case 75:
    case 77:
      return 'snowy';
    case 80:
    case 81:
      return 'rain showers';
    case 82:
      return 'heavy showers';
    case 85:
    case 86:
      return 'snow showers';
    case 95:
    case 96:
    case 99:
      return 'thunderstorms';
    default:
      if (normalized >= 95) return 'thunderstorms';
      if (normalized >= 85) return 'snow showers';
      if (normalized >= 80) return 'rain showers';
      if (normalized >= 71) return 'snowy';
      if (normalized >= 61) return 'rainy';
      if (normalized >= 51) return 'light drizzle';
      if (normalized >= 45) return 'foggy';
      if (normalized >= 1) return 'partly cloudy';
      return 'clear skies';
  }
}

export function formatLocalTimeOfDay(
  date: Date = new Date(),
): 'morning' | 'afternoon' | 'evening' | 'late night' {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'late night';
}

function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:#x([0-9a-fA-F]+)|#(\d+)|(amp|apos|quot|lt|gt|nbsp));/gi,
    (match, hex: string | undefined, dec: string | undefined, named: string | undefined) => {
      if (hex) {
        const code = Number.parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      if (dec) {
        const code = Number.parseInt(dec, 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      switch (named?.toLowerCase()) {
        case 'amp':
          return '&';
        case 'apos':
          return "'";
        case 'quot':
          return '"';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'nbsp':
          return ' ';
        default:
          return match;
      }
    },
  );
}

function stripTrailingPublisher(title: string): string {
  const trimmed = title.trim();
  const lastDashIdx = trimmed.lastIndexOf(' - ');
  if (lastDashIdx <= 0) {
    return trimmed;
  }
  const headlinePart = trimmed.slice(0, lastDashIdx).trim();
  const sourcePart = trimmed.slice(lastDashIdx + 3).trim();
  if (headlinePart.length >= 6 && sourcePart.length > 0 && sourcePart.length <= 64) {
    return headlinePart;
  }
  return trimmed;
}

/**
 * Extracts clean headline strings from Google News RSS XML (`<item><title>...</title>`),
 * unwrapping CDATA, decoding HTML entities, and stripping trailing `" - Source Name"`.
 */
export function parseGoogleNewsRssXml(xml: string, maxItems = 8): string[] {
  if (typeof xml !== 'string' || !xml.trim() || maxItems <= 0) {
    return [];
  }

  const results: string[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let itemMatch: RegExpExecArray | null;

  while ((itemMatch = itemRegex.exec(xml)) !== null) {
    const itemBody = itemMatch[1];
    const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(itemBody);
    if (!titleMatch) {
      continue;
    }

    let rawTitle = titleMatch[1].trim();
    const cdataMatch = /^<!\[CDATA\[([\s\S]*?)\]\]>$/i.exec(rawTitle);
    if (cdataMatch) {
      rawTitle = cdataMatch[1];
    }

    // Decode entities (twice only if double-encoded like `&amp;#39;`)
    const decoded = decodeHtmlEntities(decodeHtmlEntities(rawTitle));
    const withoutTags = decoded.replace(/<[^>]+>/g, ' ');
    const collapsed = withoutTags.replace(/\s+/g, ' ').trim();
    const cleaned = stripTrailingPublisher(collapsed).trim();

    if (cleaned.length > 0) {
      results.push(cleaned);
      if (results.length >= maxItems) {
        break;
      }
    }
  }

  return results;
}

function normalizeHeadlineKey(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+/g, ' ')
    .trim();
}

function clampHeadline(title: string): string {
  const collapsed = title.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= MAX_HEADLINE_LENGTH) {
    return collapsed;
  }
  const sliced = collapsed.slice(0, MAX_HEADLINE_LENGTH - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace >= 60 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.trimEnd()}…`;
}

/**
 * Filters out grim, violent, or distressing headlines, deduplicates normalized titles,
 * clamps each headline to `<= 110` characters, and caps the result at `maxItems`.
 */
export function filterConversationFriendlyHeadlines(
  headlines: string[],
  maxItems = MAX_LOCAL_HEADLINES,
): string[] {
  if (!Array.isArray(headlines) || maxItems <= 0) {
    return [];
  }

  const seen = new Set<string>();
  const filtered: string[] = [];

  for (const entry of headlines) {
    if (typeof entry !== 'string') continue;
    const collapsed = entry.replace(/\s+/g, ' ').trim();
    if (!collapsed) continue;
    if (GRIM_OR_VIOLENT_HEADLINE_REGEX.test(collapsed)) {
      continue;
    }

    const clamped = clampHeadline(collapsed);
    const key = normalizeHeadlineKey(clamped);
    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);
    filtered.push(clamped);
    if (filtered.length >= maxItems) {
      break;
    }
  }

  return filtered;
}

function normalizePlaceToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function matchesExpectedManualCity(
  snapshot: LocalContextSnapshot,
  expectedManualCity: string,
): boolean {
  const normalizedExpected = normalizePlaceToken(expectedManualCity);
  if (!normalizedExpected) {
    return true;
  }

  const normalizedCity = normalizePlaceToken(snapshot.city);
  if (!normalizedCity) {
    return false;
  }

  if (normalizedCity === normalizedExpected) {
    return true;
  }

  const expectedParts = normalizedExpected
    .split(',')
    .map((part) => normalizePlaceToken(part))
    .filter(Boolean);

  if (expectedParts.length === 0) {
    return true;
  }

  if (expectedParts[0] !== normalizedCity) {
    return false;
  }

  if (expectedParts.length === 1) {
    return true;
  }

  const qualifiers = [snapshot.region, snapshot.country, snapshot.countryCode]
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map(normalizePlaceToken);

  if (qualifiers.length === 0) {
    return false;
  }

  return expectedParts.slice(1).every((part) =>
    qualifiers.some(
      (q) =>
        q === part ||
        q.startsWith(part) ||
        part.startsWith(q) ||
        (part.length === 2 && q.length > 2 && q.startsWith(part[0])),
    ),
  );
}

/**
 * Checks whether a cached `LocalContextSnapshot` has a valid city, is within the 4-hour TTL,
 * and (when `expectedManualCity` is provided) matches that manual city.
 */
export function isLocalContextFresh(
  snapshot: LocalContextSnapshot | null | undefined,
  options?: { expectedManualCity?: string; nowMs?: number },
): boolean {
  if (!snapshot || typeof snapshot.city !== 'string' || !snapshot.city.trim()) {
    return false;
  }

  if (typeof snapshot.fetchedAt !== 'string' || !snapshot.fetchedAt.trim()) {
    return false;
  }

  const fetchedMs = Date.parse(snapshot.fetchedAt);
  if (!Number.isFinite(fetchedMs)) {
    return false;
  }

  const nowMs = options?.nowMs ?? Date.now();
  const ageMs = nowMs - fetchedMs;
  if (ageMs < -MAX_CLOCK_DRIFT_MS || ageMs >= LOCAL_CONTEXT_TTL_MS) {
    return false;
  }

  const expectedManualCity = options?.expectedManualCity?.trim();
  if (expectedManualCity) {
    if (snapshot.source !== 'manual') {
      return false;
    }
    if (!matchesExpectedManualCity(snapshot, expectedManualCity)) {
      return false;
    }
  }

  return true;
}

/**
 * Formats a `LocalContextSnapshot` into a concise 2–3 line prompt block for Gemini.
 */
export function formatLocalContextForPrompt(
  snapshot: LocalContextSnapshot | null | undefined,
  now: Date = new Date(),
): string | null {
  if (!snapshot || typeof snapshot.city !== 'string' || !snapshot.city.trim()) {
    return null;
  }

  const city = snapshot.city.trim();
  const region = snapshot.region?.trim();
  const countryLabel = snapshot.countryCode?.trim().toUpperCase() || snapshot.country?.trim();

  const locationParts: string[] = [city];
  if (region && region.toLowerCase() !== city.toLowerCase()) {
    locationParts.push(region);
  }
  if (
    countryLabel &&
    countryLabel.toLowerCase() !== city.toLowerCase() &&
    countryLabel.toLowerCase() !== region?.toLowerCase()
  ) {
    locationParts.push(countryLabel);
  }

  const lines: string[] = [
    `Location: ${locationParts.join(', ')} (${formatLocalTimeOfDay(now)})`,
  ];

  const weather = snapshot.weatherSummary?.trim();
  if (weather) {
    lines.push(`Local weather: ${weather}`);
  }

  const cleanHeadlines = filterConversationFriendlyHeadlines(
    snapshot.headlines ?? [],
    MAX_LOCAL_HEADLINES,
  );
  if (cleanHeadlines.length > 0) {
    lines.push(`Local topics: ${cleanHeadlines.join('; ')}`);
  }

  return lines.join('\n');
}
