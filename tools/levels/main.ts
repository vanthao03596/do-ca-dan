import { once } from 'node:events'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { parseLevels } from '../../src/rules/level.ts'
import type { Level, RulesConfig } from '../../src/rules/types.ts'
import { KEPT, LEVEL_COUNT, slotFor } from './curve.ts'
import { assembleLevels, formatLevels, formatPool, mergeFound, swapCandidate } from './files.ts'
import type { Pool, PoolEntry } from './files.ts'
import { scoreLevel } from './score.ts'
import { CANDIDATES } from './search.ts'
import type { Candidate } from './search.ts'
import type { Job } from './worker.ts'

const LEVELS_FILE = fileURLToPath(new URL('../../src/levels/levels.json', import.meta.url))
const POOL_FILE = fileURLToPath(new URL('./pool.json', import.meta.url))
const USAGE = 'Cách dùng: npm run levels -- make all | make <số màn> … | swap <số màn> | list'

const MADE = Array.from({ length: LEVEL_COUNT }, (_, index) => index + 1).filter((id) => !KEPT.includes(id))

type LevelData = ReturnType<typeof parseLevels>

try {
  await run(process.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1) // also stops the workers
}

async function run([command, ...args]: string[]): Promise<void> {
  if (command === 'make' && args.length > 0) await make(args)
  else if (command === 'swap' && args.length === 1) swap(readId(args[0]))
  else if (command === 'list' && args.length === 0) list()
  else throw new Error(USAGE)
}

/** The id of a level that the tool may change. */
function readId(text: string): number {
  const id = Number(text)
  if (KEPT.includes(id)) throw new Error(`Màn ${text} làm bằng tay, công cụ không đổi màn này`)
  if (!MADE.includes(id)) throw new Error(`Không có màn ${text}`)
  return id
}

/** The levels named get their next round. `all` makes every level from round 0. */
async function make(args: string[]): Promise<void> {
  const isAll = args.length === 1 && args[0] === 'all'
  const ids = isAll ? MADE : args.map(readId)
  const data = readLevels()
  const pool = readPool()
  const rounds = new Map(ids.map((id) => [id, !isAll && pool[id] ? pool[id].round + 1 : 0]))

  const found = await findAll(rounds, data.config)
  const merged = mergeFound(pool, found, data.levels.filter(({ id }) => KEPT.includes(id)))
  report(merged, found)
  save(data, merged)
}

/** Every worker takes the next slot as soon as it is done with one. */
async function findAll(rounds: ReadonlyMap<number, number>, config: RulesConfig): Promise<Map<number, PoolEntry>> {
  const found = new Map<number, PoolEntry>()
  // Taken from the end: the large yards take longest and go first, so that the cores finish at about the same time.
  const waiting = [...rounds].sort(([a], [b]) => a - b)

  async function work(): Promise<void> {
    const worker = new Worker(new URL('./worker.ts', import.meta.url))
    for (let next = waiting.pop(); next; next = waiting.pop()) {
      const [id, round] = next
      const start = performance.now()
      worker.postMessage({ id, round, config } satisfies Job)
      const [candidates] = await once(worker, 'message') as [Candidate[]]
      found.set(id, { round, candidates })
      console.log(`Màn ${id}: ${candidates.length} màn, ${Math.round((performance.now() - start) / 1000)} giây`)
    }
    await worker.terminate()
  }

  const threads = Math.min(waiting.length, Math.max(1, availableParallelism() - 2))
  await Promise.all(Array.from({ length: threads }, work))
  return found
}

/** Names the slots that got fewer candidates than they should. */
function report(merged: Pool, found: ReadonlyMap<number, PoolEntry>): void {
  for (const id of [...found.keys()].sort((a, b) => a - b)) {
    const { candidates } = merged[id]
    const isFresh = candidates.some((candidate) => found.get(id)!.candidates.includes(candidate))
    if (!isFresh) {
      console.error(`Màn ${id}: không tìm ra màn mới, giữ ${candidates.length} màn cũ`)
      process.exitCode = 1
    } else if (candidates.length < CANDIDATES) {
      console.log(`Màn ${id}: chỉ có ${candidates.length} trên ${CANDIDATES} màn`)
    }
  }
}

function swap(id: number): void {
  const pool = swapCandidate(readPool(), id)
  save(readLevels(), pool)
  const { par, winRate, longestRow } = pool[id].candidates[0]
  console.log(
    `Màn ${id}: đã đổi. Mức chuẩn ${par}, thắng ${formatShare(winRate)}, hàng đổ dài nhất ${longestRow}`,
  )
}

/** Always keeps the pool. Writes the levels only when every slot has one. */
function save(data: LevelData, pool: Pool): void {
  replaceFile(POOL_FILE, formatPool(pool))
  const missing = MADE.filter((id) => !pool[id]?.candidates.length)
  if (missing.length > 0) throw new Error(`Chưa ghi levels.json, còn thiếu màn ${missing.join(', ')}`)
  replaceFile(LEVELS_FILE, formatLevels({ config: data.config, levels: assembleLevels(data.levels, pool) }))
}

function list(): void {
  const { config, levels } = readLevels()
  printRow(['Màn', 'Số xe', 'Mức chuẩn', 'Thắng đặt trước', 'Thắng thật', 'Hàng đổ dài nhất'])
  for (const level of levels) printRow(describe(level, config))
}

function describe(level: Level, config: RulesConfig): string[] {
  const score = scoreLevel(level, config)
  const target = KEPT.includes(level.id) ? '-' : formatShare(slotFor(level.id).winRate)
  return [
    String(level.id), String(level.queue.length), String(level.par),
    target, score ? formatShare(score.winRate) : '-', score ? String(score.longestRow) : '-',
  ]
}

function printRow(cells: string[]): void {
  const widths = [3, 5, 9, 15, 10, 16]
  console.log(cells.map((cell, index) => cell.padStart(widths[index])).join('  '))
}

function formatShare(share: number): string {
  return `${(share * 100).toFixed(1)}%`
}

function readLevels(): LevelData {
  return parseLevels(JSON.parse(readFileSync(LEVELS_FILE, 'utf8')))
}

function readPool(): Pool {
  return existsSync(POOL_FILE) ? JSON.parse(readFileSync(POOL_FILE, 'utf8')) : {}
}

/** Writes beside the file first, so that an interrupted run never leaves half a file. */
function replaceFile(path: string, text: string): void {
  const temporary = `${path}.tmp`
  writeFileSync(temporary, text)
  renameSync(temporary, path)
}
