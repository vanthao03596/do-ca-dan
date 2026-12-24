export type Color = 'A' | 'B' | 'C' | 'D'
export type Dir = '^' | 'v' | '<' | '>'

/** Rows and columns count from 0, from the top left. */
export interface Cell { row: number; col: number }
export interface Car extends Cell { id: number; color: Color; dir: Dir }

export interface RulesConfig { slots: number; pickable: number; maxTopples: number }
export const HINT_KEYS = ['tap', 'match', 'slots', 'hold', 'topple'] as const
export type HintKey = (typeof HINT_KEYS)[number]
/** `car` is where the car the hand points at starts. Only 'tap', 'hold' and 'topple' have one. */
export interface GuideStep { say: HintKey; car?: Cell }
export interface Level { id: number; par: number; queue: string; map: string[]; guide?: GuideStep[] }

export interface GameState {
  rows: number; cols: number; pickable: number; topplesLeft: number
  obstacles: readonly Cell[]
  /** Cars still in the yard. */
  cars: readonly Car[]
  /** Always `config.slots` long; a car keeps its place while it waits. */
  slots: readonly (Car | null)[]
  /** Element 0 is the customer at the front. */
  queue: readonly Color[]
}
