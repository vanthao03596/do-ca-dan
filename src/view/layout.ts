import type { Cell } from '../rules/types.ts'

export interface Rect { x: number; y: number; width: number; height: number }

/** `board` is exactly the grid; the other areas are as wide as the content. */
export interface Layout { queue: Rect; slots: Rect; board: Rect; bar: Rect; cell: number }

const MAX_CONTENT_WIDTH = 720
const SIDE_MARGIN = 12

/** Works for any screen size, whole or fractional. */
export function computeLayout(width: number, height: number, rows: number, cols: number): Layout {
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH)
  const x = Math.round((width - contentWidth) / 2)
  const slotsY = Math.round(height * 0.14)
  const yardY = Math.round(height * 0.28)
  const barY = Math.round(height * 0.88)
  const yardHeight = barY - yardY

  const cell = Math.floor(Math.min((contentWidth - 2 * SIDE_MARGIN) / cols, yardHeight / rows))
  const board = { width: cell * cols, height: cell * rows }
  return {
    queue: { x, y: 0, width: contentWidth, height: slotsY },
    slots: { x, y: slotsY, width: contentWidth, height: yardY - slotsY },
    board: {
      x: Math.round((width - board.width) / 2),
      y: yardY + Math.floor((yardHeight - board.height) / 2),
      ...board,
    },
    bar: { x, y: barY, width: contentWidth, height: height - barY },
    cell,
  }
}

export function cellCenter({ board, cell }: Layout, { row, col }: Cell): { x: number; y: number } {
  return { x: board.x + (col + 0.5) * cell, y: board.y + (row + 0.5) * cell }
}

export function slotCenter(layout: Layout, slot: number, slotCount: number): { x: number; y: number } {
  const { x, y, width, height } = layout.slots
  const fromMiddle = slot - (slotCount - 1) / 2
  return { x: x + width / 2 + fromMiddle * slotPitch(layout, slotCount), y: y + height / 2 }
}

/** A slot is as big as a yard cell where there is room, so a car keeps its size when it parks. */
export function slotSize(layout: Layout, slotCount: number): number {
  return Math.min(layout.cell, layout.slots.height * 0.8, slotPitch(layout, slotCount) * 0.9)
}

/** Customer 0 stands at the left edge. The first `pickable` are larger and fully opaque. */
export function customerSpot(
  { queue }: Layout, index: number, pickable: number,
): { x: number; y: number; size: number; alpha: number } {
  const large = Math.min(queue.height * 0.62, queue.width * 0.14)
  const small = large * 0.68
  const gap = large * 0.12

  const inFront = Math.min(index, pickable)
  const behind = index - inFront
  const size = index < pickable ? large : small
  return {
    x: queue.x + SIDE_MARGIN + inFront * (large + gap) + behind * (small + gap) + size / 2,
    y: queue.y + queue.height / 2,
    size,
    alpha: index < pickable ? 1 : Math.max(0.8 - 0.07 * behind, 0.45),
  }
}

/** Distance between the centres of two neighbouring slots. */
function slotPitch({ slots, cell }: Layout, slotCount: number): number {
  return Math.min(cell * 1.35, slots.width / slotCount)
}
