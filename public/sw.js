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

// Phone notifications (migration 0044): show what the site sent, and open
// the right page when it is tapped.
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch (e) {
    d = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Gakuzen', {
      body: d.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: d.tag || undefined,
      data: { url: d.url || '/dashboard' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/dashboard', self.location.origin)
  if (url.origin !== self.location.origin) return
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c && 'navigate' in c) return c.navigate(url.href).then((w) => (w || c).focus())
      }
      return self.clients.openWindow(url.href)
    }),
  )
})
