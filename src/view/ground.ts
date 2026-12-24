import { DARK_SLAB_FRAMES, SLAB_FRAMES, WORN_SLAB_FRAMES } from './frames.ts'
import type { PropName } from './frames.ts'
import type { Layout } from './layout.ts'

/** From the centre of a cell down to where the wheels of a bike touch the ground. */
export const GROUND_Y = 19

/** `x` is the middle of the object, `ground` the row below its feet. */
export interface PropSpot { name: PropName; x: number; ground: number }

/** The remainders of a cell that make its slab a worn one, in the order of `WORN_SLAB_FRAMES`. */
const WORN_REMAINDERS = [3, 8, 12]
/** The least room beside, above or below the yard that takes objects. */
const MIN_SIDE_ROOM = 48
const MIN_ROOM = 40
/** From the yard to the middle of an object beside it. */
const SIDE_DISTANCE = 30
/** From the feet of an object to the yard below it, or to the bottom bar. */
const YARD_DISTANCE = 8
const BAR_DISTANCE = 6

/** The slab of a cell. Outside the yard, where row or col may be negative, only the dark ones. */
export function slabAt(row: number, col: number, isInside: boolean): string {
  const turn = remainder(row * 3 + col * 5 + row * col, 4)
  if (!isInside) return DARK_SLAB_FRAMES[turn]
  const worn = WORN_REMAINDERS.indexOf(remainder(row * 7 + col * 13, 17))
  return WORN_SLAB_FRAMES[worn] ?? SLAB_FRAMES[turn]
}

/** The objects around the yard: beside it on a wide screen, otherwise above and below it where there is room. */
export function propSpots({ slots, hint, board, bar, cell }: Layout, width: number): PropSpot[] {
  const right = board.x + board.width
  const bottom = board.y + board.height
  if (Math.min(board.x, width - right) >= MIN_SIDE_ROOM) {
    const first = board.y + cell / 2 + GROUND_Y
    const last = bottom - cell / 2 + GROUND_Y
    return [
      { name: 'kumquat', x: board.x - SIDE_DISTANCE, ground: first },
      { name: 'cone', x: board.x - SIDE_DISTANCE, ground: last },
      { name: 'tea', x: right + SIDE_DISTANCE, ground: first },
      { name: 'tyres', x: right + SIDE_DISTANCE, ground: last },
    ]
  }

  const above = hint ?? slots
  const spots: PropSpot[] = []
  if (board.y - (above.y + above.height) >= MIN_ROOM) {
    const ground = board.y - YARD_DISTANCE
    spots.push(
      { name: 'herbs', x: 30, ground },
      { name: 'tea', x: width - 62, ground },
      { name: 'kumquat', x: width - 28, ground },
    )
  }
  if (bar.y - bottom >= MIN_ROOM) {
    const ground = bar.y - BAR_DISTANCE
    spots.push(
      { name: 'cone', x: 26, ground },
      { name: 'tyres', x: 64, ground },
      { name: 'herbs', x: width - 34, ground },
    )
  }
  return spots
}

/** Never negative, unlike `%`. */
function remainder(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor
}
