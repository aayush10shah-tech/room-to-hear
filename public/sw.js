// Offline support: caches this site's own files as they are used, so a second visit works with no network.
const CACHE = 'room-to-hear-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('room-to-hear-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return;
  const save = (res) => {
    if (res.status === 200) {
      const copy = res.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}));
    }
    return res;
  };
  // Pages: network first, so updates arrive. Everything else: cache first.
  e.respondWith(e.request.mode === 'navigate'
    ? fetch(e.request).then(save).catch(() => caches.match(e.request, { ignoreSearch: true }))
    : caches.match(e.request).then((hit) => hit || fetch(e.request).then(save)));
});
