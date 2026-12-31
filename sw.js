/* 폴틴(For teen) — Service Worker
   모든 정적 파일을 캐시해서 오프라인에서도 100% 열립니다.
   상대경로만 사용하므로 GitHub Pages 하위 경로(/repo-name/)에서도 동작합니다. */
var CACHE_NAME = 'forteen-simbang-v3';

var ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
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
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  var offline = typeof self.navigator !== 'undefined' && self.navigator && self.navigator.onLine === false;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      // 1) 캐시에 있으면 바로 응답 (오프라인 100%) + 온라인일 때만 뒤에서 최신 버전 갱신
      if (cached && offline) return cached;

      var network = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return res;
      }).catch(function () {
        return cached;
      });

      if (cached) return cached;

      // 2) 캐시에 없고 페이지 이동 요청이면 index.html로 대체
      if (req.mode === 'navigate') {
        return caches.match('./index.html').then(function (fallback) {
          return fallback || network;
        });
      }

      return network;
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
