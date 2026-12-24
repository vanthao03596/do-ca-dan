import { applyTap } from './tap.ts'
import type { GameState } from './types.ts'

export type LossReason = 'slots_full' | 'stuck'
export type GameStatus = { kind: 'playing' } | { kind: 'won' } | { kind: 'lost'; reason: LossReason }

/** Judges a state between taps, when every matching car has already left. */
export function getStatus(state: GameState): GameStatus {
  if (state.cars.length === 0 && state.slots.every((car) => car === null)) return { kind: 'won' }
  // Must come before the stuck check: applyTap returns null for every car once the slots are full.
  if (!state.slots.includes(null)) return { kind: 'lost', reason: 'slots_full' }
  if (!state.cars.some((car) => canAct(state, car.id))) return { kind: 'lost', reason: 'stuck' }
  return { kind: 'playing' }
}

/** Topples made by following the guide are not counted. A count below `par` still earns 3 stars. */
export function starsFor(countedTopples: number, par: number): 1 | 2 | 3 {
  if (countedTopples <= par) return 3
  return countedTopples === par + 1 ? 2 : 1
}

/** Whether tapping the car would make it leave the yard or topple others. */
function canAct(state: GameState, carId: number): boolean {
  const result = applyTap(state, carId)
  return result !== null && result.outcome.kind !== 'shake'
}
