// OrderGo service worker. Its only job is to make the app installable and to
// show the last loaded page when the device is offline. Everything else
// (sign-in, Convex, uploads) goes straight to the network.
//
// Pages are network-first: a deploy is visible on the next load, never stuck
// behind an old cached copy. Bump CACHE_NAME to drop old caches.
const CACHE_NAME = 'ordergo-v2'

self.addEventListener('install', function () {
  self.skipWaiting()
})

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(
          names
            .filter(function (name) { return name !== CACHE_NAME })
            .map(function (name) { return caches.delete(name) })
        )
      })
      .then(function () { return self.clients.claim() })
  )
})

self.addEventListener('fetch', function (event) {
  const request = event.request
  // Only full page loads of this site; leave everything else alone.
  if (request.method !== 'GET' || request.mode !== 'navigate') return
  if (new URL(request.url).origin !== self.location.origin) return

  event.respondWith(
    fetch(request)
      .then(function (response) {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy) })
        }
        return response
      })
      .catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || new Response('You are offline. Reconnect and reload.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        })
      })
  )
})
