import { expect, test } from 'vitest'
import { difference, MIN_DIFFERENCE } from '../tools/levels/board.ts'
import { KEPT, LEVEL_COUNT, slotFor, WIN_RATE_TOLERANCE } from '../tools/levels/curve.ts'
import { scoreLevel } from '../tools/levels/score.ts'
import { game } from './helpers.ts'

const made = game.levels.filter(({ id }) => !KEPT.includes(id)).map((level) => [level.id, level] as const)

test('there are fifty levels, in order', () => {
  expect(game.levels.map((l) => l.id)).toEqual(Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1))
})

test.each(made)('level %i is as hard as planned', (id, level) => {
  const { par, winRate, minRow } = slotFor(id)
  const score = scoreLevel(level, game.config)!
  expect(score.par).toBe(level.par)
  expect(level.par).toBe(par)
  expect(Math.abs(score.winRate - winRate)).toBeLessThanOrEqual(WIN_RATE_TOLERANCE)
  expect(score.longestRow).toBeGreaterThanOrEqual(minRow)
})

test('no two levels look alike', () => {
  const pairs = game.levels.flatMap((a, i) =>
    game.levels.slice(i + 1).map((b) => ({ ids: [a.id, b.id], by: difference(a.map, b.map) })))
  expect(pairs.filter(({ by }) => by < MIN_DIFFERENCE)).toEqual([])
})
