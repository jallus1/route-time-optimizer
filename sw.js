// Keeps a copy of the app's own files so it still opens on a weak connection.
// Always tries the network first, so a new version on GitHub shows up right away.
// Maps and routes come from other websites and still need the internet.
const CACHE = 'daggara';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, { cache: 'no-cache' }); // asks GitHub whether the file changed
      if (response.ok) event.waitUntil(cache.put(request, response.clone()));
      return response;
    } catch (error) {
      const copy = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
      if (copy) return copy;
      throw error;
    }
  })());
});
