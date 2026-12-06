// 서비스 워커: "홈 화면에 추가"(앱 설치)를 위한 최소 구성
// 데이터는 항상 서버(RDS)에서 새로 받아오고, 화면 파일만 오프라인 대비용으로 저장
const CACHE = 'homeobject-v2';
const ASSETS = ['/css/style.css', '/js/common.js', '/js/item-sheet.js', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.origin !== location.origin) return;
  // 네트워크 우선, 실패하면 저장된 파일
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
