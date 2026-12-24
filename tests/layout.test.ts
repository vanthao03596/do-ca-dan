import { expect, test } from 'vitest'
import { createState } from '../src/rules/level.ts'
import {
  cellCenter, computeLayout, customerSpot, edgeBar, hopCurve, SLOT_SIZE, slotCenter, trailSquares, turningPoint,
} from '../src/view/layout.ts'
import { MIN_TOUCH_PIXELS } from '../src/view/pixelScale.ts'
import { game } from './helpers.ts'

/** Half the width and the height of a customer's picture. */
const CUSTOMER = { half: 12, height: 40 }

test.each([
  [360, 524, 7, 7, false, 48], [360, 560, 7, 7, false, 48], [360, 560, 7, 6, false, 52], [360, 560, 6, 6, false, 56],
  [430, 740, 7, 7, false, 56], [1920, 950, 7, 7, false, 56], [360, 524, 6, 6, true, 48], [360, 560, 6, 6, true, 54],
])('screen %i×%i, %i×%i grid, hint %s: cell is %i', (width, height, rows, cols, hasHint, cell) => {
  expect(computeLayout(width, height, rows, cols, hasHint).cell).toBe(cell)
})

test.each(game.levels.map((level) => [level.id, level] as const))(
  'level %i: a cell is at least 48 on the smallest screen (G-02)', (_id, level) => {
    const { rows, cols } = createState(level, game.config)
    expect(computeLayout(360, 524, rows, cols, level.guide !== undefined).cell).toBeGreaterThanOrEqual(48)
  })

test('stacks the areas from top to bottom', () => {
  const l = computeLayout(995, 560, 6, 6, true)
  expect([l.top, l.queue, l.slots, l.hint!, l.bar].map(({ y, height }) => [y, height]))
    .toEqual([[0, 24], [24, 56], [80, 56], [136, 52], [512, 48]])
  expect(l.board.y).toBeGreaterThanOrEqual(188)
  expect(computeLayout(995, 560, 6, 6).hint).toBeNull()
})

test('centres the board between the slots and the bar', () => {
  const l = computeLayout(995, 560, 7, 7)
  // The bar holds the touch area of a button.
  expect(l.bar.height).toBeGreaterThanOrEqual(MIN_TOUCH_PIXELS)
  expect(l.board.y).toBeGreaterThanOrEqual(l.slots.y + l.slots.height)
  expect(l.board.y + l.board.height).toBeLessThanOrEqual(l.bar.y)
  expect(Math.abs(l.board.x + l.board.width / 2 - 497.5)).toBeLessThanOrEqual(0.5)
  expect(cellCenter(l, { row: 0, col: 0 })).toEqual({ x: l.board.x + l.cell / 2, y: l.board.y + l.cell / 2 })
})

test('a slot lies on the road, clear of the shade of the kerb', () => {
  const l = computeLayout(390, 664, 6, 6)
  const { y } = slotCenter(l, 0, 3)
  expect([l.slots.y, y]).toEqual([80, 110])
  // The face of the kerb and its shade take the first 5 rows.
  expect(y - SLOT_SIZE / 2).toBeGreaterThan(l.slots.y + 5)
  expect(y + SLOT_SIZE / 2).toBeLessThanOrEqual(l.slots.y + l.slots.height)
})

test('shows at least six customers, the first two in front of the others', () => {
  const l = computeLayout(360, 560, 7, 7)
  const spots = [0, 1, 2, 3, 4, 5].map((i) => customerSpot(l, i, 2))
  expect(spots.every((s) => s.x - CUSTOMER.half >= 0 && s.x + CUSTOMER.half <= 360)).toBe(true)
  expect(spots.map((s) => s.isFront)).toEqual([true, true, false, false, false, false])
  expect(spots.map((s) => s.y)).toEqual([76, 76, 68, 68, 68, 68])
})

const screens = [[360, 524], [361, 687], [360, 560], [430, 740], [995, 561], [1920, 950]]

test.each(screens.flatMap(([width, height]) => [false, true].map((hasHint) => [width, height, hasHint] as const)))(
  'screen %i×%i, hint %s: areas, slots and customers stay inside, apart and on whole pixels',
  (width, height, hasHint) => {
    const l = computeLayout(width, height, 7, 7, hasHint)
    const above = [l.top, l.queue, l.slots, ...(l.hint ? [l.hint] : [])]
    expect(above).toHaveLength(hasHint ? 4 : 3)
    expect(l.top.y).toBe(0)
    above.forEach((area, i) => {
      expect(area.y + area.height).toBeLessThanOrEqual((above[i + 1] ?? l.board).y)
    })
    expect(l.board.y + l.board.height).toBeLessThanOrEqual(l.bar.y)
    expect(l.bar.y + l.bar.height).toBe(height)
    expect(l.board.x).toBeGreaterThanOrEqual(0)
    expect(l.board.x + l.board.width).toBeLessThanOrEqual(width)

    const slots = [0, 1, 2].map((i) => slotCenter(l, i, 3))
    expect(Math.abs(slots[1].x - width / 2)).toBeLessThanOrEqual(0.5)
    expect(slots[1].x - slots[0].x).toBeGreaterThan(SLOT_SIZE)
    expect(SLOT_SIZE).toBeLessThan(l.slots.height)

    const spots = [0, 1, 2, 3, 4, 5].map((i) => customerSpot(l, i, 2))
    expect(spots[0].x - CUSTOMER.half).toBeGreaterThanOrEqual(l.queue.x)
    expect(spots[5].x + CUSTOMER.half).toBeLessThanOrEqual(l.queue.x + l.queue.width)
    spots.slice(1).forEach((s, i) => expect(s.x - spots[i].x).toBeGreaterThan(2 * CUSTOMER.half))
    for (const { y } of spots) {
      expect(y - CUSTOMER.height).toBeGreaterThanOrEqual(l.queue.y)
      expect(y).toBeLessThanOrEqual(l.queue.y + l.queue.height)
    }

    const points = [cellCenter(l, { row: 0, col: 0 }), cellCenter(l, { row: 6, col: 6 }), ...slots, ...spots]
    expect(points.flatMap(({ x, y }) => [x, y]).filter((n) => !Number.isInteger(n))).toEqual([])
  })

test('a trail is squares of 4 with gaps of 4 that never pass its end', () => {
  const starts = (to: { x: number; y: number }) => trailSquares({ x: 100, y: 100 }, to).map(({ x, y }) => [x, y])
  expect(starts({ x: 120, y: 100 })).toEqual([[100, 98], [108, 98], [116, 98]])
  expect(starts({ x: 81, y: 100 })).toEqual([[96, 98], [88, 98]])
  expect(starts({ x: 100, y: 112 })).toEqual([[98, 100], [98, 108]])
  expect(starts({ x: 100, y: 97 })).toEqual([])
  expect(trailSquares({ x: 0, y: 0 }, { x: 4, y: 0 })).toEqual([{ x: 0, y: -2, width: 4, height: 4 }])
})

test('the bar for a cell outside the yard lies on the edge it shares with the yard', () => {
  const l = computeLayout(360, 560, 6, 7)
  const { x, y, width, height } = l.board
  expect(edgeBar(l, { row: 2, col: -1 })).toEqual({ x: x - 2, y: y + 2 * l.cell, width: 4, height: l.cell })
  expect(edgeBar(l, { row: 0, col: 7 })).toEqual({ x: x + width - 2, y, width: 4, height: l.cell })
  expect(edgeBar(l, { row: -1, col: 3 })).toEqual({ x: x + 3 * l.cell, y: y - 2, width: l.cell, height: 4 })
  expect(edgeBar(l, { row: 6, col: 0 })).toEqual({ x, y: y + height - 2, width: l.cell, height: 4 })
  expect(edgeBar(l, { row: 5, col: 6 })).toBeNull()
})

test.each([12, 4])('a jump rises %i above where it starts and lands on its goal', (rise) => {
  const [from, middle, to] = hopCurve(52, 95, rise)
  const heights = Array.from({ length: 1001 }, (_, i) => i / 1000)
    .map((t) => (1 - t) ** 2 * from + 2 * t * (1 - t) * middle + t ** 2 * to)
  expect(Math.min(...heights)).toBeCloseTo(52 - rise, 2)
  expect([heights[0], heights.at(-1)]).toEqual([52, 95])
})

test('a bike turns on the edge of the yard, but above the bar and never behind its own place', () => {
  // The yard ends 6 above the bar here, so half a bike would hang over it.
  const l = computeLayout(360, 560, 7, 6)
  const last = cellCenter(l, { row: 6, col: 2 })
  expect(turningPoint(l, last, { x: 0, y: l.cell / 2 })).toEqual({ x: last.x, y: l.bar.y - 28 })
  // With room below the yard it goes all the way.
  const small = computeLayout(360, 600, 6, 6)
  const from = cellCenter(small, { row: 5, col: 2 })
  expect(turningPoint(small, from, { x: 0, y: small.cell / 2 })).toEqual({ x: from.x, y: from.y + small.cell / 2 })
  // On the smallest screen the last row is as low as a bike can get.
  const tight = computeLayout(360, 524, 7, 7)
  const lowest = cellCenter(tight, { row: 6, col: 0 })
  expect(turningPoint(tight, lowest, { x: 0, y: tight.cell / 2 })).toEqual(lowest)
  expect(turningPoint(l, last, { x: -100, y: 0 })).toEqual({ x: last.x - 100, y: last.y })
  expect(turningPoint(l, last, { x: 0, y: -300 })).toEqual({ x: last.x, y: last.y - 300 })
})
