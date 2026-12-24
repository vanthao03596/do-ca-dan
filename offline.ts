import type { Plugin } from 'vite'

/** First download limit (T-07). */
const MAX_BYTES = 5 * 1024 * 1024

interface BuiltFile { name: string, size: number }

/** Adds a service worker to the build, so the game plays without a network after the first visit. */
export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    // After Vite's own plugins, so that index.html is in the bundle too.
    enforce: 'post',
    async generateBundle(_, bundle) {
      const files = ['./', 'favicon.svg', ...Object.keys(bundle).sort()]
      // The other names carry a hash of their content; index.html does not, so its text counts as well.
      const page = bundle['index.html']
      const pageText = page?.type === 'asset' ? String(page.source) : ''
      const version = await versionOf([...files, pageText])
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(files, version) })
    },
    // Reads the folder and not the bundle, because files from public/ are only in the folder.
    async writeBundle({ dir }) {
      const { fs } = this
      const list = async (folder: string): Promise<BuiltFile[]> => {
        const entries = await fs.readdir(folder, { withFileTypes: true })
        const found = entries.map(async (entry) => {
          const name = `${folder}/${entry.name}`
          return entry.isDirectory() ? list(name) : [{ name, size: (await fs.stat(name)).size }]
        })
        return (await Promise.all(found)).flat()
      }
      assertDownloadSize(await list(dir!))
    },
  }
}

export async function versionOf(parts: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(parts)))
  return [...new Uint8Array(digest, 0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function assertDownloadSize(files: BuiltFile[]): void {
  const total = files.reduce((sum, { size }) => sum + size, 0)
  if (total < MAX_BYTES) return
  const largest = files.toSorted((a, b) => b.size - a.size).slice(0, 5)
  throw new Error([
    `The build is ${megabytes(total)}, it must stay under ${megabytes(MAX_BYTES)}. Largest files:`,
    ...largest.map(({ name, size }) => `  ${megabytes(size)}  ${name}`),
  ].join('\n'))
}

function megabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** The text of sw.js. `files` are paths relative to it; './' is the page itself. */
export function serviceWorkerSource(files: string[], version: string): string {
  return `// All projects of a GitHub Pages user share one origin, so the prefix marks the stores of this game.
const PREFIX = 'do-ca-dan-'
const STORE = PREFIX + ${JSON.stringify(version)}
const urlOf = (file) => new URL(file, self.location.href).href
const PAGE = urlOf('./')
const FILES = ${JSON.stringify(files, null, 2)}.map(urlOf)

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(activate()))

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== new URL(PAGE).origin) return
  if (request.mode === 'navigate') event.respondWith(answerPage(request))
  else if (FILES.includes(request.url)) event.respondWith(answerFile(request))
})

async function install() {
  const store = await caches.open(STORE)
  // GitHub Pages lets browsers keep files for 10 minutes; 'reload' keeps an old page out of a new store.
  await store.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))
  await self.skipWaiting()
}

async function activate() {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== STORE).map((name) => caches.delete(name)))
  await self.clients.claim()
}

async function answerPage(request) {
  try {
    return await fetch(request, { cache: 'no-cache' })
  } catch (error) {
    const stored = await caches.match(PAGE, { cacheName: STORE })
    if (stored) return stored
    throw error
  }
}

async function answerFile(request) {
  return (await caches.match(request.url, { cacheName: STORE })) ?? fetch(request)
}
`
}
