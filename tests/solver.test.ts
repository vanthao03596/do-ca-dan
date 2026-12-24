import { expect, test } from 'vitest'
import { createState } from '../src/rules/level.ts'
import { createSolver } from '../src/rules/solver.ts'
import { getStatus } from '../src/rules/status.ts'
import { applyTap } from '../src/rules/tap.ts'
import { game } from './helpers.ts'

const start = (id: number, patch = {}) =>
  createState(game.levels.find((l) => l.id === id)!, { ...game.config, ...patch })

test.each(game.levels.map((l) => [l.id, l.par] as const))('level %i is solvable at par %i (M-01)', (id, par) => {
  const solver = createSolver()
  expect(solver.isWinnable(start(id))).toBe(true)
  expect(solver.minTopples(start(id))).toBe(par)
})

test('level 2 is still winnable after the guided topple (M-02)', () => {
  const { state, outcome } = applyTap(start(2), 4)!
  expect(outcome).toMatchObject({ kind: 'topple', toppled: [3, 2, 1] })
  expect(createSolver().minTopples(state)).toBe(0)
})

test.each([[2, 0], [3, 0], [4, 0], [5, 1]])('level %i cannot be won with %i topples', (id, maxTopples) => {
  expect(createSolver().isWinnable(start(id, { maxTopples }))).toBe(false)
  expect(createSolver().minTopples(start(id, { maxTopples }))).toBeNull()
})

test('spots a lost position before the game is over (T-05)', () => {
  const { state } = applyTap(start(3), 2)!
  expect(getStatus(state)).toEqual({ kind: 'playing' })
  expect(createSolver().isWinnable(state)).toBe(false)
})
