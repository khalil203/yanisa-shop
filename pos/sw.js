// Yanisa Shop PWA cache: fast local assets, fresh HTML, and offline fallback.
const CACHE = 'shop-pos-4.4.4';
const SHELL = [
  './',
  'index.html',
  'style.css',
  'app.js?v=5.9.22',
  'modules.js?v=5.9.22',
  'config.js?v=5.9.22',
  'vendor/supabase.min.js',
  'vendor/qrcode.min.js',
  'display.html',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'logo-round.png',
  'apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL.map(path => new Request(path, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('shop-pos-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Never intercept writes or third-party/database requests.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match(request) || await caches.match('./') || await caches.match('index.html');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const response = await fetch(request, { signal: controller.signal, cache: 'no-store' });
        if (response && response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {}));
        }
        return response;
      } catch (_) {
        return cached || Response.error();
      } finally {
        clearTimeout(timeout);
      }
    })());
    return;
  }

  // Serve static assets immediately; refresh their cache in the background.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    const refresh = fetch(request, { cache: 'no-cache' }).then(response => {
      if (response && response.ok) {
        const copy = response.clone();
        return caches.open(CACHE).then(cache => cache.put(request, copy)).then(() => response);
      }
      return response;
    });
    event.waitUntil(refresh.catch(() => {}));
    if (cached) return cached;
    try {
      return await refresh;
    } catch (_) {
      return Response.error();
    }
  })());
});
