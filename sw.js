// 浪浪雷達 service worker：讓 App 打開更快、也能離線開啟。
// 每次更新程式後，把 VERSION 加 1，使用者就會拿到新版。
const VERSION = 'v60';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
// 這些外部檔案的網址都帶版本號，內容不會變，存一次就一直用快取（不用每次重抓）
const IMMUTABLE = [/^https:\/\/unpkg\.com\/leaflet@/, /^https:\/\/www\.gstatic\.com\/firebasejs\//, /^https:\/\/fonts\.gstatic\.com\//];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== 'ext').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const put = (name, req, res) => { if (res && (res.ok || res.type === 'opaque')) { const c = res.clone(); caches.open(name).then(x => x.put(req, c)); } return res; };
const cacheFirst = (req, name) => caches.match(req).then(hit => hit || fetch(req).then(r => put(name, req, r)));
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) {
    if (IMMUTABLE.some(re => re.test(req.url))) e.respondWith(cacheFirst(req, 'ext'));
    return; // Firebase 資料、地圖圖磚等不攔截
  }
  // 帶 ?v= 的程式檔：每個版本內容固定，直接用快取
  if (u.searchParams.has('v')) { e.respondWith(cacheFirst(req, VERSION)); return; }
  // 頁面本身：先拿網路最新版，網路慢（超過 2.5 秒）或離線就先用快取
  if (req.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) {
    const net = fetch(req, { cache: 'no-cache' }).then(r => put(VERSION, req, r));
    e.respondWith(Promise.race([net, new Promise(ok => setTimeout(ok, 2500))]).then(r => r || caches.match(req).then(c => c || net)).catch(() => caches.match(req)));
    return;
  }
  // 其他（圖示、圖鑑資料）：先用快取，同時在背景更新
  e.respondWith(caches.match(req).then(hit => { const net = fetch(req, { cache: 'no-cache' }).then(r => put(VERSION, req, r)).catch(() => hit); return hit || net; }));
});
