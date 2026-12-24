import type { Car, Cell, Dir, GameState } from './types.ts'

/** `queueIndex` is the customer's place just before leaving. */
export interface Departure { carId: number; slot: number; queueIndex: number }

/**
 * `path` holds the empty cells driven through; `toppled` starts at the nearest car.
 * `blocker` is the cell that stops the move: the one the car runs into, or the one behind a row that could topple.
 * It can lie just outside the yard.
 */
export type TapOutcome =
  | { kind: 'exit'; carId: number; path: Cell[]; slot: number; departures: Departure[] }
  | { kind: 'topple'; carId: number; path: Cell[]; toppled: number[] }
  | { kind: 'shake'; carId: number; path: Cell[]; reason: 'blocked'; blocker: Cell }
  | { kind: 'shake'; carId: number; path: Cell[]; reason: 'no_topples' }

const STEP: Record<Dir, Cell> = {
  '^': { row: -1, col: 0 },
  'v': { row: 1, col: 0 },
  '<': { row: 0, col: -1 },
  '>': { row: 0, col: 1 },
}

/**
 * Plays one tap without modifying `state`. A shake returns the same `state` object.
 * Returns null if the car is not in the yard or every slot is taken.
 */
export function applyTap(state: GameState, carId: number): { state: GameState; outcome: TapOutcome } | null {
  const car = state.cars.find((c) => c.id === carId)
  const slot = state.slots.indexOf(null)
  if (!car || slot === -1) return null

  const path: Cell[] = []
  let cell = nextCell(car, car.dir)
  while (isFree(state, cell)) {
    path.push(cell)
    cell = nextCell(cell, car.dir)
  }

  if (!isInside(state, cell)) {
    const { departures, ...rest } = parkAndPickUp(state, car, slot)
    return { state: { ...state, ...rest }, outcome: { kind: 'exit', carId, path, slot, departures } }
  }

  const { row, behind } = findToppleRow(state, cell, car.dir)
  if (row.length === 0 || !isFree(state, behind)) {
    return { state, outcome: { kind: 'shake', carId, path, reason: 'blocked', blocker: behind } }
  }
  if (state.topplesLeft === 0) return { state, outcome: { kind: 'shake', carId, path, reason: 'no_topples' } }

  const cars = state.cars.map((c) => (row.includes(c) ? { ...c, ...nextCell(c, car.dir) } : c))
  return {
    state: { ...state, cars, topplesLeft: state.topplesLeft - 1 },
    outcome: { kind: 'topple', carId, path, toppled: row.map((c) => c.id) },
  }
}

/** Parks the car, then lets matching cars and customers leave until no pair is left. */
function parkAndPickUp(state: GameState, car: Car, slot: number) {
  const cars = state.cars.filter((c) => c !== car)
  const slots = [...state.slots]
  const queue = [...state.queue]
  const departures: Departure[] = []
  slots[slot] = car

  let next = findDeparture(slots, queue, state.pickable)
  while (next) {
    departures.push(next)
    slots[next.slot] = null
    queue.splice(next.queueIndex, 1)
    next = findDeparture(slots, queue, state.pickable)
  }
  return { cars, slots, queue, departures }
}

/** The lowest slot that matches goes first, with the customer nearest the front. */
function findDeparture(slots: GameState['slots'], queue: GameState['queue'], pickable: number): Departure | null {
  const waiting = queue.slice(0, pickable)
  for (const [slot, car] of slots.entries()) {
    if (!car) continue
    const queueIndex = waiting.indexOf(car.color)
    if (queueIndex !== -1) return { carId: car.id, slot, queueIndex }
  }
  return null
}

/** The unbroken row of crosswise cars starting at `start`, which can be empty, and the cell right behind it. */
function findToppleRow(state: GameState, start: Cell, dir: Dir): { row: Car[]; behind: Cell } {
  const row: Car[] = []
  let cell = start
  let car = carAt(state, cell)
  while (car && isCrosswise(car.dir, dir)) {
    row.push(car)
    cell = nextCell(cell, dir)
    car = carAt(state, cell)
  }
  return { row, behind: cell }
}

function nextCell({ row, col }: Cell, dir: Dir): Cell {
  return { row: row + STEP[dir].row, col: col + STEP[dir].col }
}

function isCrosswise(a: Dir, b: Dir): boolean {
  return (STEP[a].row === 0) !== (STEP[b].row === 0)
}

function isInside(state: GameState, { row, col }: Cell): boolean {
  return row >= 0 && row < state.rows && col >= 0 && col < state.cols
}

function isFree(state: GameState, cell: Cell): boolean {
  return isInside(state, cell) && !carAt(state, cell) && !state.obstacles.some((o) => isSameCell(o, cell))
}

function carAt(state: GameState, cell: Cell): Car | undefined {
  return state.cars.find((c) => isSameCell(c, cell))
}

function isSameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col
}
