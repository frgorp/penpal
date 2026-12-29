import type { LocalContextSnapshot } from '@/types/penpal';
import {
  describeWmoWeatherCode,
  filterConversationFriendlyHeadlines,
  isLocalContextFresh,
  MAX_LOCAL_HEADLINES,
  parseGoogleNewsRssXml,
  roundCoarseCoordinate,
} from '@/utils/localContextHelpers';
import { ACTIVE_DEFAULT_CHAT_MODEL, migrateChatModel } from '@/utils/syncMerge';

export const LOCAL_CONTEXT_STORAGE_KEY = 'penpal:local_context:v1';

const GEOCODE_TIMEOUT_MS = 8_000;
const WEATHER_TIMEOUT_MS = 8_000;
const RSS_TIMEOUT_MS = 8_000;
const GEMINI_HEADLINES_TIMEOUT_MS = 12_000;
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export type LocalContextErrorReason =
  | 'permission_denied'
  | 'unavailable'
  | 'timeout'
  | 'network';

export interface ResolvedCityLocation {
  city: string;
  region?: string;
  country?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
}

export type GeolocationResolveResult =
  | { ok: true; location: ResolvedCityLocation }
  | { ok: false; reason: LocalContextErrorReason };

interface LocalContextStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

let storagePromise: Promise<LocalContextStorage | null> | null = null;

async function getLocalContextStorage(): Promise<LocalContextStorage | null> {
  if (!storagePromise) {
    storagePromise = import('@react-native-async-storage/async-storage')
      .then((mod) => {
        const candidate = (mod?.default ?? mod) as Partial<LocalContextStorage> | undefined;
        if (
          candidate &&
          typeof candidate.getItem === 'function' &&
          typeof candidate.setItem === 'function' &&
          typeof candidate.removeItem === 'function'
        ) {
          return candidate as LocalContextStorage;
        }
        return null;
      })
      .catch(() => null);
  }
  return storagePromise;
}

async function isWebPlatform(): Promise<boolean> {
  try {
    const rn = await import('react-native');
    if (rn?.Platform?.OS) {
      return rn.Platform.OS === 'web';
    }
  } catch {
    // Pure Node runtime (e.g. unit tests) where react-native is not loadable.
  }
  if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
    return false;
  }
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function isAbortLikeError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return err.name === 'AbortError' || err.name === 'TimeoutError';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number,
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          try {
            controller.abort();
          } catch {
            // Ignore abort cleanup errors.
          }
        }, timeoutMs)
      : null;

  try {
    return await fetch(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

function sanitizeCachedSnapshot(raw: unknown): LocalContextSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const city = typeof record.city === 'string' ? record.city.trim() : '';
  const fetchedAt = typeof record.fetchedAt === 'string' ? record.fetchedAt.trim() : '';
  const source = record.source === 'gps' || record.source === 'manual' ? record.source : null;
  if (!city || !fetchedAt || !source) {
    return null;
  }

  const headlines = Array.isArray(record.headlines)
    ? record.headlines
        .filter((h): h is string => typeof h === 'string' && h.trim().length > 0)
        .map((h) => h.trim())
        .slice(0, MAX_LOCAL_HEADLINES)
    : [];

  return {
    city,
    ...(typeof record.region === 'string' && record.region.trim()
      ? { region: record.region.trim() }
      : {}),
    ...(typeof record.country === 'string' && record.country.trim()
      ? { country: record.country.trim() }
      : {}),
    ...(typeof record.countryCode === 'string' && record.countryCode.trim()
      ? { countryCode: record.countryCode.trim().toUpperCase() }
      : {}),
    ...(typeof record.latitude === 'number' && Number.isFinite(record.latitude)
      ? { latitude: roundCoarseCoordinate(record.latitude) }
      : {}),
    ...(typeof record.longitude === 'number' && Number.isFinite(record.longitude)
      ? { longitude: roundCoarseCoordinate(record.longitude) }
      : {}),
    ...(typeof record.weatherSummary === 'string' && record.weatherSummary.trim()
      ? { weatherSummary: record.weatherSummary.trim() }
      : {}),
    headlines,
    source,
    fetchedAt,
  };
}

export async function loadCachedLocalContext(): Promise<LocalContextSnapshot | null> {
  try {
    const storage = await getLocalContextStorage();
    if (!storage) return null;
    const raw = await storage.getItem(LOCAL_CONTEXT_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeCachedSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function saveCachedLocalContext(snapshot: LocalContextSnapshot): Promise<void> {
  try {
    const storage = await getLocalContextStorage();
    if (!storage) return;
    await storage.setItem(LOCAL_CONTEXT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Best-effort cache write.
  }
}

export async function clearCachedLocalContext(): Promise<void> {
  try {
    const storage = await getLocalContextStorage();
    if (!storage) return;
    await storage.removeItem(LOCAL_CONTEXT_STORAGE_KEY);
  } catch {
    // Best-effort cache clear.
  }
}

interface BigDataCloudReverseGeocodeResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
  countryCode?: string;
}

async function reverseGeocodeViaBigDataCloud(
  coarseLat: number,
  coarseLon: number,
): Promise<GeolocationResolveResult> {
  const url =
    `https://api.bigdatacloud.net/data/reverse-geocode-client` +
    `?latitude=${encodeURIComponent(String(coarseLat))}` +
    `&longitude=${encodeURIComponent(String(coarseLon))}` +
    `&localityLanguage=en`;

  try {
    const response = await fetchWithTimeout(url, undefined, GEOCODE_TIMEOUT_MS);
    if (!response.ok) {
      return { ok: false, reason: 'network' };
    }
    const data = (await response.json().catch(() => null)) as
      | BigDataCloudReverseGeocodeResponse
      | null;
    if (!data) {
      return { ok: false, reason: 'unavailable' };
    }

    const city = (data.city || data.locality || data.principalSubdivision || '').trim();
    if (!city) {
      return { ok: false, reason: 'unavailable' };
    }

    const region = data.principalSubdivision?.trim() || undefined;
    const country = data.countryName?.trim() || undefined;
    const countryCode = data.countryCode?.trim()
      ? data.countryCode.trim().toUpperCase()
      : undefined;

    return {
      ok: true,
      location: {
        city,
        ...(region ? { region } : {}),
        ...(country ? { country } : {}),
        ...(countryCode ? { countryCode } : {}),
        latitude: coarseLat,
        longitude: coarseLon,
      },
    };
  } catch (err) {
    return {
      ok: false,
      reason: isAbortLikeError(err) ? 'timeout' : 'network',
    };
  }
}

function getWebBrowserCoordinates(): Promise<
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: LocalContextErrorReason }
> {
  return new Promise((resolve) => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.geolocation ||
      typeof navigator.geolocation.getCurrentPosition !== 'function'
    ) {
      resolve({ ok: false, reason: 'unavailable' });
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position?.coords?.latitude;
          const lon = position?.coords?.longitude;
          if (typeof lat !== 'number' || typeof lon !== 'number') {
            resolve({ ok: false, reason: 'unavailable' });
            return;
          }
          resolve({
            ok: true,
            latitude: roundCoarseCoordinate(lat),
            longitude: roundCoarseCoordinate(lon),
          });
        },
        (error) => {
          const code = typeof error?.code === 'number' ? error.code : 2;
          if (code === 1) {
            resolve({ ok: false, reason: 'permission_denied' });
          } else if (code === 3) {
            resolve({ ok: false, reason: 'timeout' });
          } else {
            resolve({ ok: false, reason: 'unavailable' });
          }
        },
        {
          enableHighAccuracy: false,
          timeout: GEOCODE_TIMEOUT_MS,
          maximumAge: 600_000,
        },
      );
    } catch {
      resolve({ ok: false, reason: 'unavailable' });
    }
  });
}

function withPromiseTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('Location lookup timed out.');
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Resolves the user's approximate city using coarse geolocation only (~11 km rounded coordinates).
 * Strictly opt-in: never throws and never retains or transmits exact street-level coordinates.
 */
export async function resolveCityFromGeolocation(): Promise<GeolocationResolveResult> {
  try {
    if (await isWebPlatform()) {
      const coords = await getWebBrowserCoordinates();
      if (!coords.ok) {
        return coords;
      }
      return reverseGeocodeViaBigDataCloud(coords.latitude, coords.longitude);
    }

    const Location = await import('expo-location').catch(() => null);
    if (!Location) {
      return { ok: false, reason: 'unavailable' };
    }

    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      return { ok: false, reason: 'permission_denied' };
    }

    let position;
    try {
      position = await withPromiseTimeout(
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Low,
        }),
        GEOCODE_TIMEOUT_MS + 2_000,
      );
    } catch (err) {
      return {
        ok: false,
        reason: isAbortLikeError(err) ? 'timeout' : 'unavailable',
      };
    }

    const coarseLat = roundCoarseCoordinate(position.coords.latitude);
    const coarseLon = roundCoarseCoordinate(position.coords.longitude);

    try {
      const places = await withPromiseTimeout(
        Location.reverseGeocodeAsync({
          latitude: coarseLat,
          longitude: coarseLon,
        }),
        GEOCODE_TIMEOUT_MS,
      );
      const first = Array.isArray(places) ? places[0] : undefined;
      const city = (
        first?.city ||
        first?.subregion ||
        first?.district ||
        first?.region ||
        ''
      ).trim();

      if (city) {
        const region = first?.region?.trim() || undefined;
        const country = first?.country?.trim() || undefined;
        const countryCode = first?.isoCountryCode?.trim()
          ? first.isoCountryCode.trim().toUpperCase()
          : undefined;

        return {
          ok: true,
          location: {
            city,
            ...(region ? { region } : {}),
            ...(country ? { country } : {}),
            ...(countryCode ? { countryCode } : {}),
            latitude: coarseLat,
            longitude: coarseLon,
          },
        };
      }
    } catch {
      // Fall through to keyless BigDataCloud reverse geocoding using already-rounded coords.
    }

    return reverseGeocodeViaBigDataCloud(coarseLat, coarseLon);
  } catch (err) {
    return {
      ok: false,
      reason: isAbortLikeError(err) ? 'timeout' : 'unavailable',
    };
  }
}

interface OpenMeteoGeocodeResultItem {
  name?: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
}

interface OpenMeteoGeocodeResponse {
  results?: OpenMeteoGeocodeResultItem[];
}

function toResolvedCity(item: OpenMeteoGeocodeResultItem): ResolvedCityLocation | null {
  const city = item.name?.trim() || '';
  if (!city) return null;
  const region = item.admin1?.trim() || undefined;
  const country = item.country?.trim() || undefined;
  const countryCode = item.country_code?.trim()
    ? item.country_code.trim().toUpperCase()
    : undefined;
  const latitude =
    typeof item.latitude === 'number' && Number.isFinite(item.latitude)
      ? roundCoarseCoordinate(item.latitude)
      : undefined;
  const longitude =
    typeof item.longitude === 'number' && Number.isFinite(item.longitude)
      ? roundCoarseCoordinate(item.longitude)
      : undefined;

  return {
    city,
    ...(region ? { region } : {}),
    ...(country ? { country } : {}),
    ...(countryCode ? { countryCode } : {}),
    ...(typeof latitude === 'number' ? { latitude } : {}),
    ...(typeof longitude === 'number' ? { longitude } : {}),
  };
}

/**
 * Resolves a manually entered city string via the free keyless Open-Meteo Geocoding API,
 * falling back cleanly to `{ city: trimmed }` if offline or unrecognized.
 */
export async function resolveManualCity(
  cityQuery: string,
): Promise<ResolvedCityLocation | null> {
  const trimmed = cityQuery.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const directUrl =
      `https://geocoding-api.open-meteo.com/v1/search` +
      `?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`;
    const response = await fetchWithTimeout(directUrl, undefined, GEOCODE_TIMEOUT_MS);
    if (response.ok) {
      const data = (await response.json().catch(() => null)) as OpenMeteoGeocodeResponse | null;
      const first = data?.results?.[0];
      const resolved = first ? toResolvedCity(first) : null;
      if (resolved) {
        return resolved;
      }
    }

    // If the user typed "Seattle, WA" or "Kyoto, Japan", retry on the primary city name and match qualifier.
    if (trimmed.includes(',')) {
      const parts = trimmed
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const primaryName = parts[0];
      const qualifiers = parts.slice(1).map((q) => q.toLowerCase());
      if (primaryName) {
        const retryUrl =
          `https://geocoding-api.open-meteo.com/v1/search` +
          `?name=${encodeURIComponent(primaryName)}&count=5&language=en&format=json`;
        const retryResp = await fetchWithTimeout(retryUrl, undefined, GEOCODE_TIMEOUT_MS);
        if (retryResp.ok) {
          const retryData = (await retryResp.json().catch(() => null)) as
            | OpenMeteoGeocodeResponse
            | null;
          const candidates = retryData?.results ?? [];
          if (candidates.length > 0) {
            const matched =
              candidates.find((item) => {
                const haystack = [item.admin1, item.country, item.country_code]
                  .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                  .map((v) => v.trim().toLowerCase());
                return qualifiers.every((q) =>
                  haystack.some((h) => h === q || h.startsWith(q)),
                );
              }) ?? candidates[0];
            const resolved = toResolvedCity(matched);
            if (resolved) {
              return resolved;
            }
          }
        }
      }
    }
  } catch {
    // Offline or timeout — fall back cleanly below.
  }

  return { city: trimmed };
}

interface OpenMeteoForecastResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
}

/**
 * Fetches current weather from keyless Open-Meteo using coarse rounded coordinates.
 * Returns a natural string like `"14°C, partly cloudy"` or `undefined` safely on error.
 */
export async function fetchLocalWeather(
  latitude: number,
  longitude: number,
): Promise<string | undefined> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return undefined;
  }

  const coarseLat = roundCoarseCoordinate(latitude);
  const coarseLon = roundCoarseCoordinate(longitude);
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(String(coarseLat))}` +
    `&longitude=${encodeURIComponent(String(coarseLon))}` +
    `&current=temperature_2m,weather_code&timezone=auto`;

  try {
    const response = await fetchWithTimeout(url, undefined, WEATHER_TIMEOUT_MS);
    if (!response.ok) {
      return undefined;
    }
    const data = (await response.json().catch(() => null)) as OpenMeteoForecastResponse | null;
    const temp = data?.current?.temperature_2m;
    const code = data?.current?.weather_code;

    const hasTemp = typeof temp === 'number' && Number.isFinite(temp);
    const hasCode = typeof code === 'number' && Number.isFinite(code);

    if (hasTemp && hasCode) {
      return `${Math.round(temp)}°C, ${describeWmoWeatherCode(code)}`;
    }
    if (hasTemp) {
      return `${Math.round(temp)}°C`;
    }
    if (hasCode) {
      return describeWmoWeatherCode(code);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

interface GeminiHeadlinesResponse {
  candidates?: {
    content?: {
      parts?: {
        text?: string;
      }[];
    };
  }[];
}

async function fetchLocalHeadlinesViaGemini(params: {
  city: string;
  region?: string;
  countryCode?: string;
  apiKey: string;
  chatModel?: string;
}): Promise<string[]> {
  const model = migrateChatModel(params.chatModel || ACTIVE_DEFAULT_CHAT_MODEL);
  const locationParts = [params.city.trim()];
  if (params.region?.trim() && params.region.trim().toLowerCase() !== params.city.trim().toLowerCase()) {
    locationParts.push(params.region.trim());
  }
  if (params.countryCode?.trim()) {
    locationParts.push(params.countryCode.trim().toUpperCase());
  }
  const locationLabel = locationParts.join(', ');

  const endpoint =
    `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent` +
    `?key=${encodeURIComponent(params.apiKey.trim())}`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text:
              `List 3 brief, upbeat, conversation-friendly local news, festival, food, community, ` +
              `or seasonal event headlines happening around ${locationLabel}. ` +
              `Avoid crime, violence, disasters, or grim topics. ` +
              `Return ONLY 3 plain lines (one concise headline per line, no bullets, numbering, or links).`,
          },
        ],
      },
    ],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 256,
    },
  };

  try {
    const response = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      GEMINI_HEADLINES_TIMEOUT_MS,
    );
    if (!response.ok) {
      return [];
    }

    const data = (await response.json().catch(() => null)) as GeminiHeadlinesResponse | null;
    const rawText = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('\n')
      .trim();

    if (!rawText) {
      return [];
    }

    const candidateLines = rawText
      .split(/\r?\n/)
      .map((line) =>
        line
          .replace(/^[\s•\-–—*]+\s*/, '')
          .replace(/^\d+[.)]\s*/, '')
          .replace(/\*\*/g, '')
          .replace(/^["“]|["”]$/g, '')
          .trim(),
      )
      .filter((line) => line.length >= 6);

    return filterConversationFriendlyHeadlines(candidateLines, MAX_LOCAL_HEADLINES);
  } catch {
    return [];
  }
}

export interface FetchLocalHeadlinesParams {
  city: string;
  region?: string;
  countryCode?: string;
  apiKey?: string;
  chatModel?: string;
  quotaSaverMode?: boolean;
}

/**
 * Fetches up to 3 conversation-friendly local headlines:
 * - On native (iOS/Android): free Google News RSS ($0 API cost).
 * - On Web (or if RSS returns empty): single compact Gemini `google_search` call when an API key
 *   is configured and `quotaSaverMode` is off; otherwise returns `[]`.
 */
export async function fetchLocalHeadlines(
  params: FetchLocalHeadlinesParams,
): Promise<string[]> {
  const city = params.city.trim();
  if (!city) {
    return [];
  }

  const web = await isWebPlatform();

  if (!web) {
    const cc =
      (params.countryCode?.trim() || 'US')
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 2) || 'US';
    const rssUrl =
      `https://news.google.com/rss/search` +
      `?q=${encodeURIComponent(city)}` +
      `&hl=en-US&gl=${cc}&ceid=${cc}:en`;

    try {
      const response = await fetchWithTimeout(rssUrl, undefined, RSS_TIMEOUT_MS);
      if (response.ok) {
        const xml = await response.text();
        const parsed = parseGoogleNewsRssXml(xml, 10);
        const filtered = filterConversationFriendlyHeadlines(parsed, MAX_LOCAL_HEADLINES);
        if (filtered.length > 0) {
          return filtered;
        }
      }
    } catch {
      // Fall through to optional Gemini fallback below.
    }
  }

  if (params.apiKey?.trim() && !params.quotaSaverMode) {
    return fetchLocalHeadlinesViaGemini({
      city,
      region: params.region,
      countryCode: params.countryCode,
      apiKey: params.apiKey,
      chatModel: params.chatModel,
    });
  }

  return [];
}

export interface RefreshLocalContextParams {
  manualCity?: string;
  useGps?: boolean;
  force?: boolean;
  apiKey?: string;
  chatModel?: string;
  quotaSaverMode?: boolean;
}

export interface RefreshLocalContextResult {
  snapshot: LocalContextSnapshot | null;
  errorReason?: LocalContextErrorReason;
}

/**
 * Refreshes (or returns cached 4-hour) local context for the learner's city.
 * Resolves city, fetches local weather and upbeat local headlines in parallel, persists, and returns cleanly.
 */
export async function refreshLocalContext(
  params: RefreshLocalContextParams,
): Promise<RefreshLocalContextResult> {
  const trimmedManualCity = params.manualCity?.trim() || '';

  if (!params.force) {
    const cached = await loadCachedLocalContext();
    if (trimmedManualCity) {
      if (isLocalContextFresh(cached, { expectedManualCity: trimmedManualCity })) {
        return { snapshot: cached };
      }
    } else if (params.useGps) {
      if (cached && cached.source === 'gps' && isLocalContextFresh(cached)) {
        return { snapshot: cached };
      }
    } else if (isLocalContextFresh(cached)) {
      return { snapshot: cached };
    }
  }

  let location: ResolvedCityLocation | null = null;
  let source: 'gps' | 'manual';

  if (trimmedManualCity) {
    source = 'manual';
    location = await resolveManualCity(trimmedManualCity);
    if (!location) {
      return { snapshot: null, errorReason: 'unavailable' };
    }
  } else if (params.useGps) {
    source = 'gps';
    const geo = await resolveCityFromGeolocation();
    if (!geo.ok) {
      return { snapshot: null, errorReason: geo.reason };
    }
    location = geo.location;
  } else {
    return { snapshot: null };
  }

  const [weatherSummary, headlines] = await Promise.all([
    typeof location.latitude === 'number' && typeof location.longitude === 'number'
      ? fetchLocalWeather(location.latitude, location.longitude)
      : Promise.resolve(undefined),
    fetchLocalHeadlines({
      city: location.city,
      region: location.region,
      countryCode: location.countryCode,
      apiKey: params.apiKey,
      chatModel: params.chatModel,
      quotaSaverMode: params.quotaSaverMode,
    }),
  ]);

  const snapshot: LocalContextSnapshot = {
    city: location.city,
    ...(location.region ? { region: location.region } : {}),
    ...(location.country ? { country: location.country } : {}),
    ...(location.countryCode ? { countryCode: location.countryCode } : {}),
    ...(typeof location.latitude === 'number'
      ? { latitude: roundCoarseCoordinate(location.latitude) }
      : {}),
    ...(typeof location.longitude === 'number'
      ? { longitude: roundCoarseCoordinate(location.longitude) }
      : {}),
    ...(weatherSummary ? { weatherSummary } : {}),
    headlines,
    source,
    fetchedAt: new Date().toISOString(),
  };

  await saveCachedLocalContext(snapshot);
  return { snapshot };
}
