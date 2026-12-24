import { createState } from '../../src/rules/level.ts'
import { createSolver } from '../../src/rules/solver.ts'
import { applyTap } from '../../src/rules/tap.ts'
import type { TapOutcome } from '../../src/rules/tap.ts'
import type { Color, GameState, Level, RulesConfig } from '../../src/rules/types.ts'
import { createRandom } from './random.ts'

export interface Score {
  /** The fewest topples that win. */
  par: number
  /** How often the simulated player wins, from 0 to 1. Exact, not sampled. */
  winRate: number
  /** The most cars that fall at once on a way to win with `par` topples. */
  longestRow: number
  /** The most moves a player can still make after the move that spoiled the game. */
  lateness: number
}

/** A little above the heaviest handmade level. */
export const MAX_SOLVER_LOAD = 3_100

const COLORS: readonly Color[] = ['A', 'B', 'C', 'D']
/** Characters in a key: a car that left the yard, and the cell at the top left. */
const GONE = '.'.charCodeAt(0)
const FIRST_CELL = '0'.charCodeAt(0)

const LOAD_GAMES = 60
const LOAD_SEED = 3

interface Move { state: GameState; outcome: Extract<TapOutcome, { kind: 'exit' | 'topple' }> }

/** What is known about one position. */
interface Position {
  /** The fewest topples that still win, or null if the position is lost. */
  par: number | null
  winRate: number
  longestRow: number
  /** The most moves that can still be made. */
  movesLeft: number
}

const WON: Position = { par: 0, winRate: 1, longestRow: 0, movesLeft: 0 }
const LOST: Position = { par: null, winRate: 0, longestRow: 0, movesLeft: 0 }

/** Null when the level cannot be won, or when it has more than `maxPositions` positions. */
export function scoreLevel(level: Level, config: RulesConfig, maxPositions = 30_000): Score | null {
  const start = createState(level, config)
  const known = new Map<string, Position>()
  let lateness = 0

  /** Null when there are too many positions. */
  function visit(state: GameState): Position | null {
    const key = keyOf(state, start.cars.length)
    const seen = known.get(key)
    if (seen) return seen

    const moves = movesFrom(state)
    const nexts: Position[] = []
    for (const move of moves) {
      const next = visit(move.state)
      if (!next) return null
      nexts.push(next)
    }
    if (known.size >= maxPositions) return null

    const position = moves.length > 0 ? judge(moves, nexts) : isWon(state) ? WON : LOST
    if (position.par !== null) {
      for (const next of nexts) if (next.par === null) lateness = Math.max(lateness, next.movesLeft)
    }
    known.set(key, position)
    return position
  }

  const position = visit(start)
  if (!position || position.par === null) return null
  const { par, winRate, longestRow } = position
  return { par, winRate, longestRow, lateness }
}

/**
 * The most lost positions the solver has to go through after one move, over 60 random games. The phone waits for that.
 * Asks the solver what `GameSession` asks: about each new position, and after a bad move also about the one before it.
 */
export function solverLoad(level: Level, config: RulesConfig): number {
  const random = createRandom(LOAD_SEED)
  let load = 0
  for (let game = 0; game < LOAD_GAMES; game++) {
    const solver = createSolver()
    let current = createState(level, config)
    let moves = movesFrom(current)
    while (moves.length > 0) {
      const { state } = moves[Math.floor(random() * moves.length)]
      const countBefore = solver.lostCount
      const isBad = !solver.isWinnable(state)
      if (isBad) solver.isWinnable(current)
      load = Math.max(load, solver.lostCount - countBefore)
      if (isBad) break
      current = state
      moves = movesFrom(current)
    }
  }
  return load
}

/** Works out a position from its moves, of which there is at least one, and from where they lead. */
function judge(moves: Move[], nexts: Position[]): Position {
  let par: number | null = null
  let longestRow = 0
  let movesLeft = 0
  // The simulated player avoids losing at once, and likes best to send off the very car they tap.
  let [safe, safeWins, served, servedWins] = [0, 0, 0, 0]

  moves.forEach(({ outcome }, index) => {
    const next = nexts[index]
    movesLeft = Math.max(movesLeft, next.movesLeft + 1)

    if (next.par !== null) {
      const fallen = outcome.kind === 'topple' ? outcome.toppled.length : 0
      const topples = next.par + (fallen > 0 ? 1 : 0)
      const row = Math.max(fallen, next.longestRow)
      if (par === null || topples < par) [par, longestRow] = [topples, row]
      else if (topples === par) longestRow = Math.max(longestRow, row)
    }

    if (next === LOST) return
    safe++
    safeWins += next.winRate
    if (outcome.kind === 'exit' && outcome.departures.some(({ carId }) => carId === outcome.carId)) {
      served++
      servedWins += next.winRate
    }
  })

  const winRate = served > 0 ? servedWins / served : safe > 0 ? safeWins / safe : 0
  return { par, winRate, longestRow, movesLeft }
}

/** The taps that make a car leave the yard or topple others. Without any, the game is over. */
function movesFrom(state: GameState): Move[] {
  const moves: Move[] = []
  for (const { id } of state.cars) {
    const result = applyTap(state, id)
    if (result && result.outcome.kind !== 'shake') moves.push({ state: result.state, outcome: result.outcome })
  }
  return moves
}

function isWon({ cars, slots }: GameState): boolean {
  return cars.length === 0 && slots.every((car) => car === null)
}

/**
 * One character per car, by id, for the cell it stands on. Does not sort, because that takes the most time.
 * Two cars of the same kind that trade places count as two positions, which changes no result.
 * Every part but the queue has a fixed length, so the parts need nothing between them.
 */
function keyOf({ cars, cols, slots, queue, topplesLeft }: GameState, carCount: number): string {
  const codes = Array<number>(carCount + COLORS.length).fill(GONE)
  for (const { id, row, col } of cars) codes[id] = FIRST_CELL + row * cols + col
  COLORS.forEach((color, index) => {
    let waiting = 0
    for (const car of slots) if (car?.color === color) waiting++
    codes[carCount + index] = waiting
  })
  codes.push(topplesLeft)
  for (const color of queue) codes.push(color.charCodeAt(0))
  return String.fromCharCode(...codes)
}
