import { afterEach, expect, test, vi } from 'vitest'
import { assertDownloadSize, filesToStore, offline, serviceWorkerSource, versionOf } from '../offline.ts'

const BASE = 'https://someone.github.io/do-ca-dan/'
const FILES = ['./', 'index.html', 'assets/index-a1.js', 'assets/tap-b2.wav']

afterEach(() => { vi.useRealTimers() })

interface Fetched { url: string, cache?: string }

/** Runs the generated worker against small fakes, on a site that holds `pages`. */
function startWorker(files: string[], version: string, pages: Record<string, string>, stored: string[] = []) {
  const stores = new Map(stored.map((name) => [name, new Map<string, Response>()]))
  const fetched: Fetched[] = []
  const site = { online: true, hangs: false, status: 200, pages, stores, fetched, skipped: false, claimed: false }
  const listeners: Record<string, (event: object) => void> = {}

  const fetch = async (request: Fetched, init?: { cache: string }) => {
    fetched.push({ url: request.url, cache: init?.cache ?? request.cache })
    if (site.hangs) return new Promise<Response>(() => {})
    if (!site.online) throw new TypeError('Failed to fetch')
    const body = pages[request.url.split('?')[0]]
    return body === undefined ? new Response('', { status: 404 }) : new Response(body, { status: site.status })
  }
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (url: string, { cacheName }: { cacheName?: string } = {}) => {
      const searched = cacheName === undefined ? [...stores.values()] : [stores.get(cacheName)]
      return searched.find((store) => store?.has(url))?.get(url)?.clone()
    },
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

test('deletes the old stores of this game, except the latest', async () => {
  const stored = ['do-ca-dan-one', 'do-ca-dan-two', 'another-game-one']
  const { site, run } = startWorker(FILES, 'three', online(), stored)
  await run('install')
  await run('activate')
  expect([...site.stores.keys()]).toEqual(['do-ca-dan-two', 'another-game-one', 'do-ca-dan-three'])
})

test('a page of the version before still finds its files after the update', async () => {
  const { site, run, ask } = startWorker(FILES, 'two', online(), ['do-ca-dan-one'])
  const old = site.stores.get('do-ca-dan-one')!
  old.set(`${BASE}assets/tap-old.wav`, new Response('old tap'))
  old.set(`${BASE}index.html`, new Response('old page'))
  await run('install')
  await run('activate')
  expect(await ask(`${BASE}assets/tap-old.wav`)).toBe('old tap')
  expect(await ask(`${BASE}index.html`)).toBe('v1 index.html')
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

test('a stored page answers when the network hangs, after 3 seconds', async () => {
  const { site, run, ask } = startWorker(FILES, 'one', online())
  await run('install')
  vi.useFakeTimers()
  site.hangs = true
  let text: string | undefined
  void ask(BASE, { mode: 'navigate' }).then((answer) => { text = answer })
  await vi.advanceTimersByTimeAsync(2999)
  expect(text).toBeUndefined()
  await vi.advanceTimersByTimeAsync(1)
  expect(text).toBe('v1 ./')
})

test('without a stored page a hanging network is waited for', async () => {
  const { site, ask } = startWorker(FILES, 'one', online())
  vi.useFakeTimers()
  site.hangs = true
  const answered = vi.fn()
  void ask(BASE, { mode: 'navigate' }).then(answered, answered)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(site.fetched).toHaveLength(1)
  expect(answered).not.toHaveBeenCalled()
})

test('a stored page replaces a server error, but not a missing page', async () => {
  const { site, run, ask } = startWorker(FILES, 'one', online())
  site.pages[BASE] = 'v1 ./'
  await run('install')
  site.pages[BASE] = 'answer of the server'
  for (const [status, answer] of [[500, 'v1 ./'], [503, 'v1 ./'], [404, 'answer of the server']] as const) {
    site.status = status
    expect(await ask(BASE, { mode: 'navigate' })).toBe(answer)
  }
  site.stores.clear()
  site.status = 503
  expect(await ask(BASE, { mode: 'navigate' })).toBe('answer of the server')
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

test('leaves other sites, other games and other methods alone', async () => {
  const { site, run, ask } = startWorker(FILES, 'one', online())
  await run('install')
  expect(await ask('https://example.com/', { mode: 'navigate' })).toBeUndefined()
  expect(await ask('https://example.com/do-ca-dan/index.html')).toBeUndefined()
  expect(await ask('https://someone.github.io/another-game/index.html')).toBeUndefined()
  expect(await ask(BASE, { mode: 'navigate', method: 'POST' })).toBeUndefined()
  site.pages[`${BASE}assets/unknown.png`] = 'from the network'
  expect(await ask(`${BASE}assets/unknown.png`)).toBe('from the network')
})

test('the list holds the page and every file of the build that a web server hands out', () => {
  expect(filesToStore(['sw.js', 'index.html', 'assets/b #1?.png', '.nojekyll', 'assets/.DS_Store', 'assets/a.js']))
    .toEqual(['./', 'assets/a.js', 'assets/b%20%231%3F.png', 'index.html'])
})

test('the plugin lists what is in the folder, and a changed file gives another version', async () => {
  const first = await buildWorker({ 'index.html': 'page', 'icon.png': 'one', 'assets/a.js': 'code' })
  expect(first).toContain(JSON.stringify(['./', 'assets/a.js', 'icon.png', 'index.html'], null, 2))
  expect(await buildWorker({ 'index.html': 'page', 'icon.png': 'one', 'assets/a.js': 'code' })).toBe(first)
  expect(await buildWorker({ 'index.html': 'page', 'icon.png': 'two', 'assets/a.js': 'code' })).not.toBe(first)
})

/** Runs the plugin on a folder that holds `files`. Returns the text of sw.js. */
async function buildWorker(files: Record<string, string>): Promise<string> {
  const written: Record<string, string> = {}
  const fs = {
    readdir: async (folder: string) => {
      const inside = Object.keys(files).map((file) => `dist/${file}`).filter((name) => name.startsWith(`${folder}/`))
      const names = new Set(inside.map((name) => name.slice(folder.length + 1).split('/')[0]))
      return [...names].map((name) => ({ name, isDirectory: () => !(`${folder}/${name}`.slice(5) in files) }))
    },
    readFile: async (name: string) => new TextEncoder().encode(files[name.slice(5)]),
    writeFile: async (name: string, text: string) => { written[name] = text },
  }
  const writeBundle = offline().writeBundle as unknown as (this: object, options: object) => Promise<void>
  await writeBundle.call({ fs }, { dir: 'dist' })
  return written['dist/sw.js']
}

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
