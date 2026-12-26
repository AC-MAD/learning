const V = 'algo-v25';
const ASSETS = [
  './',
  'index.html',
  'config.js',
  'generators.js',
  'widgets.js',
  'dijkstra-steps.js',
  'dijkstra-lesson.js',
  'topics.js',
  'data/lessons.json',
  '../core/journey.js',
  '../core/math.js',
  '../core/topics.js',
  '../core/journey.css',
  'app.js',
  'manifest.webmanifest',
  'data/blueprint.json',
  'data/protocol.json',
  'data/cheat.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  '../core/core.css',
  '../core/rng.js',
  '../core/store.js',
  '../core/schedule.js',
  '../core/grade.js',
  '../core/ui.js',
  '../core/pad.js',
  '../core/mock.js',
  '../core/shell.js',
  '../core/vault.js',
  '../core/sync.js',
  '../core/sync-url.js',
  '../core/merge.js',
  '../core/icons.js',
  '../core/focus.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => 0))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('algo-') && k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => {
        if (r.ok) {
          const clone = r.clone();
          caches.open(V).then(c => c.put(e.request, clone));
        }
        return r;
      })
      .catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
