// Opens the app with no connection. The forecast itself is kept by the app (js/core.js), not here.
const VERSION = 'ee027c4017', FILES = ["./","icons/apple-touch-icon.png","icons/favicon-64.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","index.html","js/air.js","js/alerts.js","js/api.js","js/app.js","js/backdrop.js","js/clothes.js","js/core.js","js/forecast.js","js/glide.js","js/icons.js","js/know.js","js/past.js","js/places.js","js/radar.js","js/robes.js","js/scene.js","js/sheet.js","js/sky.js","js/today.js","js/view.js","js/wear.js","js/year.js","manifest.webmanifest","sky/deck.webp","sky/heaps.webp","sky/moon.webp","sky/wisp.webp","style.css"];
const CACHE = 'weather-' + VERSION, LIBRARY = 'weather-library-5.24.0';   // the map library changes only with its number

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('weather-') && k !== CACHE && k !== LIBRARY).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/')) e.respondWith(caches.open(LIBRARY).then(async c => (await c.match(e.request)) ?? fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  else e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit ?? fetch(e.request)));
});
