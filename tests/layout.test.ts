import { expect, test } from 'vitest'
import { createState } from '../src/rules/level.ts'
import { cellCenter, computeLayout, customerSpot, slotCenter, slotSize } from '../src/view/layout.ts'
import { game } from './helpers.ts'

test.each([[1120, 7, 7, 96], [1120, 7, 6, 96], [1120, 6, 6, 112], [1600, 7, 7, 99]])(
  'height %i, %i×%i grid: cell is %i, at least 44 points on a 360-point screen (G-02)',
  (height, rows, cols, cell) => {
    const layout = computeLayout(720, height, rows, cols)
    expect(layout.cell).toBe(cell)
    expect(layout.cell / 2).toBeGreaterThanOrEqual(44)
  })

test.each(game.levels.map((level) => [level.id, level] as const))(
  'level %i: a cell is at least 44 points on a 360 × 560 screen (G-02)', (_id, level) => {
    const { rows, cols } = createState(level, game.config)
    expect(computeLayout(720, 1120, rows, cols).cell).toBeGreaterThanOrEqual(88)
  })

test('stacks the four areas without overlap and centres the board', () => {
  const l = computeLayout(1990, 1120, 7, 7)
  expect(l.queue.y + l.queue.height).toBeLessThanOrEqual(l.slots.y)
  expect(l.slots.y + l.slots.height).toBeLessThanOrEqual(l.board.y)
  expect(l.board.y + l.board.height).toBeLessThanOrEqual(l.bar.y)
  expect(l.board.x + l.board.width / 2).toBeCloseTo(995, 0)
  expect(cellCenter(l, { row: 0, col: 0 })).toEqual({ x: l.board.x + 48, y: l.board.y + 48 })
})

test('shows at least six customers, the first two larger and brighter', () => {
  const l = computeLayout(720, 1120, 7, 7)
  const spots = [0, 1, 2, 3, 4, 5].map((i) => customerSpot(l, i, 2))
  expect(spots.every((s) => s.x - s.size / 2 >= 0 && s.x + s.size / 2 <= 720)).toBe(true)
  expect(spots[1].size).toBeGreaterThan(spots[2].size)
  expect([spots[0].alpha, spots[1].alpha]).toEqual([1, 1])
  expect(spots[5].alpha).toBeLessThan(spots[2].alpha)
})

test.each([[720, 1120], [720, 1600], [1990.4, 1120], [720, 1333.33]])(
  'screen %d×%d: areas, slots and customers stay inside and apart',
  (width, height) => {
    const l = computeLayout(width, height, 7, 7)
    expect(l.slots.y + l.slots.height).toBeLessThanOrEqual(l.board.y)
    expect(l.board.y + l.board.height).toBeLessThanOrEqual(l.bar.y)
    expect(l.bar.y + l.bar.height).toBeCloseTo(height)

    const size = slotSize(l, 3)
    const slots = [0, 1, 2].map((i) => slotCenter(l, i, 3))
    expect(slots[1].x).toBeCloseTo(l.slots.x + l.slots.width / 2)
    expect(slots[1].x - slots[0].x).toBeGreaterThan(size)
    expect(size).toBeLessThan(l.slots.height)

    const spots = [0, 1, 2, 3, 4, 5].map((i) => customerSpot(l, i, 2))
    expect(spots[0].x - spots[0].size / 2).toBeGreaterThanOrEqual(l.queue.x)
    expect(spots[5].x + spots[5].size / 2).toBeLessThanOrEqual(l.queue.x + l.queue.width)
    spots.slice(1).forEach((s, i) => {
      expect(s.x - spots[i].x).toBeGreaterThan((s.size + spots[i].size) / 2)
    })
  })
