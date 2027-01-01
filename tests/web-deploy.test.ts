import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { deleteApp, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, terminate } from 'firebase/firestore';

import { UI_TRANSLATIONS, type UiLocale } from '../src/i18n/translations.ts';
import { resolveFirebaseOptions } from '../src/services/firebaseConfig.ts';
import {
  buildClearGeminiKeyCookieHeader,
  buildGeminiKeyCookieHeader,
  parseGeminiKeyFromCookieString,
  WEB_GEMINI_KEY_COOKIE_MAX_AGE_SECONDS,
  WEB_GEMINI_KEY_COOKIE_NAME,
} from '../src/services/webKeyCookie.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

test('webKeyCookie: parseGeminiKeyFromCookieString handles encoded keys, multiple cookies, special chars, and malformed input', () => {
  const sampleKey = 'AIzaSyTest_Key+With/Special=Chars&More';
  const encoded = encodeURIComponent(sampleKey);

  // Single valid encoded cookie
  assert.equal(
    parseGeminiKeyFromCookieString(`${WEB_GEMINI_KEY_COOKIE_NAME}=${encoded}`),
    sampleKey,
  );

  // Multiple cookies in arbitrary order with whitespace
  assert.equal(
    parseGeminiKeyFromCookieString(
      `theme=dark; foo=bar=baz; ${WEB_GEMINI_KEY_COOKIE_NAME}=${encoded}; session=xyz`,
    ),
    sampleKey,
  );

  // Unencoded value containing '=' and '+' and '/'
  assert.equal(
    parseGeminiKeyFromCookieString(`${WEB_GEMINI_KEY_COOKIE_NAME}=abc+def/ghi=123`),
    'abc+def/ghi=123',
  );

  // Missing, empty, or malformed percent-encoding returns ''
  assert.equal(parseGeminiKeyFromCookieString(''), '');
  assert.equal(parseGeminiKeyFromCookieString('other=123; another=456'), '');
  assert.equal(parseGeminiKeyFromCookieString(`${WEB_GEMINI_KEY_COOKIE_NAME}=`), '');
  assert.equal(parseGeminiKeyFromCookieString(`${WEB_GEMINI_KEY_COOKIE_NAME}=   `), '');
  assert.equal(parseGeminiKeyFromCookieString(`${WEB_GEMINI_KEY_COOKIE_NAME}=%E0%A4%A`), '');
  assert.equal(parseGeminiKeyFromCookieString('malformed_cookie_without_equals'), '');
});

test('webKeyCookie: buildGeminiKeyCookieHeader sets SameSite=Strict, Path=/, Max-Age, and toggles Secure cleanly', () => {
  const sampleKey = 'key+with/special=chars';

  // HTTPS (secure: true)
  const httpsHeader = buildGeminiKeyCookieHeader(sampleKey, { secure: true });
  assert.ok(
    httpsHeader.startsWith(`${WEB_GEMINI_KEY_COOKIE_NAME}=${encodeURIComponent(sampleKey)};`),
    `Unexpected HTTPS header prefix: ${httpsHeader}`,
  );
  assert.ok(httpsHeader.includes('Path=/'));
  assert.ok(httpsHeader.includes('SameSite=Strict'));
  assert.ok(httpsHeader.includes(`Max-Age=${WEB_GEMINI_KEY_COOKIE_MAX_AGE_SECONDS}`));
  assert.ok(httpsHeader.includes('; Secure'));
  assert.equal(parseGeminiKeyFromCookieString(httpsHeader.split(';')[0]), sampleKey);

  // Localhost HTTP (secure: false / omitted)
  const httpHeader = buildGeminiKeyCookieHeader(`  ${sampleKey}  `, {
    secure: false,
    maxAgeSeconds: 3600,
  });
  assert.ok(httpHeader.includes('Path=/'));
  assert.ok(httpHeader.includes('SameSite=Strict'));
  assert.ok(httpHeader.includes('Max-Age=3600'));
  assert.ok(!httpHeader.includes('Secure'), 'Localhost HTTP cookie must omit Secure');
  assert.equal(parseGeminiKeyFromCookieString(httpHeader.split(';')[0]), sampleKey);
});

test('webKeyCookie: buildClearGeminiKeyCookieHeader expires the cookie cleanly', () => {
  const clearHttp = buildClearGeminiKeyCookieHeader();
  assert.ok(clearHttp.startsWith(`${WEB_GEMINI_KEY_COOKIE_NAME}=;`));
  assert.ok(clearHttp.includes('Max-Age=0'));
  assert.ok(clearHttp.includes('Expires=Thu, 01 Jan 1970 00:00:00 GMT'));
  assert.ok(clearHttp.includes('Path=/'));
  assert.ok(clearHttp.includes('SameSite=Strict'));
  assert.ok(!clearHttp.includes('Secure'));

  const clearHttps = buildClearGeminiKeyCookieHeader({ secure: true });
  assert.ok(clearHttps.includes('Max-Age=0'));
  assert.ok(clearHttps.includes('Expires=Thu, 01 Jan 1970 00:00:00 GMT'));
  assert.ok(clearHttps.includes('; Secure'));
});

test('firestore.rules secures config/sharedKey, locks allowedTesters, and preserves users/{userId}', () => {
  const rulesPath = path.join(ROOT_DIR, 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // Existing per-user rules remain intact
  assert.ok(rules.includes('match /users/{userId}'), 'Must preserve users/{userId} rule');
  assert.ok(
    rules.includes('request.auth != null && request.auth.uid == userId'),
    'Must preserve uid ownership guard on users/{userId}',
  );
  assert.ok(rules.includes('match /dialects/{dialectId}'), 'Must preserve per-dialect rules');

  // Shared key rule block
  const sharedKeyMatch = rules.match(/match\s+\/config\/sharedKey\s*\{([\s\S]*?)\}/);
  assert.ok(sharedKeyMatch, 'firestore.rules must contain match /config/sharedKey');
  const sharedKeyBody = sharedKeyMatch[1];
  assert.ok(sharedKeyBody.includes('request.auth != null'), 'sharedKey must require request.auth != null');
  assert.ok(
    sharedKeyBody.includes('email_verified == true'),
    'sharedKey must require email_verified == true',
  );
  assert.ok(
    sharedKeyBody.includes('allowedTesters'),
    'sharedKey must check allowedTesters membership',
  );
  assert.ok(
    /allow\s+write:\s*if\s+false\s*;/.test(sharedKeyBody),
    'sharedKey must disallow client writes (allow write: if false)',
  );

  // Locked-down allowedTesters collection
  const testersMatch = rules.match(/match\s+\/allowedTesters\/\{email\}\s*\{([\s\S]*?)\}/);
  assert.ok(testersMatch, 'firestore.rules must contain match /allowedTesters/{email}');
  assert.ok(
    /allow\s+read,\s*write:\s*if\s+false\s*;/.test(testersMatch[1]),
    'allowedTesters/{email} must enforce allow read, write: if false',
  );
});

test('firebase.json configures Hosting dist SPA rewrite, firestore.rules, and never ignores node_modules assets', () => {
  const firebaseJsonPath = path.join(ROOT_DIR, 'firebase.json');
  const config = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8')) as {
    firestore?: { rules?: string };
    hosting?: {
      public?: string;
      ignore?: string[];
      rewrites?: Array<{ source?: string; destination?: string }>;
      headers?: Array<{ source?: string; headers?: Array<{ key?: string; value?: string }> }>;
    };
  };

  assert.equal(config.firestore?.rules, 'firestore.rules');
  assert.equal(config.hosting?.public, 'dist');
  assert.ok(Array.isArray(config.hosting?.ignore), 'hosting.ignore must be an array');
  assert.ok(
    !config.hosting.ignore.some((pattern) => pattern.includes('node_modules')),
    'hosting.ignore must NEVER exclude node_modules (Expo exports @expo/vector-icons fonts under dist/assets/node_modules/)',
  );
  assert.ok(Array.isArray(config.hosting?.rewrites), 'hosting.rewrites must be an array');
  assert.ok(
    config.hosting.rewrites.some(
      (r) => r.source === '**' && r.destination === '/index.html',
    ),
    'hosting.rewrites must map ** -> /index.html',
  );
  // Ensure no restrictive Cross-Origin-Opener-Policy blocks Firebase Auth signInWithPopup
  const allHeaders = (config.hosting?.headers ?? []).flatMap((rule) => rule.headers ?? []);
  const coop = allHeaders.find(
    (h) => h.key?.toLowerCase() === 'cross-origin-opener-policy',
  );
  if (coop) {
    assert.equal(
      coop.value,
      'same-origin-allow-popups',
      'Cross-Origin-Opener-Policy must not block Firebase Auth signInWithPopup',
    );
  }
});

test('public/manifest.json and PWA icons are valid and lightweight (< 100 KB)', () => {
  const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    display?: string;
    icons?: Array<{ src?: string; sizes?: string; type?: string }>;
  };

  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons), 'manifest.json must declare icons');
  assert.ok(
    manifest.icons.some((icon) => icon.src === '/icon-192.png'),
    'manifest.json must include /icon-192.png',
  );
  assert.ok(
    manifest.icons.some((icon) => icon.src === '/icon-512.png'),
    'manifest.json must include /icon-512.png',
  );

  for (const filename of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
    const filePath = path.join(ROOT_DIR, 'public', filename);
    assert.ok(fs.existsSync(filePath), `Expected public/${filename} to exist`);
    const stats = fs.statSync(filePath);
    assert.ok(stats.size > 0, `public/${filename} must not be empty`);
    assert.ok(
      stats.size < 100 * 1024,
      `public/${filename} must be < 100 KB, got ${stats.size} bytes`,
    );
  }

  // Verify SPA HTML template & +html.tsx carry explicit full-viewport CSS reset + iOS Safari PWA meta tags
  const indexHtmlPath = path.join(ROOT_DIR, 'public', 'index.html');
  assert.ok(fs.existsSync(indexHtmlPath), 'Expected public/index.html SPA template to exist');
  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  for (const requiredToken of [
    'viewport-fit=cover',
    'apple-mobile-web-app-capable',
    'apple-touch-icon.png',
    'manifest.json',
    'margin: 0',
    'padding: 0',
    'width: 100%',
    '100dvh',
    'theme-color',
  ]) {
    assert.ok(
      indexHtml.includes(requiredToken),
      `public/index.html must include ${requiredToken}`,
    );
  }

  const plusHtmlPath = path.join(ROOT_DIR, 'src', 'app', '+html.tsx');
  assert.ok(fs.existsSync(plusHtmlPath), 'Expected src/app/+html.tsx to exist');
  const plusHtml = fs.readFileSync(plusHtmlPath, 'utf8');
  for (const requiredToken of ['margin: 0', 'padding: 0', 'width: 100%', '100dvh']) {
    assert.ok(
      plusHtml.includes(requiredToken),
      `src/app/+html.tsx must include ${requiredToken}`,
    );
  }
});

test('all 9 UI locales include complete ui.webAuth.* strings with {email} parity', () => {
  const expectedKeys = [
    'title',
    'subtitle',
    'signInCta',
    'signingIn',
    'checkingAccess',
    'notAllowedTitle',
    'notAllowedBody',
    'useOwnKeyCta',
    'signOutCta',
    'hostKeyActiveNote',
  ] as const;

  for (const locale of Object.keys(UI_TRANSLATIONS) as UiLocale[]) {
    const webAuth = UI_TRANSLATIONS[locale].webAuth;
    assert.ok(webAuth, `Missing webAuth table for locale ${locale}`);
    for (const key of expectedKeys) {
      assert.ok(
        typeof webAuth[key] === 'string' && webAuth[key].trim().length > 0,
        `Missing or empty ${locale}.webAuth.${key}`,
      );
    }
    assert.ok(
      webAuth.notAllowedBody.includes('{email}'),
      `${locale}.webAuth.notAllowedBody must keep the {email} placeholder`,
    );
    if (locale !== 'en') {
      assert.notEqual(
        webAuth.signInCta,
        UI_TRANSLATIONS.en.webAuth.signInCta,
        `${locale}.webAuth.signInCta should be localized`,
      );
    }
  }
});

test('firebaseConfig: resolveFirebaseOptions enables Web Auth & Firestore with apiKey + projectId and optional appId', () => {
  // Web without appId (only sharedApiKey + projectId) -> valid, omits empty optional fields
  const webNoAppId = resolveFirebaseOptions('web', {
    sharedApiKey: '  AIzaDummyKey000  ',
    projectId: '  gorp-penpal  ',
    platformAppId: '',
    sharedAppId: '   ',
    storageBucket: '',
    messagingSenderId: '  ',
  });
  assert.deepEqual(webNoAppId, {
    apiKey: 'AIzaDummyKey000',
    authDomain: 'gorp-penpal.firebaseapp.com',
    projectId: 'gorp-penpal',
  });
  assert.equal('appId' in webNoAppId, false, 'Empty appId must be omitted on Web');
  assert.equal('storageBucket' in webNoAppId, false, 'Empty storageBucket must be omitted');
  assert.equal('messagingSenderId' in webNoAppId, false, 'Empty messagingSenderId must be omitted');

  // Web with platform overrides + appId + custom authDomain
  const webWithOverrides = resolveFirebaseOptions('web', {
    sharedApiKey: 'shared-key',
    platformApiKey: 'web-specific-key',
    sharedAppId: '1:123:web:shared',
    platformAppId: '1:123:web:override',
    projectId: 'gorp-penpal',
    authDomain: 'auth.penpal.example',
    storageBucket: 'gorp-penpal.firebasestorage.app',
    messagingSenderId: '123456789',
  });
  assert.deepEqual(webWithOverrides, {
    apiKey: 'web-specific-key',
    authDomain: 'auth.penpal.example',
    projectId: 'gorp-penpal',
    storageBucket: 'gorp-penpal.firebasestorage.app',
    messagingSenderId: '123456789',
    appId: '1:123:web:override',
  });

  // Web falls back to sharedAppId when platformAppId is absent
  const webSharedAppId = resolveFirebaseOptions('web', {
    sharedApiKey: 'shared-key',
    sharedAppId: '1:123:web:shared',
    projectId: 'gorp-penpal',
  });
  assert.equal(webSharedAppId?.appId, '1:123:web:shared');

  // Web returns null if apiKey or projectId is missing/whitespace
  assert.equal(
    resolveFirebaseOptions('web', { sharedApiKey: '   ', projectId: 'gorp-penpal' }),
    null,
  );
  assert.equal(
    resolveFirebaseOptions('web', { sharedApiKey: 'AIzaDummyKey000', projectId: '' }),
    null,
  );

  // Native (android / ios) still requires appId alongside apiKey + projectId
  assert.equal(
    resolveFirebaseOptions('android', {
      sharedApiKey: 'AIzaDummyKey000',
      projectId: 'gorp-penpal',
    }),
    null,
  );
  assert.equal(
    resolveFirebaseOptions('ios', {
      sharedApiKey: 'AIzaDummyKey000',
      projectId: 'gorp-penpal',
      platformAppId: '   ',
    }),
    null,
  );
  const androidFull = resolveFirebaseOptions('android', {
    sharedApiKey: 'AIzaDummyKey000',
    projectId: 'gorp-penpal',
    platformAppId: '1:123:android:abc',
  });
  assert.deepEqual(androidFull, {
    apiKey: 'AIzaDummyKey000',
    authDomain: 'gorp-penpal.firebaseapp.com',
    projectId: 'gorp-penpal',
    appId: '1:123:android:abc',
  });
});

test('firebase.ts preserves static EXPO_PUBLIC_FIREBASE_* env reads and SDK initializes without appId', async () => {
  const firebaseSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src', 'services', 'firebase.ts'),
    'utf8',
  );
  for (const envKey of [
    'process.env.EXPO_PUBLIC_FIREBASE_API_KEY',
    'process.env.EXPO_PUBLIC_FIREBASE_WEB_API_KEY',
    'process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'process.env.EXPO_PUBLIC_FIREBASE_APP_ID',
    'process.env.EXPO_PUBLIC_FIREBASE_WEB_APP_ID',
  ]) {
    assert.ok(
      firebaseSource.includes(envKey),
      `src/services/firebase.ts must keep static ${envKey} read for Metro inlining`,
    );
  }

  const options = resolveFirebaseOptions('web', {
    sharedApiKey: 'AIzaDummyTestKeyForVerificationOnly000',
    projectId: 'dummy-penpal-test',
  });
  assert.ok(options, 'Expected non-null Web FirebaseOptions without appId');
  assert.equal('appId' in options, false);

  const app = initializeApp(options, `web-no-appid-${Date.now()}`);
  try {
    const auth = getAuth(app);
    assert.equal(auth.config.apiKey, options.apiKey);
    assert.equal(auth.config.authDomain, 'dummy-penpal-test.firebaseapp.com');
    const provider = new GoogleAuthProvider();
    assert.equal(provider.providerId, 'google.com');

    const db = getFirestore(app);
    assert.equal(db.type, 'firestore');
    await terminate(db);
  } finally {
    await deleteApp(app);
  }
});

test('deploy-web.sh --check accurately reports Firebase Web Auth readiness with or without appId', () => {
  const scriptPath = path.join(ROOT_DIR, 'scripts', 'deploy-web.sh');

  // Case 1: apiKey + projectId present, appId explicitly empty -> [OK] with App ID optional note
  const okOutput = execFileSync('bash', [scriptPath, '--check'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    env: {
      ...process.env,
      EXPO_PUBLIC_FIREBASE_API_KEY: 'AIzaDummyTestKeyForVerificationOnly000',
      EXPO_PUBLIC_FIREBASE_WEB_API_KEY: '',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'dummy-penpal-test',
      EXPO_PUBLIC_FIREBASE_APP_ID: '',
      EXPO_PUBLIC_FIREBASE_WEB_APP_ID: '',
    },
  });
  assert.match(okOutput, /\[OK\]\s+Firebase Web:.*App ID optional/i);
  assert.match(okOutput, /Google Sign-In & WebAuthGate enabled/i);

  // Case 2: missing API key -> loud [WARN] noting Google Sign-In & WebAuthGate will be hidden
  const warnOutput = execFileSync('bash', [scriptPath, '--check'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    env: {
      ...process.env,
      EXPO_PUBLIC_FIREBASE_API_KEY: '',
      EXPO_PUBLIC_FIREBASE_WEB_API_KEY: '',
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'dummy-penpal-test',
      EXPO_PUBLIC_FIREBASE_APP_ID: '',
      EXPO_PUBLIC_FIREBASE_WEB_APP_ID: '',
    },
  });
  assert.match(warnOutput, /\[WARN\]\s+Firebase Web:.*missing/i);
  assert.match(warnOutput, /Google Sign-In & WebAuthGate will be hidden/i);
});
