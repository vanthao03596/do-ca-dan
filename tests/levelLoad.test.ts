import { expect, test } from 'vitest'
import { MAX_SOLVER_LOAD, solverLoad } from '../tools/levels/score.ts'
import { game } from './helpers.ts'

test.each(game.levels.map((l) => [l.id, l] as const))('the phone can check level %i', (_id, level) => {
  expect(solverLoad(level, game.config)).toBeLessThanOrEqual(MAX_SOLVER_LOAD)
})
