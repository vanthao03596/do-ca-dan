import { expect, test } from 'vitest'
import { assertDownloadSize, serviceWorkerSource, versionOf } from '../offline.ts'

const BASE = 'https://someone.github.io/do-ca-dan/'
const FILES = ['./', 'index.html', 'assets/index-a1.js', 'assets/tap-b2.wav']

interface Fetched { url: string, cache?: string }

/** Runs the generated worker against small fakes, on a site that holds `pages`. */
function startWorker(files: string[], version: string, pages: Record<string, string>, stored: string[] = []) {
  const stores = new Map(stored.map((name) => [name, new Map<string, Response>()]))
  const fetched: Fetched[] = []
  const site = { online: true, pages, stores, fetched, skipped: false, claimed: false }
  const listeners: Record<string, (event: object) => void> = {}

  const fetch = async (request: Fetched, init?: { cache: string }) => {
    fetched.push({ url: request.url, cache: init?.cache ?? request.cache })
    if (!site.online) throw new TypeError('Failed to fetch')
    const body = pages[request.url.split('?')[0]]
    return body === undefined ? new Response('', { status: 404 }) : new Response(body)
  }
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (url: string, { cacheName }: { cacheName: string }) => stores.get(cacheName)?.get(url)?.clone(),
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, Response>()
      stores.set(name, store)
      return {
        addAll: async (requests: Request[]) => {
          const responses = await Promise.all(requests.map((request) => fetch(request)))
          if (responses.some(({ ok }) => !ok)) throw new TypeError('Request failed')
          requests.forEach(({ url }, i) => store.set(url, responses[i]))
        },
      }
    },
  }
  const self = {
    location: { href: `${BASE}sw.js` },
    addEventListener: (type: string, listener: (event: object) => void) => { listeners[type] = listener },
    skipWaiting: async () => { site.skipped = true },
    clients: { claim: async () => { site.claimed = true } },
  }
  new Function('self', 'caches', 'fetch', serviceWorkerSource(files, version))(self, caches, fetch)

  const run = async (type: string) => {
    let work: Promise<unknown> | undefined
    listeners[type]({ waitUntil: (promise: Promise<unknown>) => { work = promise } })
    await work
  }
  /** The text the worker answers with, or undefined when it leaves the request to the browser. */
  const ask = async (url: string, { mode = 'no-cors', method = 'GET' } = {}) => {
    let answer: Promise<Response> | undefined
    listeners.fetch({
      request: { url, mode, method },
      respondWith: (response: Promise<Response>) => { answer = response },
    })
    return answer && (await answer).text()
  }
  return { site, run, ask }
}

const online = () => Object.fromEntries(FILES.map((file) => [new URL(file, BASE).href, `v1 ${file}`]))

test('stores every file fresh from the network, then takes over at once', async () => {
  const { site, run } = startWorker(FILES, 'one', online())
  await run('install')
  expect(site.fetched).toEqual(FILES.map((file) => ({ url: new URL(file, BASE).href, cache: 'reload' })))
  expect([...site.stores.get('do-ca-dan-one')!.keys()]).toEqual(FILES.map((file) => new URL(file, BASE).href))
  expect(site.skipped).toBe(true)
  await run('activate')
  expect(site.claimed).toBe(true)
})

test('a missing file fails the install', async () => {
  const { site, run } = startWorker([...FILES, 'gone.png'], 'one', online())
  await expect(run('install')).rejects.toThrow()
  expect(site.stores.get('do-ca-dan-one')?.size).toBe(0)
  expect(site.skipped).toBe(false)
})

test('deletes only the old stores of this game', async () => {
  const { site, run } = startWorker(FILES, 'two', online(), ['do-ca-dan-one', 'another-game-one'])
  await run('install')
  await run('activate')
  expect([...site.stores.keys()]).toEqual(['another-game-one', 'do-ca-dan-two'])
})

test('a page comes from the network, and without one from the store, whatever its query', async () => {
  const { site, run, ask } = startWorker(FILES, 'one', online())
  await run('install')
  site.pages[BASE] = 'v2 page'
  expect(await ask(`${BASE}?player=2`, { mode: 'navigate' })).toBe('v2 page')
  expect(site.fetched.at(-1)).toEqual({ url: `${BASE}?player=2`, cache: 'no-cache' })
  site.online = false
  expect(await ask(`${BASE}?player=2`, { mode: 'navigate' })).toBe('v1 ./')
})

test('a listed file comes from the store, or from the network when the browser dropped it', async () => {
  const { site, run, ask } = startWorker(FILES, 'one', online())
  await run('install')
  const url = `${BASE}assets/tap-b2.wav`
  site.pages[url] = 'v2'
  expect(await ask(url)).toBe('v1 assets/tap-b2.wav')
  site.stores.clear()
  expect(await ask(url)).toBe('v2')
})

test('leaves other origins, other files and other methods alone', async () => {
  const { run, ask } = startWorker(FILES, 'one', online())
  await run('install')
  expect(await ask('https://example.com/', { mode: 'navigate' })).toBeUndefined()
  expect(await ask('https://example.com/do-ca-dan/index.html')).toBeUndefined()
  expect(await ask(`${BASE}assets/unknown.png`)).toBeUndefined()
  expect(await ask(BASE, { mode: 'navigate', method: 'POST' })).toBeUndefined()
})

test('another list gives another version', async () => {
  const version = await versionOf(FILES)
  expect(version).toMatch(/^[0-9a-f]+$/)
  expect(await versionOf([...FILES])).toBe(version)
  expect(await versionOf([...FILES, 'new.png'])).not.toBe(version)
  expect(serviceWorkerSource(FILES, version)).toContain(version)
})

test('a build of 5 MB or more is refused, with its size and its largest files', () => {
  const limit = 5 * 1024 * 1024
  const small = { name: 'index.html', size: 1024 }
  expect(() => assertDownloadSize([small, { name: 'a.js', size: limit - 1025 }])).not.toThrow()
  expect(() => assertDownloadSize([small, { name: 'a.js', size: limit - 1024 }]))
    .toThrow(/5\.00 MB.*\n.*a\.js.*\n.*index\.html/)
})
