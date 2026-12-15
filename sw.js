/* Log. offline support.
   Network first: when online you always get the newest version; the copy kept here is only used with no signal.
   Only the app's own files are kept (the page and its icon). Your logged data lives in the browser's
   storage and is never touched or cached by this file. */
const CACHE = 'log-shell-v1';
const SHELL = ['./', './index.html', './icon.png'];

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
