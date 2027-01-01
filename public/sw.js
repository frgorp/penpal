// Minimal network-only Service Worker for Android Chrome PWA installability.
// Intentionally performs zero Cache Storage caching so deploys never serve stale
// HTML, JS bundles, or poisoned icon fonts.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') {
    return;
  }
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/__/')) return;

  event.respondWith(fetch(event.request));
});
