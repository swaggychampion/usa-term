// Offline support: keeps a copy of the app on the phone so it opens with no signal.
const VERSION = 'usa-term-v19';
const SHELL = ['./', './index.html', './vendor/firebase.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const save = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(VERSION).then(c => c.put(req, copy));
  }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return; // Firebase traffic goes straight to the network
  if (same && url.pathname.includes('/learn/')) return; // the Learn app has its own offline script

  // Big files that rarely change: use the saved copy first.
  if (font || url.pathname.includes('/vendor/') || url.pathname.endsWith('.png')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => save(req, res))));
    return;
  }

  // The app page itself: try the network (for updates), fall back to the saved copy.
  e.respondWith(
    Promise.race([
      fetch(req).then(res => save(req, res)),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 4000))
    ]).catch(() =>
      caches.match(req, { ignoreSearch: true })
        .then(hit => hit || caches.match('./index.html'))
    )
  );
});
