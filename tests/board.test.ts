import { expect, test } from 'vitest'
import { createState, parseLevels } from '../src/rules/level.ts'
import type { Level } from '../src/rules/types.ts'
import { changeLevel, difference, randomLevel } from '../tools/levels/board.ts'
import { slotFor } from '../tools/levels/curve.ts'
import { createRandom } from '../tools/levels/random.ts'
import { game } from './helpers.ts'

/** What a level has in common with its slot. Parsing it checks that the cars match the customers. */
function measure(level: Level) {
  const { config, levels } = parseLevels({ config: game.config, levels: [level] })
  const { rows, cols, cars, obstacles } = createState(levels[0], config)
  const colors = new Set(cars.map((car) => car.color)).size
  return { id: level.id, rows, cols, cars: cars.length, colors, obstacles: obstacles.length }
}

test.each([
  [1, 4], [2, 6], [3, 7], [4, 10], [5, 11], [6, 15], [7, 24], [8, 30], [9, 35], [10, 49],
])('seed %i: a random yard fits slot %i, and still does after 200 changes', (seed, id) => {
  const { rows, cols, cars, colors, obstacles } = slotFor(id)
  const random = createRandom(seed)
  let level = randomLevel(random, slotFor(id))
  expect(measure(level)).toEqual({ id, rows, cols, cars, colors, obstacles })
  for (let i = 0; i < 200; i++) {
    const before = structuredClone(level)
    const changed = changeLevel(random, level)
    expect(level).toEqual(before)
    expect(changed).not.toEqual(before)
    expect(measure(changed)).toEqual({ id, rows, cols, cars, colors, obstacles })
    level = changed
  }
})

test('a turned or mirrored yard does not count as different', () => {
  const yard = ['A> . #', '. Bv .']
  expect(difference(yard, ['Cv .', '. #'])).toBe(1) // another size
  expect(difference(yard, ['# . D<', '. Av .'])).toBe(0) // mirrored, in other colours
  expect(difference(yard, ['. Av', 'B< .', '. #'])).toBe(0) // turned clockwise
  expect(difference(yard, ['A> . .', '. Bv .'])).toBeCloseTo(1 / 6)
})
