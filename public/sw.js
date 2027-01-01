// Auralis offline shell: pages and app files are kept so the app opens without internet. Songs live in IndexedDB.
const SHELL = 'auralis-shell-v1';
const IMAGES = 'auralis-img-v1';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    for (const page of ['/', '/library']) {
      const res = await fetch(page).catch(() => null);
      if (!res || !res.ok) continue;
      const html = await res.clone().text();
      await cache.put(page, res);
      const files = [...new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || [])];
      await Promise.all(files.map((f) => cache.add(f).catch(() => undefined)));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('auralis-') && k !== SHELL && k !== IMAGES) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function trim(cache, max) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(k);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;

  if (same && url.pathname.startsWith('/_next/static/')) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }
  // pages: always the network first, the kept copy only when there is none
  if (req.mode === 'navigate' && same && !url.pathname.startsWith('/auth') && !url.pathname.startsWith('/api')) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(url.pathname, res.clone());
        return res;
      } catch {
        return (await cache.match(url.pathname)) || (await cache.match('/library')) || Response.error();
      }
    })());
    return;
  }
  if (req.destination === 'image') {
    e.respondWith((async () => {
      const cache = await caches.open(IMAGES);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') { cache.put(req.url, res.clone()).then(() => trim(cache, 250)).catch(() => undefined); }
      return res;
    })());
  }
});
