// Service worker aplikasi penjual. Scope-nya /penjual/ (atau root saat dev),
// terpisah dari cache aplikasi pembeli di origin yang sama.
const CACHE_NAME = 'sukantin-penjual-v1';
// URL relatif di-resolve terhadap lokasi sw.js, jadi works di subpath
// (mis. GitHub Pages /SUKAntin/penjual/) maupun di root.
const PRECACHE = [
  './manifest.webmanifest',
  './fonts/plus-jakarta-sans-var.woff2',
  './icons/sukantin-icon.svg',
  './icons/sukantin-192.png',
  './icons/sukantin-512.png',
  './images/hero-geprek.jpg',
  './images/stall-nasi.jpg',
  './images/stall-drinks.jpg',
  './images/stall-soup.jpg',
  './images/stall-snacks.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE);
    const shellResponse = await fetch('./');
    if (shellResponse.ok) {
      await cache.put('./', shellResponse.clone());
      const shellHtml = await shellResponse.text();
      const assets = [...shellHtml.matchAll(/(?:src|href)="([^"]+)"/g)]
        .map((match) => match[1])
        .filter((asset) => asset.includes('/assets/'));
      await Promise.all(assets.map(async (asset) => {
        try {
          const response = await fetch(asset);
          if (response.ok) await cache.put(asset, response);
        } catch {
          // Tetap lanjut walau ada aset opsional yang gagal di-cache.
        }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys
      .filter((key) => key.startsWith('sukantin-penjual-') && key !== CACHE_NAME)
      .map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Network-first; shell offline tidak pernah ditimpa respons navigasi.
    event.respondWith(fetch(request).catch(() => caches.match('./')));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      if (response && response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    });
  }));
});
