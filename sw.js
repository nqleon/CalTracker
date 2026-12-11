/* Service worker : met toute l'application en cache pour un fonctionnement 100 % hors ligne. */
const VERSION = 'nutrimuscu-v4';
const ASSETS = [
  './', './index.html', './style.css', './foods.js', './engine.js', './store.js', './plan.js', './app.js', './app2.js', './scan.js', './zxing.min.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
  './icons/apple-touch-icon.png', './icons/icon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(ASSETS.map((u) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => { const old = keys.filter((k) => k !== VERSION); return Promise.all(old.map((k) => caches.delete(k))).then(() => old.length); })
      .then((n) => self.clients.claim().then(() => {
        // mise à jour : recharge les pages ouvertes pour appliquer la nouvelle version tout de suite
        if (n > 0) return self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => { try { c.navigate(c.url); } catch (e) {} }));
      }))
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) {
        // met à jour en arrière-plan quand le réseau est disponible
        fetch(req).then((r) => { if (r && r.ok) caches.open(VERSION).then((c) => c.put(req, r)); }).catch(() => {});
        return hit;
      }
      return fetch(req).then((r) => {
        if (r && r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return r;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});
