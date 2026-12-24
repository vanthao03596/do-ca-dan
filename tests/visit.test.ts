import { expect, test } from 'vitest'
import { loadVisit, resumeVisit, saveVisit } from '../src/session/visit.ts'

const search = '?player=3'
const visit = { session: 's1', levelIndex: 1, attempt: 2 }
const stored = (changes: object = {}) => JSON.stringify({ search, ...visit, ...changes })

test('a reload goes on with the session and the level, as a new attempt', () => {
  expect(resumeVisit(stored(), search, 5)).toEqual({ session: 's1', levelIndex: 1, attempt: 3 })
  expect(resumeVisit(stored({ levelIndex: 4 }), search, 5)).toMatchObject({ levelIndex: 4 })
})

test('a level that was not started yet begins with attempt 1', () => {
  expect(resumeVisit(stored({ attempt: 0 }), search, 5)).toEqual({ session: 's1', levelIndex: 1, attempt: 1 })
})

test.each([
  ['nothing', null],
  ['broken text', '{oops'],
  ['null', 'null'],
  ['a list', '[]'],
  ['another search', stored({ search: '?player=4' })],
  ['no search', stored({ search: undefined })],
  ['no session', stored({ session: undefined })],
  ['an empty session', stored({ session: '' })],
  ['a level that no longer exists', stored({ levelIndex: 5 })],
  ['a negative level', stored({ levelIndex: -1 })],
  ['a fractional level', stored({ levelIndex: 0.5 })],
  ['a level that is text', stored({ levelIndex: '1' })],
  ['no attempt', stored({ attempt: undefined })],
  ['a negative attempt', stored({ attempt: -1 })],
  ['a fractional attempt', stored({ attempt: 0.5 })],
  ['an attempt that is text', stored({ attempt: '1' })],
])('starts fresh when %s is stored', (_name, text) => {
  expect(resumeVisit(text, search, 5)).toBeNull()
})

test('what was saved can be loaded with the same search only', () => {
  const values = new Map<string, string>()
  const storage = {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => { values.set(k, v) },
  }
  saveVisit(storage, search, visit)
  expect(loadVisit(storage, search, 5)).toEqual({ ...visit, attempt: 3 })
  expect(loadVisit(storage, '?player=4', 5)).toBeNull()
})

test('blocked storage means a fresh start, not an error', () => {
  const deny = () => { throw new Error('denied') }
  for (const storage of [null, { getItem: deny, setItem: deny }]) {
    expect(() => saveVisit(storage, search, visit)).not.toThrow()
    expect(loadVisit(storage, search, 5)).toBeNull()
  }
})
