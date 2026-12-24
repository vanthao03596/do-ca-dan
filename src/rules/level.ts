import { HINT_KEYS } from './types.ts'
import type { Car, Cell, Color, Dir, GameState, GuideStep, HintKey, Level, RulesConfig } from './types.ts'

const CAR_TOKEN = /^[A-D][\^v<>]$/
const NEEDS_CAR: Record<HintKey, boolean> = { tap: true, match: false, slots: false, hold: true, topple: true }

/** Checks the level file. Throws an Error that names the level at fault. */
export function parseLevels(data: unknown): { config: RulesConfig; levels: Level[] } {
  if (!isRecord(data) || !isRecord(data.config)) throw new Error('Level file: "config" is missing')
  if (!Array.isArray(data.levels)) throw new Error('Level file: "levels" must be a list')
  return { config: parseConfig(data.config), levels: data.levels.map(parseLevel) }
}

export function createState(level: Level, config: RulesConfig): GameState {
  return {
    ...readMap(level),
    pickable: config.pickable,
    topplesLeft: config.maxTopples,
    slots: Array<Car | null>(config.slots).fill(null),
    queue: [...level.queue] as Color[],
  }
}

function parseConfig(config: Record<string, unknown>): RulesConfig {
  const read = (key: keyof RulesConfig): number => {
    const value = config[key]
    if (!isCount(value)) throw new Error(`Level file: config.${key} must be a whole number, 0 or more`)
    return value
  }
  return { slots: read('slots'), pickable: read('pickable'), maxTopples: read('maxTopples') }
}

function parseLevel(data: unknown, index: number): Level {
  if (!isRecord(data) || !isCount(data.id)) {
    throw new Error(`Level file: levels[${index}] needs an "id" that is a whole number`)
  }
  const { id, par, queue, map, guide } = data
  if (!isCount(par)) fail(id, '"par" must be a whole number, 0 or more')
  if (typeof queue !== 'string') fail(id, '"queue" must be a string')
  if (!Array.isArray(map) || map.length === 0 || !map.every((row) => typeof row === 'string')) {
    fail(id, '"map" must be a list of rows')
  }

  const level: Level = { id, par, queue, map }
  const { cars } = readMap(level)

  const carColors = cars.map((car) => car.color).sort().join('')
  const customerColors = [...queue].sort().join('')
  if (carColors !== customerColors) {
    fail(id, `cars (${carColors}) and customers (${customerColors}) do not match`)
  }

  if (guide !== undefined) {
    if (!Array.isArray(guide) || guide.length === 0) fail(id, '"guide" must be a list of one or more steps')
    level.guide = guide.map((step, stepIndex) => parseStep(id, step, stepIndex, cars))
  }
  return level
}

function parseStep(id: number, step: unknown, index: number, cars: readonly Car[]): GuideStep {
  if (!isRecord(step) || !isHintKey(step.say)) {
    fail(id, `guide[${index}] needs a "say" that is one of ${HINT_KEYS.join(', ')}`)
  }
  const { say, row, col } = step
  if (!NEEDS_CAR[say]) {
    if (row !== undefined || col !== undefined) fail(id, `guide[${index}] says "${say}", which has no car`)
    return { say }
  }
  const target = cars.find((car) => car.row === row && car.col === col)
  if (!target) fail(id, `guide[${index}] must point at a car`)
  return { say, car: { row: target.row, col: target.col } }
}

function readMap({ id, map }: Level): Pick<GameState, 'rows' | 'cols' | 'obstacles' | 'cars'> {
  const grid = map.map((row) => row.split(' '))
  const cols = grid[0].length
  const obstacles: Cell[] = []
  const cars: Car[] = []

  grid.forEach((tokens, row) => {
    if (tokens.length !== cols) fail(id, `row ${row} has ${tokens.length} cells, expected ${cols}`)
    tokens.forEach((token, col) => {
      if (token === '.') return
      if (token === '#') obstacles.push({ row, col })
      else if (CAR_TOKEN.test(token)) {
        cars.push({ id: cars.length, color: token[0] as Color, dir: token[1] as Dir, row, col })
      } else fail(id, `unknown cell "${token}" at row ${row}, col ${col}`)
    })
  })
  return { rows: grid.length, cols, obstacles, cars }
}

function fail(id: number, reason: string): never {
  throw new Error(`Level ${id}: ${reason}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isHintKey(value: unknown): value is HintKey {
  return HINT_KEYS.some((key) => key === value)
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0
}
