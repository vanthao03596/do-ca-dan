import type { GameEvent } from './GameSession.ts'

const STORAGE_KEY = 'do-ca-dan:log'

type LogStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Keeps events in memory and, as far as `storage` allows, across page loads. */
export function createEventLog(
  storage: LogStorage | null, session: string, now: () => number,
): { append(event: GameEvent): void; toJson(): string } {
  const records = readRecords(storage)
  const toJson = () => JSON.stringify(records)

  return {
    append(event) {
      records.push({ at: now(), session, ...event })
      try {
        storage?.setItem(STORAGE_KEY, toJson())
      } catch {
        // Storage is full or blocked. The next append writes the whole list again.
      }
    },
    toJson,
  }
}

function readRecords(storage: LogStorage | null): unknown[] {
  try {
    const stored: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}
