// Offline support for Learn. The app shell is saved on install;
// the Python files (~13 MB) are saved the first time they're fetched.
const VERSION = 'learn-v1';
const SHELL = ['./', './index.html', './py-worker.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('learn-') && k !== VERSION && k !== 'learn-py').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Python runtime lives in its own cache so app updates don't re-download 13 MB.
const PY = 'learn-py';

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin !== location.origin && !font) return;

  // Python files and fonts: saved copy first.
  if (url.pathname.includes('/learn/py/') || font) {
    const name = font ? VERSION : PY;
    e.respondWith(caches.open(name).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
    return;
  }

  // App files: network first (so updates arrive), saved copy if offline or slow.
  e.respondWith(
    Promise.race([
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000))
    ]).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
    )
  );
});
