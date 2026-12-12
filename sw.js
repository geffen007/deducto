// Network first: online users always get the latest build; the cache is only an offline fallback.
const CACHE = 'deducto-v3';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  // Card illustrations, precached so that every card keeps its picture offline.
  './img/personaggi/scarlett.webp', './img/personaggi/plum.webp', './img/personaggi/peacock.webp', './img/personaggi/mustard.webp', './img/personaggi/green.webp', './img/personaggi/orchid.webp', './img/personaggi/white.webp', './img/personaggi/rose.webp', './img/personaggi/peach.webp', './img/personaggi/brunette.webp', './img/personaggi/azure.webp', './img/personaggi/grey.webp', './img/personaggi/rusty.webp', './img/personaggi/sherlock.webp', './img/personaggi/watson.webp', './img/personaggi/moriarty.webp', './img/personaggi/adler.webp', './img/personaggi/meadow-brook.webp', './img/armi/pugnale.webp', './img/armi/candeliere.webp', './img/armi/corda.webp', './img/armi/tubo-di-piombo.webp', './img/armi/chiave-inglese.webp', './img/armi/pistola.webp', './img/stanze/cucina.webp', './img/stanze/sala-da-ballo.webp', './img/stanze/serra.webp', './img/stanze/sala-da-biliardo.webp', './img/stanze/biblioteca.webp', './img/stanze/studio.webp', './img/stanze/ingresso.webp', './img/stanze/salotto.webp', './img/stanze/sala-da-pranzo.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('deducto-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
