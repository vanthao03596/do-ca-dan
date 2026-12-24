import type { Level, RulesConfig } from '../../src/rules/types.ts'
import { changeLevel, randomLevel } from './board.ts'
import { WIN_RATE_TOLERANCE } from './curve.ts'
import type { Slot } from './curve.ts'
import { createRandom } from './random.ts'
import { MAX_SOLVER_LOAD, scoreLevel, solverLoad } from './score.ts'
import type { Score } from './score.ts'

export interface Candidate extends Score { queue: string; map: string[] }

/** How many candidates to find for a slot. */
export const CANDIDATES = 3

const SEEDS = 12
/** How many yards one seed may score. */
const MAX_SCORED = 4_000
/** How often one random yard is changed before a new one takes its place. */
const CHANGES = 250
const MAX_POSITIONS = 12_000

/** The best first. The same arguments give the same result. Fewer than `CANDIDATES`, even none, when it finds no more. */
export function findCandidates(slot: Slot, config: RulesConfig, round: number): Candidate[] {
  const found: Candidate[] = []
  for (let n = 0; n < SEEDS && found.length < CANDIDATES; n++) {
    const candidate = findCandidate(slot, config, slot.id * 1_000 + round * 20 + n)
    if (candidate) found.push(candidate)
  }
  // Longer rows are more fun. After that, a mistake should show soon.
  return found.sort((a, b) => b.longestRow - a.longestRow || a.lateness - b.lateness)
}

/** Starts from random yards and changes them bit by bit until one is as hard as the slot asks. */
function findCandidate(slot: Slot, config: RulesConfig, seed: number): Candidate | null {
  const random = createRandom(seed)
  let scored = 0
  const scoreNext = (level: Level): Score | null => {
    scored++
    return scoreLevel(level, config, MAX_POSITIONS)
  }

  while (scored < MAX_SCORED) {
    let level = randomLevel(random, slot)
    let score = scoreNext(level)
    if (!score) continue

    let distance = distanceTo(slot, score)
    for (let i = 0; i < CHANGES && distance > 0 && scored < MAX_SCORED; i++) {
      const changed = changeLevel(random, level)
      const changedScore = scoreNext(changed)
      if (!changedScore) continue
      const changedDistance = distanceTo(slot, changedScore)
      // Now and then takes a worse yard, less and less often, so that it does not get stuck.
      const heat = 0.15 * (1 - i / CHANGES) + 0.005
      if (changedDistance <= distance || random() < Math.exp((distance - changedDistance) / heat)) {
        level = changed
        score = changedScore
        distance = changedDistance
      }
    }

    if (distance === 0 && solverLoad(level, config) <= MAX_SOLVER_LOAD) {
      return { ...score, queue: level.queue, map: level.map }
    }
  }
  return null
}

/** 0 when the level is all that the slot asks for. */
function distanceTo(slot: Slot, { par, winRate, longestRow }: Score): number {
  return 0.5 * Math.abs(par - slot.par)
    + 0.3 * Math.max(0, slot.minRow - longestRow)
    + Math.max(0, Math.abs(winRate - slot.winRate) - WIN_RATE_TOLERANCE)
}
