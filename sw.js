const CACHE_NAME = 'duitflow-v21';
const IS_LOCAL = self.location.hostname === '127.0.0.1' || self.location.hostname === 'localhost';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css?v=21',
  './js/i18n.js?v=21',
  './js/store.js?v=21',
  './js/parser.js?v=21',
  './js/charts.js?v=21',
  './js/sync.js?v=21',
  './js/app.js?v=21',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  if (!IS_LOCAL) {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
  }
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => IS_LOCAL || key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
      .then(() => (IS_LOCAL ? self.registration.unregister() : undefined))
  );
});

self.addEventListener('fetch', (event) => {
  if (IS_LOCAL || event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isHtmlNav = event.request.mode === 'navigate'
    || url.pathname.endsWith('/')
    || url.pathname.endsWith('/index.html');

  const fetchReq = isHtmlNav
    ? fetch(event.request, { cache: 'no-cache' })
    : fetch(event.request);

  event.respondWith(
    fetchReq
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
