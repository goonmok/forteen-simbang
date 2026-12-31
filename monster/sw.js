/* PC Masters — service worker
   Relative paths only, so it also works under a GitHub Pages sub-path. */
var CACHE_NAME = 'pc-masters-v4';

var ASSETS = [
  './',
  './index.html',
  './style.css',
  './data.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './img/lion.webp',
  './img/lion_A.webp',
  './img/lion_A_ult.webp',
  './img/lion_B.webp',
  './img/lion_B_ult.webp',
  './img/seal.webp',
  './img/seal_A.webp',
  './img/seal_A_ult.webp',
  './img/seal_B.webp',
  './img/seal_B_ult.webp',
  './img/rhino.webp',
  './img/rhino_A.webp',
  './img/rhino_A_ult.webp',
  './img/rhino_B.webp',
  './img/rhino_B_ult.webp',
  './img/dino.webp',
  './img/dino_A.webp',
  './img/dino_A_ult.webp',
  './img/dino_B.webp',
  './img/dino_B_ult.webp',
  './img/mech.webp',
  './img/mech_A.webp',
  './img/mech_B.webp',
  './img/angel.webp',
  './img/angel_A.webp',
  './img/angel_B.webp',
  './img/dragon_light.webp',
  './img/vampire_dark.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // cache each asset on its own so one missing optional file never fails the whole install
      return Promise.all(ASSETS.map(function (url) {
        return cache.add(url).catch(function () { /* optional asset missing — ignore */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME && (key.indexOf('pc-masters-') === 0 || key.indexOf('polteen-mons-') === 0)) return caches.delete(key);
          return Promise.resolve();
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var isCode = req.mode === 'navigate' ||
    /\.(html|js|css|webmanifest)$/i.test(url.pathname) ||
    /\/$/.test(url.pathname);

  if (isCode) {
    /* Network-first for app shell so updates show immediately on refresh. */
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });

      return cached || network;
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
