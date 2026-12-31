/* Keeps the whole app in the browser. vite.config.ts fills in the version and the files when it builds. */
const CACHE = 'customer-announcements-' + '__VERSION__'
const FILES = ['__FILES__']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('customer-announcements-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

/** Sounds are asked for in parts. */
async function part(response, range) {
  const [, from, to] = /bytes=(\d*)-(\d*)/.exec(range) ?? []
  const blob = await response.blob()
  const start = from ? Number(from) : blob.size - Number(to)
  const end = from && to ? Math.min(Number(to), blob.size - 1) : blob.size - 1
  const headers = { 'Content-Type': response.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${start}-${end}/${blob.size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' }
  return new Response(blob.slice(start, end + 1), { status: 206, headers })
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const saved = await cache.match(request.mode === 'navigate' ? 'index.html' : request.url, { ignoreSearch: true })
      if (!saved) return fetch(request)
      const range = request.headers.get('range')
      return range ? part(saved, range) : saved
    })(),
  )
})
