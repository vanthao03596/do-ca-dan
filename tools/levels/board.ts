import type { Dir, Level } from '../../src/rules/types.ts'
import type { Slot } from './curve.ts'

/** Two yards that differ in a smaller share of their cells look alike. */
export const MIN_DIFFERENCE = 0.25

const EMPTY = '.'
const OBSTACLE = '#'
const COLORS = 'ABCD'
/** Clockwise. */
const DIRS: readonly Dir[] = ['^', '>', 'v', '<']

/** The cells of a yard row after row, and the customers. */
interface Draft { cells: string[]; queue: string[] }

/** Changes the draft in place. */
type Change = (random: () => number, draft: Draft) => void

const CHANGES: readonly { share: number; change: Change }[] = [
  { share: 0.3, change: moveCar },
  { share: 0.2, change: turnCar },
  { share: 0.15, change: swapCars },
  { share: 0.25, change: swapCustomers },
  { share: 0.1, change: moveObstacle },
]

export function randomLevel(random: () => number, slot: Slot): Level {
  const { id, par, rows, cols, cars, colors, obstacles } = slot
  const queue = Array.from({ length: cars }, (_, i) => COLORS[i % colors])
  const cells = [
    ...queue.map((color) => color + pick(random, DIRS)),
    ...Array<string>(obstacles).fill(OBSTACLE),
    ...Array<string>(rows * cols - cars - obstacles).fill(EMPTY),
  ]
  shuffle(random, cells)
  shuffle(random, queue)
  return { id, par, queue: queue.join(''), map: toMap(cells, cols) }
}

/** One small change. The cars of every colour still match the customers. */
export function changeLevel(random: () => number, level: Level): Level {
  const grid = toGrid(level.map)
  while (true) {
    const draft: Draft = { cells: grid.flat(), queue: [...level.queue] }
    pickChange(random)(random, draft)
    const changed = { ...level, queue: draft.queue.join(''), map: toMap(draft.cells, grid[0].length) }
    // Two equal cars that trade places, or an obstacle to move where there is none, change nothing.
    if (changed.queue !== level.queue || changed.map.some((row, i) => row !== level.map[i])) return changed
  }
}

/** The share of cells that differ, at the turn or mirror image where the two look most alike. Colours do not count. */
export function difference(a: readonly string[], b: readonly string[]): number {
  const target = withoutColors(a)
  let turned = withoutColors(b)
  let least = 1
  for (let turn = 0; turn < DIRS.length; turn++) {
    least = Math.min(least, shareOfDifferent(target, turned), shareOfDifferent(target, mirror(turned)))
    turned = turnClockwise(turned)
  }
  return least
}

function pickChange(random: () => number): Change {
  let left = random()
  for (const { share, change } of CHANGES) {
    if (left < share) return change
    left -= share
  }
  return CHANGES[0].change // only when rounding leaves a rest
}

function moveCar(random: () => number, { cells }: Draft): void {
  swap(cells, pickIndex(random, cells, isCar), pickIndex(random, cells, isEmpty))
}

function turnCar(random: () => number, { cells }: Draft): void {
  const index = pickIndex(random, cells, isCar)
  const [color, dir] = cells[index]
  cells[index] = color + pick(random, DIRS.filter((other) => other !== dir))
}

function swapCars(random: () => number, { cells }: Draft): void {
  swap(cells, pickIndex(random, cells, isCar), pickIndex(random, cells, isCar))
}

function swapCustomers(random: () => number, { queue }: Draft): void {
  const front = Math.floor(random() * (queue.length - 1))
  const back = front + 1 + Math.floor(random() * 3)
  if (back < queue.length) swap(queue, front, back)
}

function moveObstacle(random: () => number, { cells }: Draft): void {
  if (cells.includes(OBSTACLE)) {
    swap(cells, pickIndex(random, cells, (cell) => cell === OBSTACLE), pickIndex(random, cells, isEmpty))
  }
}

function isEmpty(cell: string): boolean {
  return cell === EMPTY
}

function isCar(cell: string): boolean {
  return cell !== EMPTY && cell !== OBSTACLE
}

function pick<T>(random: () => number, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)]
}

/** The place of a random cell among those that match. */
function pickIndex(random: () => number, cells: readonly string[], matches: (cell: string) => boolean): number {
  return pick(random, [...cells.keys()].filter((index) => matches(cells[index])))
}

function swap(items: string[], i: number, j: number): void {
  [items[i], items[j]] = [items[j], items[i]]
}

function shuffle(random: () => number, items: string[]): void {
  for (let i = items.length - 1; i > 0; i--) swap(items, i, Math.floor(random() * (i + 1)))
}

function toGrid(map: readonly string[]): string[][] {
  return map.map((row) => row.split(' '))
}

function toMap(cells: readonly string[], cols: number): string[] {
  return Array.from({ length: cells.length / cols }, (_, row) => cells.slice(row * cols, (row + 1) * cols).join(' '))
}

/** Cars become only their direction. */
function withoutColors(map: readonly string[]): string[][] {
  return toGrid(map).map((row) => row.map((cell) => (isCar(cell) ? cell[1] : cell)))
}

function turnClockwise(grid: string[][]): string[][] {
  return grid[0].map((_, col) => grid.map((row) => turnCell(row[col])).reverse())
}

function turnCell(cell: string): string {
  const index = DIRS.indexOf(cell as Dir)
  return index === -1 ? cell : DIRS[(index + 1) % DIRS.length]
}

/** Left and right trade places. */
function mirror(grid: string[][]): string[][] {
  return grid.map((row) => row.map((cell) => (cell === '<' ? '>' : cell === '>' ? '<' : cell)).reverse())
}

function shareOfDifferent(a: string[][], b: string[][]): number {
  if (a.length !== b.length || a[0].length !== b[0].length) return 1
  const cells = a.flat()
  const others = b.flat()
  return cells.filter((cell, index) => cell !== others[index]).length / cells.length
}
