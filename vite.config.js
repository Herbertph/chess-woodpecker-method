import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('.', import.meta.url))

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? listFiles(path) : [path]
  })
}

/**
 * Emits a service worker that precaches the built site, so a reopened page
 * works offline after the first visit (AC-16).
 */
function offlineCachePlugin() {
  return {
    name: 'woodpecker-offline-cache',
    apply: 'build',
    closeBundle() {
      const outDir = join(root, 'dist')
      const assets = listFiles(outDir)
        .map((file) => './' + relative(outDir, file).split(sep).join('/'))
        .filter((file) => file !== './sw.js')
      const source = `const CACHE = 'woodpecker-static-v1'
const ASSETS = ${JSON.stringify(assets, null, 2)}

const scope = self.registration.scope
const resolve = (path) => new URL(path, scope).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map(resolve)))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  event.respondWith(
    caches.match(event.request, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(event.request).catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match(resolve('./index.html'), { ignoreVary: true })
          }
          return Response.error()
        }),
    ),
  )
})
`
      writeFileSync(join(outDir, 'sw.js'), source)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [offlineCachePlugin()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
})
