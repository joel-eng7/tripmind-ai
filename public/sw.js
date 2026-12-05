const SHELL_CACHE = 'tripmind-shell-v2'
const RUNTIME_CACHE = 'tripmind-runtime-v2'
const TILE_CACHE = 'tripmind-map-tiles-v1'

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/tripmind-logo.jpg',
  '/favicon.svg',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => {
      return cache.addAll(PRECACHE_URLS).catch(() => undefined)
    }),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE && k !== TILE_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Skip API & third-party analytics/non-GET requests
  if (url.pathname.startsWith('/api/')) return

  // Serve cached OSM map tiles from explicit offline tile store if present
  if (url.hostname.includes('tile.openstreetmap.org')) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        if (cached) return cached
        try {
          return await fetch(request)
        } catch {
          return new Response('', { status: 503, statusText: 'Tile unavailable offline' })
        }
      }),
    )
    return
  }

  // SPA navigation requests -> network first, fallback cleanly to cached /index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone()
          caches.open(SHELL_CACHE).then((c) => c.put('/index.html', clone)).catch(() => {})
          return response
        })
        .catch(async () => {
          const cached = await caches.match('/index.html')
          return (
            cached ||
            new Response('Offline — open TripMind AI Offline page from cached shell.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain' },
            })
          )
        }),
    )
    return
  }

  // Same-origin built JS/CSS/media assets -> stale-while-revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request)
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(request, res.clone()).catch(() => {})
            }
            return res
          })
          .catch(() => null)
        return cached || (await networkPromise) || new Response('', { status: 504 })
      }),
    )
  }
})
