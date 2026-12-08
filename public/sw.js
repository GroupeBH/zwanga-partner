/* Service worker Zwanga Hub Partner (§10.2).
 * - Pages : réseau d'abord, page hors ligne en secours.
 * - Ressources /_next/static : servies depuis le cache seulement si le serveur les déclare
 *   immuables (build de production). En `next dev` les chunks gardent le même nom d'un
 *   build à l'autre et arrivent en `no-cache` : les mettre en cache servirait du code périmé.
 * - /api/* : jamais mis en cache (données personnelles et financières, numéros WhatsApp compris).
 * Les agents ne saisissent plus de prospects : aucune écriture hors ligne à mettre en file. */
const VERSION = 'zp-v4';
const SHELL = ['/offline', '/brand/zwanga-logo.png', '/brand/zwanga-logo-64.png', '/icons/icon-192.png'];
// Fichiers de public/ sans empreinte mais stables : servis depuis le cache, y compris le logo de /offline.
const STATIC = ['/icons/', '/brand/'];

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

  const publicAsset = STATIC.some((prefix) => url.pathname.startsWith(prefix));
  if (url.pathname.startsWith('/_next/static/') || publicAsset) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const immutable = /\bimmutable\b/.test(response.headers.get('Cache-Control') ?? '');
            if (response.ok && (immutable || publicAsset)) {
              const copy = response.clone();
              caches.open(VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});
