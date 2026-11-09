/* Service worker Zwanga Hub Partner (§10.2).
 * - Pages : réseau d'abord, page hors ligne en secours.
 * - Ressources /_next/static : servies depuis le cache seulement si le serveur les déclare
 *   immuables (build de production). En `next dev` les chunks gardent le même nom d'un
 *   build à l'autre et arrivent en `no-cache` : les mettre en cache servirait du code périmé.
 * - /api/* : jamais mis en cache (données personnelles et financières).
 * La file hors ligne chiffrée des prospects arrivera avec le module terrain (sprint 4). */
const VERSION = 'zp-v3';
const SHELL = ['/offline', '/brand/zwanga-logo.png', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline')));
    return;
  }

  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const immutable = /\bimmutable\b/.test(response.headers.get('Cache-Control') ?? '');
            if (response.ok && (immutable || url.pathname.startsWith('/icons/'))) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});
