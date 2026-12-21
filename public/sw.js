const CACHE_NAME = 'sukantin-shell-v5';
// URL relatif di-resolve terhadap lokasi sw.js, jadi works di subpath
// (mis. GitHub Pages /SUKAntin/) maupun di root.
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
          // Keep installation available even if an optional asset cannot be cached.
        }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys
      .filter((key) => key.startsWith('sukantin-') && key !== CACHE_NAME && !key.startsWith('sukantin-penjual-'))
      .map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Aplikasi penjual punya service worker sendiri di scope /penjual/. Jangan
  // tangani request-nya dari sini, agar fallback offline tidak menampilkan
  // shell aplikasi pembeli.
  const sellerPath = new URL('penjual/', self.registration.scope).pathname;
  if (url.pathname.startsWith(sellerPath)) return;

  if (request.mode === 'navigate') {
    // Network-first, tetapi respons navigasi TIDAK ditulis ulang ke shell:
    // halaman error atau aplikasi lain di origin yang sama (penjual) tidak
    // boleh menggantikan shell offline yang sudah di-precache saat install.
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
