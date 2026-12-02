// Aşil Mobile service worker: yalnızca M1 ses motoru önbelleği. Eon Finans dosyaları bu APK'da yok.
const cachePrefix = 'asil-mobile-';
const cacheName = cachePrefix + '1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Eski "Eon Aşil" uygulamasının finans sayfa önbelleği silinir; M1 ses ve model önbellekleri korunur
    await Promise.all(keys.filter(k => (k.startsWith(cachePrefix) && k !== cacheName) || k.startsWith('eon-finans-app-')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/asil-m1-engine/')) {
    event.respondWith(caches.open('asil-finance-m1-1722-a45812d8').then(c => c.match(url.href))
      .then(r => r || new Response('M1 kurulum paketi gerekli', { status: 404, headers: { 'Content-Type': 'text/plain' } })));
  }
});
