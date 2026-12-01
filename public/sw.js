// Gakuzen service worker — only for the installed app's "You're offline"
// page. Every page and every piece of data still comes fresh from the
// internet (nothing else is stored), so students never see old results.
const CACHE = 'gakuzen-offline-v1'
const OFFLINE_URL = '/offline'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, '/brand/logo-mark.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Opening a page without internet → the offline page instead of an error
// (and its logo from the saved copy).
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)))
  } else if (req.method === 'GET' && new URL(req.url).pathname === '/brand/logo-mark.png') {
    event.respondWith(fetch(req).catch(() => caches.match('/brand/logo-mark.png')))
  }
})
