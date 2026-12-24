import type { GuideStep, Level, RulesConfig } from '../../src/rules/types.ts'
import { difference, MIN_DIFFERENCE } from './board.ts'
import { KEPT, LEVEL_COUNT } from './curve.ts'
import type { Candidate } from './search.ts'

/** What was found for one slot. `round` counts how often the candidates were made anew. */
export interface PoolEntry { round: number; candidates: Candidate[] }
/** By level id. */
export type Pool = Record<string, PoolEntry>

/** The text of levels.json, in the layout of the file. */
export function formatLevels(data: { config: RulesConfig; levels: readonly Level[] }): string {
  const levels = data.levels.map((level) => `    ${formatLevel(level)}`).join(',\n')
  return `{\n  "config": ${formatFlat(data.config)},\n  "levels": [\n${levels}\n  ]\n}\n`
}

export function formatPool(pool: Pool): string {
  const entries = Object.entries(pool).map(([id, { round, candidates }]) => {
    const lines = candidates.map(({ map, ...rest }) => `\n    { ${formatFields(rest)}, ${formatMap(map)} }`)
    return `  "${id}": { "round": ${round}, "candidates": [${lines.join(',')}] }`
  })
  return `{\n${entries.join(',\n')}\n}\n`
}

/** The kept levels from `current`, the first candidate for every other. Throws and names the level that has none. */
export function assembleLevels(current: readonly Level[], pool: Pool): Level[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1
    if (KEPT.includes(id)) {
      const level = current.find((other) => other.id === id)
      if (!level) throw new Error(`Màn ${id} làm bằng tay, nhưng không có trong levels.json`)
      return level
    }
    const candidate = pool[id]?.candidates[0]
    if (!candidate) throw new Error(`Màn ${id} chưa có ứng viên nào`)
    const { par, queue, map } = candidate
    return { id, par, queue, map }
  })
}

/** The first candidate goes to the end. Throws for a kept level, and when there is no other candidate. */
export function swapCandidate(pool: Pool, id: number): Pool {
  if (KEPT.includes(id)) throw new Error(`Màn ${id} làm bằng tay, không có màn dự bị`)
  const entry = pool[id]
  if (!entry || entry.candidates.length < 2) {
    throw new Error(`Màn ${id} không còn màn dự bị nào khác, sinh màn mới bằng: npm run levels -- make ${id}`)
  }
  const [first, ...others] = entry.candidates
  return { ...pool, [id]: { ...entry, candidates: [...others, first] } }
}

/**
 * Puts what was found into the pool, without the candidates that look like a level already chosen. Goes by level id,
 * so the order of `found` does not matter. A slot that gets nothing new keeps its old candidates, and the later of
 * the two rounds, so that the next round is one that was not tried yet.
 */
export function mergeFound(pool: Pool, found: ReadonlyMap<number, PoolEntry>, handmade: readonly Level[]): Pool {
  const merged = { ...pool }
  const staying = Object.keys(pool).filter((id) => !found.has(Number(id)))
  const chosen = [...handmade, ...staying.flatMap((id) => pool[id].candidates.slice(0, 1))].map(({ map }) => map)
  const isNew = ({ map }: Candidate) => chosen.every((other) => difference(map, other) >= MIN_DIFFERENCE)

  for (const [id, { round, candidates }] of [...found].sort(([a], [b]) => a - b)) {
    const fresh = candidates.filter(isNew)
    const old = pool[id] ?? { round, candidates: [] }
    merged[id] = fresh.length > 0
      ? { round, candidates: fresh }
      : { round: Math.max(round, old.round), candidates: old.candidates.filter(isNew) }
    chosen.push(...merged[id].candidates.slice(0, 1).map(({ map }) => map))
  }
  return merged
}

function formatLevel({ guide, map, ...rest }: Level): string {
  const steps = guide ? `\n      "guide": [${guide.map(formatStep).join(', ')}],` : ''
  return `{ ${formatFields(rest)},${steps} ${formatMap(map)} }`
}

/** The file has the row and column of the car in the step itself. */
function formatStep({ car, ...rest }: GuideStep): string {
  return formatFlat({ ...rest, ...car })
}

function formatMap(map: readonly string[]): string {
  return `"map": [\n${map.map((row) => `      ${JSON.stringify(row)}`).join(',\n')} ]`
}

function formatFlat(fields: object): string {
  return `{ ${formatFields(fields)} }`
}

function formatFields(fields: object): string {
  return Object.entries(fields).map(([key, value]) => `"${key}": ${JSON.stringify(value)}`).join(', ')
}
