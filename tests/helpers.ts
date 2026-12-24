import levels from '../src/levels/levels.json'
import { createState, parseLevels } from '../src/rules/level.ts'
import type { GameState, RulesConfig } from '../src/rules/types.ts'

const defaults: RulesConfig = { slots: 3, pickable: 2, maxTopples: 3 }

/** The shipped levels, parsed. */
export const game = parseLevels(levels)

/** Builds a state from a small map. The queue does not have to match the cars. */
export function make(map: string[], queue: string, config: Partial<RulesConfig> = {}): GameState {
  return createState({ id: 0, par: 0, queue, map }, { ...defaults, ...config })
}
