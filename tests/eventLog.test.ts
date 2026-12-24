import { expect, test } from 'vitest'
import { createEventLog } from '../src/session/eventLog.ts'
import type { GameEvent } from '../src/session/GameSession.ts'

const event: GameEvent = { type: 'level_start', level: 1, attempt: 1 }
const memory = (initial: string | null = null) => {
  let value = initial
  return { getItem: () => value, setItem: (_k: string, v: string) => { value = v } }
}

test('keeps events across page loads and separates players', () => {
  const storage = memory()
  createEventLog(storage, 's1', () => 5).append(event)
  const second = createEventLog(storage, 's2', () => 9)
  second.append(event)
  expect(JSON.parse(second.toJson())).toEqual([
    { at: 5, session: 's1', ...event }, { at: 9, session: 's2', ...event },
  ])
})

test('stores under the key do-ca-dan:log', () => {
  const stored = new Map<string, string>()
  const storage = {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => { stored.set(k, v) },
  }
  createEventLog(storage, 's', () => 1).append(event)
  expect([...stored.keys()]).toEqual(['do-ca-dan:log'])
  expect(JSON.parse(createEventLog(storage, 's', () => 2).toJson())).toHaveLength(1)
})

test.each([
  ['missing', null],
  ['corrupt', memory('{oops')],
  ['not a list', memory('{}')],
  ['blocked', { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('quota') } }],
])('keeps logging in memory when storage is %s', (_n, storage) => {
  const log = createEventLog(storage, 's', () => 1)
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
  const log = createEventLog(flaky, 's', () => 1)
  log.append(event)
  expect(storage.getItem()).toBeNull()
  full = false
  log.append(event)
  expect(JSON.parse(storage.getItem()!)).toHaveLength(2)
})
