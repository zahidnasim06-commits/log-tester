/* Log. offline support.
   Network first: when online you always get the newest version; the copy kept here is only used with no signal.
   Only the app's own files are kept (the page, its icon and the barbell pictures). Your logged data lives in the browser's
   storage and is never touched or cached by this file. */
const CACHE = 'log-shell-v6';
const IMGS = ["./img/b/dumbbell.webp", "./img/c/kg1.25.webp", "./img/c/kg10.webp", "./img/c/kg15.webp", "./img/c/kg2.5.webp", "./img/c/kg20.webp", "./img/c/kg25.webp", "./img/c/kg5.webp", "./img/c/lb10.webp", "./img/c/lb2.5.webp", "./img/c/lb25.webp", "./img/c/lb35.webp", "./img/c/lb45.webp", "./img/c/lb5.webp", "./img/c/sleeve.webp", "./img/c/spring.webp"];
const SHELL = ['./', './index.html', './icon.png', ...IMGS];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/img\/[bc]\/[^/]+\.webp$/.test(url.pathname)) {           // barbell pictures never change: cache first
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(res => { if (res && res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; })));
    return;
  }
  const isShell = req.mode === 'navigate' || /\/$|\.html$|icon\.png$/.test(url.pathname);
  if (!isShell) return;
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy)); }
        return res;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req).then(m => m || caches.match('./index.html')))
  );
});
