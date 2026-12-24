import { expect, test } from 'vitest'
import { createRandom } from '../tools/levels/random.ts'
import { MAX_SOLVER_LOAD, scoreLevel, solverLoad } from '../tools/levels/score.ts'
import { game } from './helpers.ts'

const level = (id: number) => game.levels.find((l) => l.id === id)!

test.each([
  [1, { par: 0, longestRow: 0, lateness: 0 }, 1], [2, { par: 1, longestRow: 3, lateness: 0 }, 1],
  [3, { par: 1, longestRow: 3, lateness: 13 }, 0.658], [4, { par: 1, longestRow: 3, lateness: 12 }, 0.524],
  [5, { par: 2, longestRow: 2, lateness: 15 }, 0.081],
])('scores level %i', (id, expected, winRate) => {
  const score = scoreLevel(level(id), game.config)!
  expect(score).toMatchObject(expected)
  expect(score.winRate).toBeCloseTo(winRate, 3)
})
test('gives no score to a level that cannot be won, or that is too large', () => {
  expect(scoreLevel({ id: 9, par: 0, queue: 'AB', map: ['A> B<'] }, game.config)).toBeNull()
  expect(scoreLevel(level(4), game.config, 10_000)).toBeNull()
})
test('the first five levels are light enough for the phone, and the fifth is the heaviest', () => {
  const loads = [1, 2, 3, 4, 5].map((id) => solverLoad(level(id), game.config))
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
