import type { Cell } from '../rules/types.ts'

export interface Rect { x: number; y: number; width: number; height: number }

/**
 * `board` is exactly the grid; the other areas are as wide as the content.
 * `hint` is the strip for the guide's words, null in a level without a guide.
 */
export interface Layout { top: Rect; queue: Rect; slots: Rect; hint: Rect | null; board: Rect; bar: Rect; cell: number }

/** The part of a layout that says where the cells are. */
export type Grid = Pick<Layout, 'board' | 'cell'>

/** A waiting slot, in art pixels. Yard cells can be larger. */
export const SLOT_SIZE = 48

/** Half a bike with its headlight beam: this far outside the canvas nothing of it shows. */
export const BIKE_REACH = 32
/** Between the middles of two bikes of a convoy, a little more than the length of one. */
export const CONVOY_GAP = 52
/** From the middle of a bike that faces down to the end of its headlight beam. */
const BEAM_REACH = 28

const MAX_CONTENT_WIDTH = 404
const SIDE_MARGIN = 6
const TOP_HEIGHT = 24
const QUEUE_HEIGHT = 56
const SLOTS_HEIGHT = 56
const HINT_HEIGHT = 52
const BAR_HEIGHT = 48
const MAX_CELL = 56
/** Distance between the centres of two neighbouring slots. */
const SLOT_PITCH = 62
/** The shade of the kerb darkens the top of the road, so the slots lie this far below its middle. */
const SLOT_DROP = 2
export const CUSTOMER_WIDTH = 24
const FRONT_PITCH = 30
const BACK_PITCH = 26
const TRAIL_SQUARE = 4
const EDGE_BAR = 4

/** Takes the canvas size from `pixelScale`. Every position it leads to is a whole art pixel. */
export function computeLayout(
  width: number, height: number, rows: number, cols: number, hasHint = false,
): Layout {
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH)
  const x = Math.floor((width - contentWidth) / 2)
  const slotsY = TOP_HEIGHT + QUEUE_HEIGHT
  const hintY = slotsY + SLOTS_HEIGHT
  const yardY = hintY + (hasHint ? HINT_HEIGHT : 0)
  const barY = height - BAR_HEIGHT
  const yardHeight = barY - yardY

  const room = Math.min((contentWidth - 2 * SIDE_MARGIN) / cols, yardHeight / rows, MAX_CELL)
  // Even, so that the centre of a cell is a whole number.
  const cell = 2 * Math.floor(room / 2)
  const board = { width: cell * cols, height: cell * rows }
  return {
    top: { x, y: 0, width: contentWidth, height: TOP_HEIGHT },
    queue: { x, y: TOP_HEIGHT, width: contentWidth, height: QUEUE_HEIGHT },
    slots: { x, y: slotsY, width: contentWidth, height: SLOTS_HEIGHT },
    hint: hasHint ? { x, y: hintY, width: contentWidth, height: HINT_HEIGHT } : null,
    board: {
      x: Math.floor((width - board.width) / 2),
      y: yardY + Math.floor((yardHeight - board.height) / 2),
      ...board,
    },
    bar: { x, y: barY, width: contentWidth, height: BAR_HEIGHT },
    cell,
  }
}

export function cellCenter({ board, cell }: Grid, { row, col }: Cell): { x: number; y: number } {
  return { x: board.x + (col + 0.5) * cell, y: board.y + (row + 0.5) * cell }
}

export function slotCenter({ slots }: Pick<Layout, 'slots'>, slot: number, slotCount: number): { x: number; y: number } {
  const fromMiddle = slot - (slotCount - 1) / 2
  return {
    x: Math.floor(slots.x + slots.width / 2) + fromMiddle * SLOT_PITCH,
    y: slots.y + slots.height / 2 + SLOT_DROP,
  }
}

/** Where a bike that leaves the yard by `out` turns: before any of it covers the bar, but never behind `from`. */
export function turningPoint(
  { bar }: Layout, from: { x: number; y: number }, out: { x: number; y: number },
): { x: number; y: number } {
  const lowest = Math.max(from.y, bar.y - BEAM_REACH)
  return { x: from.x + out.x, y: Math.min(from.y + out.y, lowest) }
}

/** Where the feet of a customer stand. Customer 0 is at the left edge; the first `pickable` stand in front. */
export function customerSpot(
  { queue }: Layout, index: number, pickable: number,
): { x: number; y: number; isFront: boolean } {
  const isFront = index < pickable
  const inFront = Math.min(index, pickable)
  const behind = index - inFront
  return {
    x: queue.x + SIDE_MARGIN + CUSTOMER_WIDTH / 2 + inFront * FRONT_PITCH + behind * BACK_PITCH,
    y: queue.y + queue.height - (isFront ? 4 : 12),
    isFront,
  }
}

/**
 * The heights of a jump from `from` down to `to`, as the three points of a quadratic Bézier curve.
 * Its top lies `rise` above `from`.
 */
export function hopCurve(from: number, to: number, rise: number): [number, number, number] {
  return [from, from - rise - Math.sqrt(rise * (rise + to - from)), to]
}

/** The squares that mark a way from one point to another, straight across or straight up and down. */
export function trailSquares(from: { x: number; y: number }, to: { x: number; y: number }): Rect[] {
  const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  const stepX = Math.sign(to.x - from.x)
  const stepY = Math.sign(to.y - from.y)
  const squares: Rect[] = []
  for (let start = 0; start + TRAIL_SQUARE <= length; start += 2 * TRAIL_SQUARE) {
    const middle = start + TRAIL_SQUARE / 2
    squares.push({
      x: from.x + stepX * middle - TRAIL_SQUARE / 2,
      y: from.y + stepY * middle - TRAIL_SQUARE / 2,
      width: TRAIL_SQUARE,
      height: TRAIL_SQUARE,
    })
  }
  return squares
}

/** The bar on the edge of the yard next to a cell just outside it. Null for a cell inside. */
export function edgeBar(layout: Layout, outside: Cell): Rect | null {
  const { board, cell } = layout
  const { x, y } = cellCenter(layout, outside)
  const right = board.x + board.width
  const bottom = board.y + board.height
  const upright = { y: y - cell / 2, width: EDGE_BAR, height: cell }
  const level = { x: x - cell / 2, width: cell, height: EDGE_BAR }
  if (x < board.x) return { x: board.x - EDGE_BAR / 2, ...upright }
  if (x > right) return { x: right - EDGE_BAR / 2, ...upright }
  if (y < board.y) return { y: board.y - EDGE_BAR / 2, ...level }
  if (y > bottom) return { y: bottom - EDGE_BAR / 2, ...level }
  return null
}
