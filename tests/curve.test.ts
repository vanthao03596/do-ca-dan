import { expect, test } from 'vitest'
import { slotFor } from '../tools/levels/curve.ts'

test('every fifth level is a peak and the one after it a rest', () => {
  for (let id = 5; id < 50; id += 5) {
    expect(slotFor(id).winRate).toBeLessThan(slotFor(id - 1).winRate)
    expect(slotFor(id + 1).winRate - slotFor(id).winRate).toBeGreaterThan(0.25)
    expect(slotFor(id + 5).winRate).toBeLessThan(slotFor(id).winRate)
  }
})

test.each([
  [6, { rows: 6, cols: 6, cars: 10, colors: 3, obstacles: 0, par: 1, minRow: 3 }, 0.96],
  [15, { rows: 7, cols: 6, cars: 14, colors: 4, obstacles: 1, par: 2, minRow: 2 }, 0.572],
  [45, { rows: 7, cols: 7, cars: 16, colors: 4, obstacles: 1, par: 3, minRow: 2 }, 0.279],
])('slot %i', (id, expected, winRate) => {
  expect(slotFor(id)).toMatchObject(expected)
  expect(slotFor(id).winRate).toBeCloseTo(winRate, 3)
})
