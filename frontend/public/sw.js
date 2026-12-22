// Only local installation artwork is eligible for offline fallback.
const artwork = new Set(['/icon-180.png', '/icon-192.png', '/icon-512.png'])
self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !artwork.has(url.pathname) || url.search || request.headers.has('Range') ||
      request.headers.has('Authorization')) return

  event.respondWith((async () => {
    try {
      const response = await fetch(request)
      if (response.ok && response.headers.get('Content-Type')?.startsWith('image/png')) {
        const copy = response.clone()
        event.waitUntil(caches.open('chillmusic-artwork').then(cache => cache.put(request, copy)).catch(() => {}))
      }
      return response
    } catch (error) {
      const fallback = await caches.match(request, { cacheName: 'chillmusic-artwork' })
      if (fallback) return fallback
      throw error
    }
  })())
})
