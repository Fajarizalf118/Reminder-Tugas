const CACHE_PREFIX = `tera-pwa:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const ROOT_URL = new URL('./', self.registration.scope).href;
const INDEX_URL = new URL('./index.html', self.registration.scope).href;
const MANIFEST_URL = new URL('./manifest.webmanifest', self.registration.scope).href;
const ICON_URL = new URL('./tera-icon.svg', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(
      [INDEX_URL, MANIFEST_URL, ICON_URL].map(
        url => new Request(url, { cache: 'reload' })
      )
    );
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  url.search = '';
  url.hash = '';

  if (
    request.mode === 'navigate' &&
    (url.href === ROOT_URL || url.href === INDEX_URL)
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request);
        if (response.ok) {
          try {
            await cache.put(INDEX_URL, response.clone());
          } catch (error) {
            console.warn('TERA: cache halaman tidak dapat diperbarui.', error);
          }
          return response;
        }
        if (response.status < 500) return response;
        return (await cache.match(INDEX_URL)) || response;
      } catch {
        return (await cache.match(INDEX_URL)) ||
          new Response('TERA belum tersedia offline. Buka sekali saat online.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  if (url.href === MANIFEST_URL || url.href === ICON_URL) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(url.href)) || response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(url.href)) || Response.error();
      }
    })());
  }
});
