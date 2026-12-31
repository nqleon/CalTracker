/* Service worker : met toute l'application en cache pour un fonctionnement 100 % hors ligne. */
const VERSION = 'caltracker-v32';
const ASSETS = [
  './', './index.html', './style.css', './liquid.css', './wrapped.css', './trade.css', './icons.js', './geist.woff2', './foods.js', './foods2.js', './micro.js', './portions.js', './body.js', './engine.js', './store.js', './plan.js', './app.js', './wrapped.js', './trade.js', './trade-ui.js', './trade-journal.js', './trade-stats.js', './trade-forms.js', './trade-share.js', './trade-more.js', './app2.js', './scan.js', './zxing.min.js', './social-config.js', './social.js', './supabase.js',
  './manifest.webmanifest'
];
const OPTIONAL = ['./icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png', './icon-32.png'];

self.addEventListener('install', (e) => {
  const get = (c, u, must) => fetch(new Request(u, { cache: 'reload' })).then((r) => { if (!r.ok) throw new Error(u); return c.put(u, r); }).catch((err) => { if (must) throw err; });
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(ASSETS.map((u) => get(c, u, true)).concat(OPTIONAL.map((u) => get(c, u, false))))).then(() => self.skipWaiting()));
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
