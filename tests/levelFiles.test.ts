import { expect, test } from 'vitest'
import levelsText from '../src/levels/levels.json?raw'
import type { Level } from '../src/rules/types.ts'
import { KEPT, LEVEL_COUNT } from '../tools/levels/curve.ts'
import { assembleLevels, formatLevels, formatPool, mergeFound, swapCandidate } from '../tools/levels/files.ts'
import type { Pool, PoolEntry } from '../tools/levels/files.ts'
import type { Candidate } from '../tools/levels/search.ts'
import { game } from './helpers.ts'

const candidate = (...map: string[]): Candidate =>
  ({ par: 1, winRate: 0.5, longestRow: 2, lateness: 3, queue: 'AB', map })
// No two of these look alike.
const [across, down, facing, blocked] = [
  candidate('A> B> . .'), candidate('A^ . . B^'), candidate('. A> B< .'), candidate('A> # # Bv'),
]

const kept: Level[] = KEPT.map((id) => ({ id, par: 0, queue: 'A', map: [`A> ${'. '.repeat(id)}.`] }))
const pool: Pool = {
  4: { round: 0, candidates: [across, down, facing] },
  6: { round: 1, candidates: [blocked] },
}
/** Every slot has a candidate, so that all levels can be put together. */
const fullPool: Pool = {
  ...Object.fromEntries(Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1)
    .filter((id) => !KEPT.includes(id)).map((id) => [id, { round: 0, candidates: [down] }])),
  ...pool,
}

test('writes the level file in the layout it already has', () => {
  expect(formatLevels(JSON.parse(levelsText))).toBe(levelsText)
  expect(formatLevels(game)).toBe(levelsText)
})
test('writes a pool that reads back the same', () => {
  const withEmpty: Pool = { ...pool, 7: { round: 2, candidates: [] } }
  expect(JSON.parse(formatPool(withEmpty))).toEqual(withEmpty)
  expect(JSON.parse(formatPool({}))).toEqual({})
})

test('keeps the handmade levels and takes the first candidate for the others', () => {
  const old: Level = { id: 4, par: 3, queue: 'C', map: ['C>'] }
  const levels = assembleLevels([...kept, old], fullPool)
  expect(levels.map(({ id }) => id)).toEqual(Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1))
  expect(levels.filter(({ id }) => KEPT.includes(id))).toEqual(kept)
  expect(levels[3]).toEqual({ id: 4, par: 1, queue: 'AB', map: across.map })
  expect(levels[5]).toEqual({ id: 6, par: 1, queue: 'AB', map: blocked.map })
})
test('names the level that has no candidate', () => {
  expect(() => assembleLevels(kept, {})).toThrow(/^Màn 4 /)
  expect(() => assembleLevels(kept, { ...fullPool, 6: { round: 0, candidates: [] } })).toThrow(/^Màn 6 /)
})
test('names the handmade level that is not in the file', () => {
  expect(() => assembleLevels(kept.filter(({ id }) => id !== 20), fullPool)).toThrow(/^Màn 20 /)
})

test('swapping goes through all candidates and comes back', () => {
  const once = swapCandidate(pool, 4)
  expect(once[4].candidates).toEqual([down, facing, across])
  expect(once[6]).toEqual(pool[6])
  expect(swapCandidate(swapCandidate(once, 4), 4)).toEqual(pool)
})
test('does not swap a handmade level or an only candidate', () => {
  expect(() => swapCandidate(pool, 20)).toThrow(/^Màn 20 /)
  expect(() => swapCandidate({ 4: { round: 0, candidates: [across] } }, 4)).toThrow(/^Màn 4 /)
  expect(() => swapCandidate({}, 4)).toThrow(/^Màn 4 .*npm run levels -- make 4$/)
})

test('drops candidates that look like a level chosen before, whichever slot was ready first', () => {
  const four: [number, PoolEntry] = [4, { round: 0, candidates: [across, down] }]
  const six: [number, PoolEntry] = [6, { round: 0, candidates: [across, facing] }]
  const expected = { 4: four[1], 6: { round: 0, candidates: [facing] } }
  expect(mergeFound({}, new Map([four, six]), [])).toEqual(expected)
  expect(mergeFound({}, new Map([six, four]), [])).toEqual(expected)
})
test('new candidates must not look like a handmade level or a level that stays', () => {
  const found = new Map([[4, { round: 1, candidates: [facing, blocked, across, down] }]])
  const handmade: Level[] = [{ id: 1, par: 0, queue: 'AB', map: facing.map }]
  expect(mergeFound(pool, found, handmade)).toEqual({ ...pool, 4: { round: 1, candidates: [across, down] } })
})
test('a slot without new candidates keeps the old ones and still counts the round', () => {
  const found = new Map([[4, { round: 1, candidates: [] }], [7, { round: 0, candidates: [] }]])
  expect(mergeFound(pool, found, [])).toEqual({
    ...pool, 4: { round: 1, candidates: pool[4].candidates }, 7: { round: 0, candidates: [] },
  })
})
test('making a level again from round 0 never forgets a later round that found nothing better', () => {
  const later: Pool = { ...pool, 4: { round: 3, candidates: [across] }, 7: { round: 2, candidates: [] } }
  const found = new Map([4, 7].map((id) => [id, { round: 0, candidates: [] }]))
  expect(mergeFound(later, found, [])).toEqual(later)
})
