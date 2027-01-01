/**
 * Web cookie storage for a tester's shared Gemini API key retrieved after Google sign-in.
 *
 * Pure helpers (`parseGeminiKeyFromCookieString`, `buildGeminiKeyCookieHeader`,
 * `buildClearGeminiKeyCookieHeader`) are 100% Node-importable and unit-tested.
 * Browser wrappers safely no-op on native platforms / SSR where `document` is undefined.
 */

export const WEB_GEMINI_KEY_COOKIE_NAME = 'penpal_gemini_key';
export const WEB_GEMINI_KEY_COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface GeminiKeyCookieOptions {
  secure?: boolean;
  maxAgeSeconds?: number;
}

/**
 * Extracts and URL-decodes `penpal_gemini_key` from a `document.cookie` string.
 * Returns `''` when absent, empty, or malformed.
 */
export function parseGeminiKeyFromCookieString(cookieString: string): string {
  if (!cookieString || typeof cookieString !== 'string') {
    return '';
  }

  const pairs = cookieString.split(';');
  for (const rawPair of pairs) {
    const eqIndex = rawPair.indexOf('=');
    if (eqIndex <= 0) continue;

    const name = rawPair.slice(0, eqIndex).trim();
    if (name !== WEB_GEMINI_KEY_COOKIE_NAME) continue;

    const rawValue = rawPair.slice(eqIndex + 1).trim();
    if (!rawValue) return '';

    try {
      return decodeURIComponent(rawValue).trim();
    } catch {
      return '';
    }
  }

  return '';
}

/**
 * Builds a `Set-Cookie` / `document.cookie` assignment string for `penpal_gemini_key`.
 */
export function buildGeminiKeyCookieHeader(
  apiKey: string,
  options?: GeminiKeyCookieOptions,
): string {
  const trimmed = apiKey.trim();
  const rawMaxAge = options?.maxAgeSeconds ?? WEB_GEMINI_KEY_COOKIE_MAX_AGE_SECONDS;
  const maxAge = Number.isFinite(rawMaxAge)
    ? Math.max(0, Math.floor(rawMaxAge))
    : WEB_GEMINI_KEY_COOKIE_MAX_AGE_SECONDS;

  const parts = [
    `${WEB_GEMINI_KEY_COOKIE_NAME}=${encodeURIComponent(trimmed)}`,
    'Path=/',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
  ];

  if (options?.secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}

/**
 * Builds a `document.cookie` expiration string that clears `penpal_gemini_key`.
 */
export function buildClearGeminiKeyCookieHeader(options?: { secure?: boolean }): string {
  const parts = [
    `${WEB_GEMINI_KEY_COOKIE_NAME}=`,
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'Path=/',
    'SameSite=Strict',
  ];

  if (options?.secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}

function isSecureBrowserContext(): boolean {
  return typeof window !== 'undefined' && window.location?.protocol === 'https:';
}

export function readWebGeminiKeyCookie(): string {
  if (typeof document === 'undefined') {
    return '';
  }

  try {
    return parseGeminiKeyFromCookieString(document.cookie ?? '');
  } catch {
    return '';
  }
}

export function writeWebGeminiKeyCookie(apiKey: string, maxAgeSeconds?: number): void {
  if (typeof document === 'undefined') {
    return;
  }

  const secure = isSecureBrowserContext();
  try {
    if (!apiKey.trim()) {
      document.cookie = buildClearGeminiKeyCookieHeader({ secure });
      return;
    }
    document.cookie = buildGeminiKeyCookieHeader(apiKey, { secure, maxAgeSeconds });
  } catch {
    // Ignore storage errors in restricted WebViews or privacy sandboxes.
  }
}

export function clearWebGeminiKeyCookie(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const secure = isSecureBrowserContext();
  try {
    document.cookie = buildClearGeminiKeyCookieHeader({ secure });
  } catch {
    // Ignore storage errors in restricted WebViews or privacy sandboxes.
  }
}
