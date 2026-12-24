import { expect, test } from 'vitest'
import { createEventLog, MAX_RECORDS } from '../src/session/eventLog.ts'
import type { GameEvent } from '../src/session/GameSession.ts'

const event: GameEvent = { type: 'level_start', level: 1, attempt: 1 }
const from = (session: string, player: string | null = null) => ({ session, player })
const memory = (initial: string | null = null) => {
  let value = initial
  return { getItem: () => value, setItem: (_k: string, v: string) => { value = v } }
}

test('keeps events across page loads and separates players', () => {
  const storage = memory()
  createEventLog(storage, from('s1'), () => 5).append(event)
  const second = createEventLog(storage, from('s2'), () => 9)
  second.append(event)
  expect(JSON.parse(second.toJson())).toEqual([
    { at: 5, session: 's1', player: null, ...event }, { at: 9, session: 's2', player: null, ...event },
  ])
})

test('stores under the key do-ca-dan:log', () => {
  const stored = new Map<string, string>()
  const storage = {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => { stored.set(k, v) },
  }
  createEventLog(storage, from('s'), () => 1).append(event)
  expect([...stored.keys()]).toEqual(['do-ca-dan:log'])
  expect(JSON.parse(createEventLog(storage, from('s'), () => 2).toJson())).toHaveLength(1)
})

test.each([
  ['missing', null],
  ['corrupt', memory('{oops')],
  ['not a list', memory('{}')],
  ['blocked', { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('quota') } }],
])('keeps logging in memory when storage is %s', (_n, storage) => {
  const log = createEventLog(storage, from('s'), () => 1)
  expect(() => log.append(event)).not.toThrow()
  expect(JSON.parse(log.toJson())).toHaveLength(1)
})

test('a failed write is made up for by the next one', () => {
  const storage = memory()
  let full = true
  const flaky = {
    getItem: storage.getItem,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('quota')
      storage.setItem(k, v)
    },
  }
  const log = createEventLog(flaky, from('s'), () => 1)
  log.append(event)
  expect(storage.getItem()).toBeNull()
  full = false
  log.append(event)
  expect(JSON.parse(storage.getItem()!)).toHaveLength(2)
})

test('every record names the player', () => {
  const log = createEventLog(memory(), from('s', '3'), () => 1)
  log.append(event)
  log.append(event)
  expect(JSON.parse(log.toJson())).toEqual(Array(2).fill({ at: 1, session: 's', player: '3', ...event }))
})

test('two open tabs on one storage lose nothing and keep the order', () => {
  const storage = memory()
  let time = 0
  const [a, b] = ['a', 'b'].map((session) => createEventLog(storage, from(session), () => ++time))
  for (const log of [a, b, b, a, b]) log.append(event)
  for (const log of [a, b]) {
    const records = JSON.parse(log.toJson()) as { at: number; session: string }[]
    expect(records.map(({ at, session }) => `${at}${session}`)).toEqual(['1a', '2b', '3b', '4a', '5b'])
  }
})

test.each(['getItem', 'setItem'] as const)('one failing %s loses nothing and doubles nothing', (broken) => {
  const storage = memory()
  let fails = false
  const guard = (name: string) => { if (fails && name === broken) throw new Error('denied') }
  const flaky = {
    getItem: () => { guard('getItem'); return storage.getItem() },
    setItem: (k: string, v: string) => { guard('setItem'); storage.setItem(k, v) },
  }
  let time = 0
  const log = createEventLog(flaky, from('s'), () => ++time)
  const times = () => (JSON.parse(log.toJson()) as { at: number }[]).map(({ at }) => at)

  log.append(event)
  fails = true
  log.append(event)
  fails = false
  expect(times()).toEqual([1, 2])
  log.append(event)
  expect(times()).toEqual([1, 2, 3])
  expect(JSON.parse(storage.getItem()!)).toHaveLength(3)
})

test('without storage, every record stays in memory', () => {
  const log = createEventLog(null, from('s'), () => 1)
  log.append(event)
  log.append(event)
  expect(JSON.parse(log.toJson())).toHaveLength(2)
})

test('keeps only the latest records', () => {
  expect(MAX_RECORDS).toBe(4_000)
  const old = Array.from({ length: MAX_RECORDS }, (_, at) => ({ at }))
  const storage = memory(JSON.stringify(old))
  createEventLog(storage, from('s'), () => 9_999).append(event)
  const records = JSON.parse(storage.getItem()!) as { at: number }[]
  expect(records).toHaveLength(MAX_RECORDS)
  expect(records[0].at).toBe(1)
  expect(records.at(-1)).toMatchObject({ at: 9_999, session: 's' })
})

test('records that could not be written count as the newest', () => {
  const storage = memory(JSON.stringify(Array.from({ length: MAX_RECORDS }, () => ({ at: 0 }))))
  let full = true
  const flaky = {
    getItem: storage.getItem,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('quota')
      storage.setItem(k, v)
    },
  }
  let time = 0
  const log = createEventLog(flaky, from('s'), () => ++time)
  log.append(event)
  expect(JSON.parse(log.toJson())).toHaveLength(MAX_RECORDS + 1)
  full = false
  log.append(event)
  const records = JSON.parse(storage.getItem()!) as { at: number }[]
  expect(records).toHaveLength(MAX_RECORDS)
  expect(records.slice(-3).map(({ at }) => at)).toEqual([0, 1, 2])
})
