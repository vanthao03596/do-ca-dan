import type { Plugin } from 'vite'

/** First download limit (T-07). */
const MAX_BYTES = 5 * 1024 * 1024

/** How long a page may take to arrive when there is a stored one to show instead. */
const PAGE_WAIT_MS = 3000
const WORKER_FILE = 'sw.js'

interface BuiltFile { name: string, size: number }

/** Adds a service worker to the build, so the game plays without a network after the first visit. */
export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    // Reads the folder and not the bundle: only the folder has the files from public/, and a listed file
    // that is missing would fail the install.
    async writeBundle({ dir }) {
      const { fs } = this
      const list = async (folder: string): Promise<string[]> => {
        const entries = await fs.readdir(folder, { withFileTypes: true })
        const found = entries.map(async (entry) => {
          const path = `${folder}/${entry.name}`
          return entry.isDirectory() ? list(path) : [path]
        })
        return (await Promise.all(found)).flat()
      }
      const read = async (path: string) => {
        const bytes = await fs.readFile(path)
        return { name: path.slice(dir!.length + 1), size: bytes.length, hash: await hashOf(bytes) }
      }
      const files = await Promise.all((await list(dir!)).sort().map(read))
      const stored = files.filter(({ name }) => isStored(name))
      // Not every name carries a hash of its content, so the content counts as well.
      const version = await versionOf(stored.flatMap(({ name, hash }) => [name, hash]))
      const worker = serviceWorkerSource(filesToStore(files.map(({ name }) => name)), version)
      await fs.writeFile(`${dir}/${WORKER_FILE}`, worker)
      assertDownloadSize([...files, { name: WORKER_FILE, size: new TextEncoder().encode(worker).length }])
    },
  }
}

/** The addresses the worker stores, for the files of a build. './' is the page itself. */
export function filesToStore(names: string[]): string[] {
  const addresses = names.filter(isStored).map((name) => encodeURI(name).replace(/[?#]/g, encodeURIComponent))
  return ['./', ...addresses.sort()]
}

/** GitHub Pages does not get files whose name starts with a dot. */
function isStored(name: string): boolean {
  return name !== WORKER_FILE && !name.split('/').some((part) => part.startsWith('.'))
}

export async function versionOf(parts: string[]): Promise<string> {
  return hashOf(new TextEncoder().encode(JSON.stringify(parts)))
}

async function hashOf(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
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
  if (request.method !== 'GET' || !request.url.startsWith(PAGE)) return
  event.respondWith(request.mode === 'navigate' ? answerPage(request) : answerFile(request))
})

async function install() {
  const store = await caches.open(STORE)
  // GitHub Pages lets browsers keep files for 10 minutes; 'reload' keeps an old page out of a new store.
  await store.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))
  await self.skipWaiting()
}

async function activate() {
  const names = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== STORE)
  // The latest one stays: a page of that version may still be loading, and the server no longer has its files.
  await Promise.all(names.slice(0, -1).map((name) => caches.delete(name)))
  await self.clients.claim()
}

async function answerPage(request) {
  const stored = await caches.match(PAGE, { cacheName: STORE }).catch(() => undefined)
  const fresh = fetch(request, { cache: 'no-cache' })
  if (!stored) return fresh
  // A bad connection can hang without an error, and a broken server still answers.
  const usable = fresh.then((response) => response.status < 500 ? response : stored, () => stored)
  const late = new Promise((resolve) => setTimeout(resolve, ${PAGE_WAIT_MS}, stored))
  return Promise.race([usable, late])
}

async function answerFile(request) {
  return (await caches.match(request.url, { cacheName: STORE }))
    // For a page of the version before.
    ?? (await caches.match(request.url))
    ?? fetch(request)
}
`
}
