/**
 * Service worker: an offline shell.
 *
 * Static assets are cache-first so the app opens with no network at all;
 * everything else goes to the network. Firebase and API traffic is never
 * cached — stale auth or stale messages are worse than none.
 */

const CACHE = 'fixitlib-v2'
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/styles/tokens.css',
  '/styles/app.css',
  '/styles/web.css',
  '/js/main.js',
  '/js/ui.js',
  '/js/icons.js',
  '/js/router.js',
  '/js/state.js',
  '/js/components.js',
  '/js/web.js',
  '/js/inbox.js',
  '/js/data/catalog.js',
  '/js/lib/image.js',
  '/js/backend/index.js',
  '/js/backend/api.js',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // addAll is all-or-nothing: one 404 and the worker never installs, so
      // each file is cached on its own and a miss is survivable.
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const bypass =
    url.origin !== location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/sw.js'
  if (bypass) return

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) {
        // Refresh in the background so the next open is current.
        fetch(request)
          .then((res) => res.ok && caches.open(CACHE).then((c) => c.put(request, res.clone())))
          .catch(() => {})
        return hit
      }
      return fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(request, copy))
          }
          return res
        })
        .catch(() => caches.match('/index.html'))
    })
  )
})
