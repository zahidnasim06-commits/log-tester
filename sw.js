/* Log. offline support. Written by build.mjs from src/sw.js.
   The page is network first: online you always get the newest version. Its code and styles carry the build in their address, so a page
   only ever runs with the files it was built with. A new version is kept only once every file has arrived; until then the old one stays.
   Your logged data lives in the browser's storage and is never touched or cached by this file. */
const BUILD = 'c86cf163f9';
const CACHE = 'log-shell-' + BUILD;
const CORE = ['./index.html', './app.js?v=' + BUILD, './app.css?v=' + BUILD];
const EXTRA = ['./icon.png', './img/b/dumbbell.webp', './fonts/saira-normal.woff2', './fonts/saira-italic.woff2'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const page = await fetch('./index.html', { cache: 'no-store' }), html = await page.clone().text();
    if (!page.ok || !html.includes(BUILD)) throw new Error('page is from another build');
    await c.put('./index.html', page);
    await c.addAll(CORE.slice(1));
    await c.addAll(EXTRA).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('log-shell-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-store' }).then(res => res && res.ok ? res : caches.match('./index.html').then(m => m || res))
      .catch(() => caches.match('./index.html')));
    return;
  }
  /* the barcode reader is big and rarely changes: kept apart so updates don't fetch it again */
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.open('log-vendor-1').then(async c => { const m = await c.match(req); if (m) return m; const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; }));
    return;
  }
  /* code, styles, pictures and fonts never change at one address: kept copy first */
  if (/\/app\.(js|css)$|\/icon\.png$|\/img\/b\/[^/]+\.webp$|\/fonts\/[^/]+\.woff2$/.test(url.pathname))
    e.respondWith(caches.match(req).then(m => m || fetch(req)));
});
