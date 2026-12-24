import { getStatus } from './status.ts'
import { applyTap } from './tap.ts'
import type { GameState } from './types.ts'

/** Remembers results between calls, so use one solver per level and configuration. */
export interface Solver {
  isWinnable(state: GameState): boolean
  /** The fewest topples that still win, or null if the position is lost. Slower than `isWinnable`. */
  minTopples(state: GameState): number | null
  /** How many lost positions it remembers: the work it has done so far. */
  readonly lostCount: number
}

export function createSolver(): Solver {
  const lost = new Set<string>()
  const fewest = new Map<string, number | null>()

  function isWinnable(state: GameState): boolean {
    if (getStatus(state).kind === 'won') return true
    const key = keyOf(state)
    if (lost.has(key)) return false
    const { exits, topples } = nextStates(state)
    if (exits.some(isWinnable) || topples.some(isWinnable)) return true
    lost.add(key)
    return false
  }

  function minTopples(state: GameState): number | null {
    if (getStatus(state).kind === 'won') return 0
    const key = keyOf(state)
    const known = fewest.get(key)
    if (known !== undefined) return known
    const { exits, topples } = nextStates(state)
    const counts = [
      ...exits.map(minTopples),
      ...topples.map(minTopples).map((count) => (count === null ? null : count + 1)),
    ].filter((count) => count !== null)
    const best = counts.length > 0 ? Math.min(...counts) : null
    fewest.set(key, best)
    return best
  }

  return { isWinnable, minTopples, get lostCount() { return lost.size } }
}

function nextStates(state: GameState): { exits: GameState[]; topples: GameState[] } {
  const exits: GameState[] = []
  const topples: GameState[] = []
  for (const { id } of state.cars) {
    const result = applyTap(state, id)
    if (result?.outcome.kind === 'exit') exits.push(result.state)
    if (result?.outcome.kind === 'topple') topples.push(result.state)
  }
  return { exits, topples }
}

/** Leaves out car ids and the order of the slots: neither changes whether a position can be won. */
function keyOf({ cars, slots, queue, topplesLeft }: GameState): string {
  const yard = cars.map((car) => `${car.color}${car.dir}${car.row},${car.col}`).sort().join(' ')
  const waiting = slots.map((car) => car?.color ?? '').sort().join('')
  return `${yard}|${waiting}|${queue.join('')}|${topplesLeft}`
}
