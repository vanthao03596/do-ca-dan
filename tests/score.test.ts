import { expect, test } from 'vitest'
import { KEPT } from '../tools/levels/curve.ts'
import { createRandom } from '../tools/levels/random.ts'
import { MAX_SOLVER_LOAD, scoreLevel, solverLoad } from '../tools/levels/score.ts'
import { game } from './helpers.ts'

const level = (id: number) => game.levels.find((l) => l.id === id)!

test.each([
  [1, { par: 0, longestRow: 0, lateness: 0 }, 1], [2, { par: 1, longestRow: 3, lateness: 0 }, 1],
  [3, { par: 1, longestRow: 3, lateness: 13 }, 0.658], [20, { par: 1, longestRow: 3, lateness: 12 }, 0.524],
  [50, { par: 2, longestRow: 2, lateness: 15 }, 0.081],
])('scores level %i', (id, expected, winRate) => {
  const score = scoreLevel(level(id), game.config)!
  expect(score).toMatchObject(expected)
  expect(score.winRate).toBeCloseTo(winRate, 3)
})
test('the simulated player prefers the car whose own customer is waiting', () => {
  // A is served and frees D. Then B wins and D loses later on, one chance in two. Starting with B always wins.
  const map = ['D> A>', 'C> B>']
  const score = scoreLevel({ id: 9, par: 0, queue: 'ACBD', map }, { slots: 2, pickable: 1, maxTopples: 0 })!
  expect(score.winRate).toBe(0.5)
})
test('the simulated player never loses at once when another move does not', () => {
  // B fills the only slot. C topples B out of the way of A, and then A, B and C leave in turn.
  const map = ['C> B^ .', '. A^ .']
  const score = scoreLevel({ id: 9, par: 1, queue: 'ABC', map }, { slots: 1, pickable: 1, maxTopples: 1 })!
  expect(score.winRate).toBe(1)
})
test('gives no score to a level that cannot be won, or that is too large', () => {
  expect(scoreLevel({ id: 9, par: 0, queue: 'AB', map: ['A> B<'] }, game.config)).toBeNull()
  expect(scoreLevel(level(20), game.config, 10_000)).toBeNull()
})
test('the handmade levels are light enough for the phone, and the last is the heaviest', () => {
  const loads = KEPT.map((id) => solverLoad(level(id), game.config))
  expect(Math.max(...loads)).toBe(loads[4])
  expect(loads[4]).toBeLessThanOrEqual(MAX_SOLVER_LOAD)
  expect(loads[4]).toBeGreaterThan(2_000)
})
test('the same seed gives the same numbers', () => {
  const [a, b] = [createRandom(7), createRandom(7)]
  const numbers = Array.from({ length: 5 }, a)
  expect(Array.from({ length: 5 }, b)).toEqual(numbers)
  expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true)
})
