export const LEVEL_COUNT = 50
/** Made by hand. The tool never touches them. */
export const KEPT: readonly number[] = [1, 2, 3, 20, 50]
/** How far a level may be from the win rate of its slot. */
export const WIN_RATE_TOLERANCE = 0.03

/** What the level at one place in the game has to be like. */
export interface Slot {
  id: number; rows: number; cols: number; cars: number; colors: number; obstacles: number
  par: number
  /** The way to win has a topple of at least this many cars. */
  minRow: number
  winRate: number
}

/** Five levels make one wave: easy at first, a peak at the end. */
const WAVE = [0.08, 0.04, 0, -0.07, -0.22]
const PEAK = WAVE.length - 1

export function slotFor(id: number): Slot {
  const step = (id - 1) % WAVE.length
  const yard = yardFor(id)
  return {
    id,
    ...yard,
    cars: yard.cars + (step >= 3 ? 2 : 0),
    par: parFor(id, step),
    minRow: step === 0 || step === 2 ? 3 : 2,
    winRate: Math.min(0.97, 0.9 - (0.45 * (id - 4)) / 46 + WAVE[step]),
  }
}

function yardFor(id: number): Pick<Slot, 'rows' | 'cols' | 'colors' | 'cars' | 'obstacles'> {
  if (id <= 10) return { rows: 6, cols: 6, colors: 3, cars: 10, obstacles: id % 2 }
  if (id <= 24) return { rows: 7, cols: 6, colors: 4, cars: 12, obstacles: 1 }
  return { rows: 7, cols: 7, colors: 4, cars: 14, obstacles: 1 + (id % 3) }
}

function parFor(id: number, step: number): number {
  if (step === PEAK) return id >= 40 ? 3 : 2
  return id >= 25 && step >= 2 ? 2 : 1
}
