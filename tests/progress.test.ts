import { expect, test } from 'vitest'
import { createProgressStore, levelTiles, OPEN_AHEAD } from '../src/session/progress.ts'
import type { Progress } from '../src/session/progress.ts'

const KEY = 'do-ca-dan:progress'
const ids = [1, 2, 3, 4, 5, 6, 7]
const states = (best: Progress['best']) => levelTiles(ids, { best, current: null }).map(({ state }) => state)
const memory = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => { values.set(k, v) },
  }
}
const deny = () => { throw new Error('denied') }

test('a new player can choose among the first three levels', () => {
  expect(states({})).toEqual(['open', 'open', 'open', 'locked', 'locked', 'locked', 'locked'])
})

test('skipping a level leaves two others to play', () => {
  expect(states({ 1: 3, 3: 1 })).toEqual(['won', 'open', 'won', 'open', 'open', 'locked', 'locked'])
})

test('after a win the next level is always open', () => {
  const seen = new Set<string>()
  const visit = (won: number[]) => {
    const key = won.toSorted().join()
    if (seen.has(key)) return
    seen.add(key)
    const tilesAfter = (levels: number[]) => levelTiles(ids, {
      best: Object.fromEntries(levels.map((id) => [id, 1])), current: null,
    })
    const open = tilesAfter(won).filter(({ state }) => state === 'open')
    expect(open).toHaveLength(Math.min(OPEN_AHEAD, ids.length - won.length))
    for (const { id } of open) {
      const next = tilesAfter([...won, id]).find((tile) => tile.id === id + 1)
      if (next) expect(next.state, `level ${next.id} after ${key} and ${id}`).not.toBe('locked')
      visit([...won, id])
    }
  }
  visit([])
  expect(seen).toContain(ids.join())
})

test('tiles carry the id and the best stars, in the order of the levels', () => {
  expect(levelTiles([4, 2, 9], { best: { 2: 3, 7: 1 }, current: 4 })).toEqual([
    { id: 4, state: 'open', stars: 0 }, { id: 2, state: 'won', stars: 3 }, { id: 9, state: 'open', stars: 0 },
  ])
})

test('keeps the better stars, also over two tabs', () => {
  const storage = memory()
  const [a, b] = [createProgressStore(storage, null), createProgressStore(storage, null)]
  a.win(1, 3); b.win(1, 1); b.win(2, 2); a.setCurrent(3)
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 1: 3, 2: 2 }, current: 3 })
})

test('a win leaves the level another tab started last', () => {
  const storage = memory()
  const [a, b] = [createProgressStore(storage, null), createProgressStore(storage, null)]
  a.setCurrent(1); b.setCurrent(2); a.win(1, 2)
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 1: 2 }, current: 2 })
})

test('shows what another tab has won and started since', () => {
  const storage = memory()
  const [a, b] = [createProgressStore(storage, null), createProgressStore(storage, null)]
  a.setCurrent(1); a.win(1, 2)
  b.win(1, 3); b.win(2, 1); b.setCurrent(3)
  expect(a.progress).toEqual({ best: { 1: 3, 2: 1 }, current: 3 })
})

test('what could not be written yet counts on top of what is stored', () => {
  const storage = memory()
  const full = createProgressStore({ getItem: storage.getItem, setItem: deny }, null)
  const other = createProgressStore(storage, null)
  full.setCurrent(4); full.win(4, 1)
  other.setCurrent(2); other.win(2, 3); other.win(4, 2)
  expect(full.progress).toEqual({ best: { 2: 3, 4: 2 }, current: 4 })
})

test('storage that gets blocked later leaves what was read before', () => {
  const storage = memory()
  createProgressStore(storage, null).win(5, 3)
  let isBlocked = false
  const store = createProgressStore({ ...storage, getItem: (k) => isBlocked ? deny() : storage.getItem(k) }, null)
  expect(store.progress.best).toEqual({ 5: 3 })
  isBlocked = true
  store.win(1, 2)
  expect(store.progress.best).toEqual({ 1: 2, 5: 3 })
})

test('every tester code has its own progress', () => {
  const storage = memory()
  createProgressStore(storage, null).win(1, 1)
  createProgressStore(storage, '3').win(2, 2)
  expect([...storage.values.keys()]).toEqual([KEY, `${KEY}:3`])
  expect(createProgressStore(storage, null).progress.best).toEqual({ 1: 1 })
  expect(createProgressStore(storage, '3').progress.best).toEqual({ 2: 2 })
  expect(createProgressStore(storage, '4').progress.best).toEqual({})
})

test.each([
  ['nothing', null], ['broken text', '{oops'], ['null', 'null'], ['a list', '[]'], ['no best', '{"current":"x"}'],
  ['a best that is null', '{"best":null,"current":0}'],
])('starts empty when %s is stored', (_name, text) => {
  const storage = memory(text === null ? {} : { [KEY]: text })
  const store = createProgressStore(storage, null)
  expect(store.progress).toEqual({ best: {}, current: null })
  store.win(1, 2)
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 1: 2 }, current: null })
})

test('drops entries that are not stars', () => {
  const storage = memory({ [KEY]: '{"best":{"1":3,"2":9,"x":1},"current":2}' })
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 1: 3 }, current: 2 })
})

test.each([
  ['missing', null], ['blocked', { getItem: deny, setItem: deny }], ['full', { getItem: () => null, setItem: deny }],
])('%s storage still remembers until the page closes', (_name, storage) => {
  const store = createProgressStore(storage, null)
  store.setCurrent(1); store.win(1, 3); store.win(1, 2); store.setCurrent(2)
  expect(store.progress).toEqual({ best: { 1: 3 }, current: 2 })
})

test.each(['getItem', 'setItem'] as const)('a failing %s loses nothing, here or from another tab', (broken) => {
  const storage = memory()
  createProgressStore(storage, null).win(5, 3)
  let fails = true
  const guard = (name: string) => { if (fails && name === broken) deny() }
  const store = createProgressStore({
    getItem: (k) => { guard('getItem'); return storage.getItem(k) },
    setItem: (k, v) => { guard('setItem'); storage.setItem(k, v) },
  }, null)
  store.setCurrent(1); store.win(1, 3)
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 5: 3 }, current: null })

  fails = false
  store.win(2, 1)
  expect(createProgressStore(storage, null).progress).toEqual({ best: { 1: 3, 2: 1, 5: 3 }, current: 1 })
})
