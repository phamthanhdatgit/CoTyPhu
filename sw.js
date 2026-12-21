// Service Worker — Cờ Tỷ Phú Việt Nam: Phiên bản Bốn Mùa (PWA)
const CACHE_NAME = 'cotyphu-bonmua-v3.2';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/src/styles.css',
  '/src/main.js',
  '/src/data/boardData.js',
  '/src/data/cardsData.js',
  '/src/audio/soundEngine.js',
  '/src/fx/weatherCanvas.js',
  '/src/fx/dice3d.js',
  '/src/engine/gameEngine.js',
  '/src/net/roomClient.js',
  '/src/net/voiceChat.js',
  '/public/icon.svg',
  '/public/icon-192.png',
  '/public/icon-512.png',
  '/public/center-day.jpg',
  '/public/center-night.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Không bao giờ cache API hoặc kênh SSE thời gian thực
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname === '/healthz') {
    return;
  }

  // Chỉ cache tài nguyên cùng origin (bỏ qua font/external)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Chiến lược Network-First: luôn ưu tiên bản mới nhất khi có mạng, rớt mạng thì lấy từ cache
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
