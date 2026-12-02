// Service worker des Épreuves du Soir : tout est mis en cache pour un usage 100 % hors ligne.
// Incrémenter VERSION à chaque modification des fichiers.
const VERSION = 'epreuves-du-soir-v2';
const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'keepawake.mp4',
  'fonts/andika-400.woff2',
  'fonts/andika-400-ext.woff2',
  'fonts/andika-700.woff2',
  'fonts/andika-700-ext.woff2',
  'fonts/cinzel.woff2',
  'fonts/cinzel-ext.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

// Ne supprime que les anciens caches de cette application (le Coach Mobilité partage le domaine).
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('epreuves-du-soir-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache d'abord, mise à jour en arrière-plan.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.headers.has('range')) return; // vidéo « écran allumé » : laisser le navigateur gérer
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => {
      if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    if (req.mode === 'navigate') return cache.match('index.html');
    return new Response('Hors ligne', { status: 503 });
  }));
});
