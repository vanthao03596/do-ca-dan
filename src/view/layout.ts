import type { Cell } from '../rules/types.ts'

export interface Rect { x: number; y: number; width: number; height: number }

/** `board` is exactly the grid; the other areas are as wide as the content. */
export interface Layout { queue: Rect; slots: Rect; board: Rect; bar: Rect; cell: number }

/** A waiting slot, in art pixels. Yard cells can be larger. */
export const SLOT_SIZE = 48

const MAX_CONTENT_WIDTH = 404
const SIDE_MARGIN = 6
const QUEUE_HEIGHT = 56
const SLOTS_HEIGHT = 56
const BAR_HEIGHT = 48
const MAX_CELL = 56
/** Distance between the centres of two neighbouring slots. */
const SLOT_PITCH = 62
export const CUSTOMER_WIDTH = 24
const FRONT_PITCH = 30
const BACK_PITCH = 26

/** Takes the canvas size from `pixelScale`. Every position it leads to is a whole art pixel. */
export function computeLayout(width: number, height: number, rows: number, cols: number): Layout {
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH)
  const x = Math.floor((width - contentWidth) / 2)
  const yardY = QUEUE_HEIGHT + SLOTS_HEIGHT
  const barY = height - BAR_HEIGHT
  const yardHeight = barY - yardY

  const room = Math.min((contentWidth - 2 * SIDE_MARGIN) / cols, yardHeight / rows, MAX_CELL)
  // Even, so that the centre of a cell is a whole number.
  const cell = 2 * Math.floor(room / 2)
  const board = { width: cell * cols, height: cell * rows }
  return {
    queue: { x, y: 0, width: contentWidth, height: QUEUE_HEIGHT },
    slots: { x, y: QUEUE_HEIGHT, width: contentWidth, height: SLOTS_HEIGHT },
    board: {
      x: Math.floor((width - board.width) / 2),
      y: yardY + Math.floor((yardHeight - board.height) / 2),
      ...board,
    },
    bar: { x, y: barY, width: contentWidth, height: BAR_HEIGHT },
    cell,
  }
}

export function cellCenter({ board, cell }: Layout, { row, col }: Cell): { x: number; y: number } {
  return { x: board.x + (col + 0.5) * cell, y: board.y + (row + 0.5) * cell }
}

export function slotCenter({ slots }: Layout, slot: number, slotCount: number): { x: number; y: number } {
  const fromMiddle = slot - (slotCount - 1) / 2
  return { x: Math.floor(slots.x + slots.width / 2) + fromMiddle * SLOT_PITCH, y: slots.y + slots.height / 2 }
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
