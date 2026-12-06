const cachePrefix = 'eon-finans-app-';
const cacheName = cachePrefix + '11-asil-23-10-5';
const shell = new URL('./index.html', self.registration.scope).href;
const resources = [
  shell,
  ...['manifest.webmanifest', 'assets/app.css?v=23.4', 'assets/asil/character.css?v=23.4', 'assets/asil/consent.css?v=23.4', 'assets/asil/panel-controls.css?v=23.4', 'assets/asil/settings.css?v=23.4', 'assets/asil/finance-backup.js?v=23.5', 'assets/asil/m1-cache.js?v=23.6', 'assets/asil/m1-module-hashes.json?v=23.6', 'assets/asil/voice-flow.js?v=23.10', 'assets/asil/subscriptions.js?v=23.10.4', 'assets/native-input.js?v=23.10.4', 'assets/app.js?v=23.10.5', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/asil/privacy.js', 'assets/asil/consent.js', 'assets/asil/character.js?v=22', 'assets/asil/approve.webp', 'assets/asil/approveMotion.webp', 'assets/asil/bye.webp', 'assets/asil/byeMotion.webp', 'assets/asil/direct.webp', 'assets/asil/directMotion.webp', 'assets/asil/greet.webp', 'assets/asil/greetMotion.webp', 'assets/asil/idle.webp', 'assets/asil/present.webp', 'assets/asil/sleep.webp', 'assets/asil/speak.webp', 'assets/asil/speakClosed-v16.webp', 'assets/asil/stand.webp', 'assets/asil/think.webp', 'assets/asil/turn.webp', 'assets/asil/walk.webp', 'assets/asil/walkMotion.webp', 'assets/asil/write.webp', 'assets/asil/writeMotion.webp']
    .map(path => new URL(path, self.registration.scope).href),
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(resources)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if(url.pathname.startsWith('/asil-m1-engine/')){event.respondWith(caches.open('asil-finance-m1-1722-a45812d8').then(c=>c.match(url.href)).then(r=>r||new Response('M1 kurulum paketi gerekli',{status:404,headers:{'Content-Type':'text/plain'}})));return;}
  if (request.mode === 'navigate' && url.href.startsWith(self.registration.scope)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(shell)) || Response.error();
    }));
  } else if (resources.includes(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache =>
      (await cache.match(request)) || fetch(request)));
  }
});
