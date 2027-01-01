import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  detectIsAndroid,
  detectIsIosSafari,
  detectIsStandalone,
  PENPAL_INSTALL_PROMPT_EVENT,
  resolvePwaInstallState,
  runDeferredInstallPrompt,
  type BeforeInstallPromptEventLike,
} from '../src/utils/pwaInstall.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

test('public/fonts/ionicons-v2.ttf exists and is byte-identical to @expo/vector-icons Ionicons.ttf', () => {
  const publicFontPath = path.join(ROOT_DIR, 'public', 'fonts', 'ionicons-v2.ttf');
  const nodeFontPath = path.join(
    ROOT_DIR,
    'node_modules',
    '@expo',
    'vector-icons',
    'build',
    'vendor',
    'react-native-vector-icons',
    'Fonts',
    'Ionicons.ttf',
  );

  assert.ok(fs.existsSync(publicFontPath), 'Expected public/fonts/ionicons-v2.ttf to exist');
  assert.ok(fs.existsSync(nodeFontPath), 'Expected @expo/vector-icons Ionicons.ttf to exist');

  const publicBytes = fs.readFileSync(publicFontPath);
  const nodeBytes = fs.readFileSync(nodeFontPath);

  assert.ok(publicBytes.length > 100_000, 'ionicons-v2.ttf should be a full TrueType font binary');
  // TrueType sfntVersion magic bytes: 0x00010000
  assert.deepEqual(
    [publicBytes[0], publicBytes[1], publicBytes[2], publicBytes[3]],
    [0x00, 0x01, 0x00, 0x00],
    'ionicons-v2.ttf must start with TrueType sfntVersion header',
  );
  assert.ok(
    publicBytes.equals(nodeBytes),
    'public/fonts/ionicons-v2.ttf must be byte-identical to @expo/vector-icons Ionicons.ttf',
  );
});

test('src/app/_layout.tsx registers ionicons from /fonts/ionicons-v2.ttf at module scope on Web', () => {
  const layoutPath = path.join(ROOT_DIR, 'src', 'app', '_layout.tsx');
  const source = fs.readFileSync(layoutPath, 'utf8');

  assert.match(source, /import\s+\*\s+as\s+Font\s+from\s+['"]expo-font['"]\s*;/);

  const loadCallMatch = source.match(
    /if\s*\(\s*Platform\.OS\s*===\s*['"]web['"]\s*&&\s*typeof\s+window\s*!==\s*['"]undefined['"]\s*\)\s*\{[\s\S]*?Font\.loadAsync\(\s*\{\s*ionicons:\s*['"]\/fonts\/ionicons-v2\.ttf['"]\s*\}\s*\)/,
  );
  assert.ok(
    loadCallMatch && loadCallMatch.index !== undefined,
    'src/app/_layout.tsx must call Font.loadAsync({ ionicons: "/fonts/ionicons-v2.ttf" }) guarded by Web window check',
  );

  // Must run at module scope BEFORE any component renders so expo-font populates
  // loadPromises['ionicons'] before any <Ionicons>.componentDidMount() can fetch
  // the legacy poisoned /assets/node_modules/.../Ionicons.*.ttf URL.
  const firstComponentIdx = source.indexOf('function AnimatedTabIcon');
  assert.ok(firstComponentIdx > 0, 'Expected AnimatedTabIcon component in _layout.tsx');
  assert.ok(
    loadCallMatch.index < firstComponentIdx,
    'Web Ionicons Font.loadAsync call must appear at module top level before components',
  );
});

test('public/index.html and src/app/+html.tsx preload /fonts/ionicons-v2.ttf', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'public', 'index.html'), 'utf8');
  const plusHtml = fs.readFileSync(path.join(ROOT_DIR, 'src', 'app', '+html.tsx'), 'utf8');

  for (const [label, html] of [
    ['public/index.html', indexHtml],
    ['src/app/+html.tsx', plusHtml],
  ] as const) {
    assert.match(
      html,
      /<link\b[^>]*rel=["']preload["'][^>]*href=["']\/fonts\/ionicons-v2\.ttf["'][^>]*as=["']font["'][^>]*type=["']font\/ttf["'][^>]*>/,
      `${label} must include a <link rel="preload" href="/fonts/ionicons-v2.ttf" as="font" type="font/ttf" ...> tag`,
    );
  }
});

test('firebase.json serves no-cache on SPA routes (**) and never sets immutable on /assets/** or /fonts/**', () => {
  const config = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'firebase.json'), 'utf8'),
  ) as {
    hosting?: {
      headers?: Array<{
        source?: string;
        headers?: Array<{ key?: string; value?: string }>;
      }>;
    };
  };

  const rules = config.hosting?.headers ?? [];
  const findCacheControl = (source: string): string | undefined => {
    const rule = rules.find((r) => r.source === source);
    return rule?.headers?.find((h) => h.key?.toLowerCase() === 'cache-control')?.value;
  };

  assert.equal(
    findCacheControl('**'),
    'no-cache',
    'firebase.json must set Cache-Control: no-cache on ** so / and SPA routes never serve stale HTML',
  );

  const assetsCache = findCacheControl('/assets/**');
  assert.ok(assetsCache, 'firebase.json must define Cache-Control for /assets/**');
  assert.ok(
    !assetsCache.toLowerCase().includes('immutable'),
    `/assets/** must NOT use immutable (got "${assetsCache}") so rewritten fallbacks can never poison browser cache for 1 year`,
  );

  const fontsCache = findCacheControl('/fonts/**');
  assert.ok(fontsCache, 'firebase.json must define Cache-Control for /fonts/**');
  assert.ok(
    !fontsCache.toLowerCase().includes('immutable'),
    `/fonts/** must NOT use immutable (got "${fontsCache}")`,
  );

  const expoStaticCache = findCacheControl('/_expo/static/**');
  assert.ok(expoStaticCache, 'firebase.json must define Cache-Control for /_expo/static/**');
  assert.ok(
    !expoStaticCache.toLowerCase().includes('immutable'),
    `/_expo/static/** must NOT use immutable (got "${expoStaticCache}")`,
  );
});

test('scripts/deploy-web.sh passes syntax check and verifies dist/fonts/ionicons-v2.ttf and PWA assets', () => {
  const scriptPath = path.join(ROOT_DIR, 'scripts', 'deploy-web.sh');
  execFileSync('bash', ['-n', scriptPath], { cwd: ROOT_DIR });
  const script = fs.readFileSync(scriptPath, 'utf8');
  assert.ok(
    script.includes('fonts/ionicons-v2.ttf'),
    'scripts/deploy-web.sh must verify/populate dist/fonts/ionicons-v2.ttf during build',
  );
  for (const asset of ['sw.js', 'manifest.json', 'icon-192.png', 'icon-512.png']) {
    assert.ok(
      script.includes(asset),
      `scripts/deploy-web.sh must verify ${asset} in dist/ during build`,
    );
  }
});

test('public/manifest.json has complete Android Chrome PWA fields and verified PNG dimensions', () => {
  const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    id?: string;
    name?: string;
    short_name?: string;
    start_url?: string;
    scope?: string;
    display?: string;
    prefer_related_applications?: boolean;
    background_color?: string;
    theme_color?: string;
    icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
  };

  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.prefer_related_applications, false);
  assert.equal(
    manifest.background_color,
    '#FAF6F0',
    'manifest.json background_color must be warm paper #FAF6F0',
  );
  assert.equal(
    manifest.theme_color,
    '#FAF6F0',
    'manifest.json theme_color must be warm paper #FAF6F0 (not terracotta orange #C85A32) so Android WebAPK system bars match the stationery chrome',
  );
  assert.ok(Array.isArray(manifest.icons), 'manifest.json must declare icons');

  for (const [src, sizes] of [
    ['/icon-192.png', '192x192'],
    ['/icon-512.png', '512x512'],
  ] as const) {
    for (const purpose of ['any', 'maskable'] as const) {
      assert.ok(
        manifest.icons.some(
          (i) => i.src === src && i.sizes === sizes && i.type === 'image/png' && i.purpose === purpose,
        ),
        `manifest.json must declare a separate ${sizes} ${purpose} icon entry for ${src}`,
      );
    }
  }
  assert.ok(
    !manifest.icons.some((i) => (i.purpose ?? '').includes(' ')),
    'manifest.json must keep "any" and "maskable" as separate icon entries (not combined)',
  );

  // Verify actual PNG binary header & dimensions match declared sizes
  const expectedDims: Array<[string, number, number]> = [
    ['icon-192.png', 192, 192],
    ['icon-512.png', 512, 512],
    ['apple-touch-icon.png', 180, 180],
  ];
  for (const [filename, expectedW, expectedH] of expectedDims) {
    const buf = fs.readFileSync(path.join(ROOT_DIR, 'public', filename));
    assert.equal(
      buf.subarray(0, 8).toString('hex'),
      '89504e470d0a1a0a',
      `public/${filename} must be a valid PNG`,
    );
    assert.equal(buf.readUInt32BE(16), expectedW, `public/${filename} width must be ${expectedW}`);
    assert.equal(buf.readUInt32BE(20), expectedH, `public/${filename} height must be ${expectedH}`);
  }
});

test('public/sw.js is a valid network-only Service Worker registered on Web with no-cache headers', () => {
  const swPath = path.join(ROOT_DIR, 'public', 'sw.js');
  assert.ok(fs.existsSync(swPath), 'Expected public/sw.js to exist');
  execFileSync(process.execPath, ['--check', swPath], { cwd: ROOT_DIR });

  const sw = fs.readFileSync(swPath, 'utf8');
  assert.match(sw, /addEventListener\(\s*['"]install['"]/);
  assert.match(sw, /skipWaiting\(\)/);
  assert.match(sw, /addEventListener\(\s*['"]activate['"]/);
  assert.match(sw, /clients\.claim\(\)/);
  assert.match(sw, /addEventListener\(\s*['"]fetch['"]/);
  assert.match(sw, /event\.respondWith\(\s*fetch\(\s*event\.request\s*\)\s*\)/);
  assert.ok(
    !/caches\.open|cache\.put|cache\.add/.test(sw),
    'public/sw.js must stay strictly network-only (never write to Cache Storage)',
  );

  for (const relPath of ['public/index.html', 'src/app/+html.tsx']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    assert.ok(
      html.includes("'serviceWorker' in navigator"),
      `${relPath} must guard SW registration with 'serviceWorker' in navigator`,
    );
    assert.ok(
      html.includes("register('/sw.js'"),
      `${relPath} must register /sw.js`,
    );
  }

  const firebaseCfg = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'firebase.json'), 'utf8'),
  ) as {
    hosting?: {
      headers?: Array<{
        source?: string;
        headers?: Array<{ key?: string; value?: string }>;
      }>;
    };
  };
  const swRule = (firebaseCfg.hosting?.headers ?? []).find((r) => r.source === '/sw.js');
  const swCache = swRule?.headers?.find((h) => h.key?.toLowerCase() === 'cache-control')?.value;
  assert.equal(swCache, 'no-cache', 'firebase.json must serve /sw.js with Cache-Control: no-cache');
});

test('firebase.json serves /manifest.json with Content-Type: application/manifest+json and Cache-Control: no-cache', () => {
  const firebaseCfg = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'firebase.json'), 'utf8'),
  ) as {
    hosting?: {
      headers?: Array<{
        source?: string;
        headers?: Array<{ key?: string; value?: string }>;
      }>;
    };
  };

  const manifestRule = (firebaseCfg.hosting?.headers ?? []).find(
    (r) => r.source === '/manifest.json',
  );
  assert.ok(manifestRule, 'firebase.json must define a headers rule for /manifest.json');

  const getHeader = (name: string) =>
    manifestRule.headers?.find((h) => h.key?.toLowerCase() === name.toLowerCase())?.value;

  assert.equal(
    getHeader('Content-Type'),
    'application/manifest+json',
    'firebase.json must serve /manifest.json with Content-Type: application/manifest+json',
  );
  assert.equal(
    getHeader('Cache-Control'),
    'no-cache',
    'firebase.json must serve /manifest.json with Cache-Control: no-cache',
  );
});

test('public/index.html and src/app/+html.tsx capture beforeinstallprompt early in <head>', () => {
  for (const relPath of ['public/index.html', 'src/app/+html.tsx']) {
    const source = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');

    assert.ok(
      source.includes('beforeinstallprompt'),
      `${relPath} must listen to beforeinstallprompt`,
    );
    assert.ok(
      source.includes('e.preventDefault()'),
      `${relPath} must call e.preventDefault() on beforeinstallprompt`,
    );
    assert.ok(
      source.includes('window.__penpalInstallPrompt'),
      `${relPath} must stash deferred prompt on window.__penpalInstallPrompt`,
    );
    assert.ok(
      source.includes(PENPAL_INSTALL_PROMPT_EVENT),
      `${relPath} must dispatch ${PENPAL_INSTALL_PROMPT_EVENT}`,
    );
    assert.ok(
      source.includes('appinstalled'),
      `${relPath} must clear window.__penpalInstallPrompt on appinstalled`,
    );

    const headCloseIdx = source.indexOf('</head>');
    assert.ok(headCloseIdx > 0, `${relPath} must contain </head>`);
    if (relPath === 'public/index.html') {
      const captureIdx = source.indexOf('beforeinstallprompt');
      assert.ok(
        captureIdx > 0 && captureIdx < headCloseIdx,
        'public/index.html must attach beforeinstallprompt listener inside <head> before deferred JS bundles load',
      );
    } else {
      const scriptTagIdx = source.indexOf('INSTALL_PROMPT_CAPTURE_SCRIPT');
      const headScriptIdx = source.indexOf('INSTALL_PROMPT_CAPTURE_SCRIPT', scriptTagIdx + 1);
      assert.ok(
        headScriptIdx > 0 && headScriptIdx < headCloseIdx,
        'src/app/+html.tsx must inject INSTALL_PROMPT_CAPTURE_SCRIPT inside <head>',
      );
    }
  }
});

test('pwaInstall helper accurately classifies platforms, standalone state, and prompt lifecycle', async () => {
  const androidChromeUa =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';
  const iosSafariUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const iosChromeUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/128.0.6613.98 Mobile/15E148 Safari/604.1';
  const iosFirefoxUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/128.0 Mobile/15E148 Safari/605.1.15';
  const iosEdgeUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/128.0 Mobile/15E148 Safari/605.1.15';
  const macDesktopUa =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

  // Standalone checks
  assert.equal(detectIsStandalone({ displayModeStandalone: true }), true);
  assert.equal(detectIsStandalone({ navigatorStandalone: true }), true);
  assert.equal(
    detectIsStandalone({ displayModeStandalone: false, navigatorStandalone: false }),
    false,
  );

  // iOS Safari vs third-party iOS browsers & iPadOS desktop mode
  assert.equal(detectIsIosSafari(iosSafariUa), true);
  assert.equal(detectIsIosSafari(iosChromeUa), false);
  assert.equal(detectIsIosSafari(iosFirefoxUa), false);
  assert.equal(detectIsIosSafari(iosEdgeUa), false);
  assert.equal(detectIsIosSafari(androidChromeUa), false);
  assert.equal(detectIsIosSafari(macDesktopUa, 0), false);
  assert.equal(detectIsIosSafari(macDesktopUa, 5), true);

  // Android UA check
  assert.equal(detectIsAndroid(androidChromeUa), true);
  assert.equal(detectIsAndroid(iosSafariUa), false);

  // Native platforms: strict no-op (never show card)
  for (const nativeOs of ['ios', 'android'] as const) {
    assert.deepEqual(
      resolvePwaInstallState({
        platformOs: nativeOs,
        userAgent: androidChromeUa,
        hasDeferredPrompt: true,
      }),
      {
        isWeb: false,
        isStandalone: false,
        isIosSafari: false,
        isAndroid: false,
        shouldShowCard: false,
        canPromptInstall: false,
      },
    );
  }

  // Android Chrome on Web with captured beforeinstallprompt -> actionable Install CTA
  assert.deepEqual(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: androidChromeUa,
      hasDeferredPrompt: true,
    }),
    {
      isWeb: true,
      isStandalone: false,
      isIosSafari: false,
      isAndroid: true,
      shouldShowCard: true,
      canPromptInstall: true,
    },
  );

  // Android Chrome on Web without captured prompt -> fallback menu guidance
  assert.deepEqual(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: androidChromeUa,
      hasDeferredPrompt: false,
    }),
    {
      isWeb: true,
      isStandalone: false,
      isIosSafari: false,
      isAndroid: true,
      shouldShowCard: true,
      canPromptInstall: false,
    },
  );

  // iOS Safari on Web -> iOS Share guidance
  assert.deepEqual(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: iosSafariUa,
      hasDeferredPrompt: false,
    }),
    {
      isWeb: true,
      isStandalone: false,
      isIosSafari: true,
      isAndroid: false,
      shouldShowCard: true,
      canPromptInstall: false,
    },
  );

  // Already standalone or freshly installed -> card disappears completely
  assert.equal(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: androidChromeUa,
      displayModeStandalone: true,
      hasDeferredPrompt: true,
    }).shouldShowCard,
    false,
  );
  assert.equal(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: iosSafariUa,
      navigatorStandalone: true,
    }).shouldShowCard,
    false,
  );
  assert.equal(
    resolvePwaInstallState({
      platformOs: 'web',
      userAgent: androidChromeUa,
      isInstalled: true,
      hasDeferredPrompt: true,
    }).shouldShowCard,
    false,
  );

  // Prompt invocation outcomes
  assert.equal(await runDeferredInstallPrompt(null), 'unavailable');

  let prompted = 0;
  const acceptedEvent: BeforeInstallPromptEventLike = {
    prompt: async () => {
      prompted += 1;
    },
    userChoice: Promise.resolve({ outcome: 'accepted' }),
  };
  assert.equal(await runDeferredInstallPrompt(acceptedEvent), 'accepted');
  assert.equal(prompted, 1);

  const dismissedEvent: BeforeInstallPromptEventLike = {
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'dismissed' }),
  };
  assert.equal(await runDeferredInstallPrompt(dismissedEvent), 'dismissed');

  const failingEvent: BeforeInstallPromptEventLike = {
    prompt: async () => {
      throw new Error('User gesture required');
    },
    userChoice: Promise.resolve({ outcome: 'dismissed' }),
  };
  assert.equal(await runDeferredInstallPrompt(failingEvent), 'dismissed');
});

test('PWA HTML shell and _layout.tsx keep theme-color and Web safe-area bottom bar matched to paper/dark surfaces', () => {
  for (const relPath of ['public/index.html', 'src/app/+html.tsx']) {
    const html = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    assert.ok(
      html.includes('prefers-color-scheme: light') && html.includes('#FAF6F0'),
      `${relPath} must declare light theme-color #FAF6F0`,
    );
    assert.ok(
      html.includes('prefers-color-scheme: dark') && html.includes('#161412'),
      `${relPath} must declare dark theme-color #161412`,
    );
    assert.ok(
      !html.toUpperCase().includes('#C85A32'),
      `${relPath} must never set terracotta orange #C85A32 as theme-color or root background`,
    );
  }

  const layoutSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src', 'app', '_layout.tsx'),
    'utf8',
  );
  assert.ok(
    layoutSource.includes("env(safe-area-inset-bottom, 0px)"),
    'src/app/_layout.tsx WebCenteredTabBar must apply env(safe-area-inset-bottom, 0px) on Web',
  );
  assert.ok(
    layoutSource.includes('document.documentElement.style.backgroundColor = colors.background'),
    'src/app/_layout.tsx must sync documentElement backgroundColor with active theme on Web',
  );
  assert.ok(
    layoutSource.includes('document.body.style.backgroundColor = colors.background'),
    'src/app/_layout.tsx must sync document.body backgroundColor with active theme on Web',
  );
  assert.ok(
    layoutSource.includes('meta[name="theme-color"]'),
    'src/app/_layout.tsx must sync <meta name="theme-color"> with active theme on Web',
  );
});
