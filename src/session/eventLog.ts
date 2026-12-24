import type { GameEvent } from './GameSession.ts'

const STORAGE_KEY = 'do-ca-dan:log'
/** Only the latest are stored: a log that fills the storage would also keep progress from being saved. */
export const MAX_RECORDS = 4_000

type LogStorage = Pick<Storage, 'getItem' | 'setItem'>

/** Stamped on every record. `player` is null when the page was opened without a tester code. */
export interface LogSource { session: string; player: string | null }

/** Storage holds the log, because other tabs write to it too. Memory keeps only what could not be written yet. */
export function createEventLog(
  storage: LogStorage | null, source: LogSource, now: () => number,
): { append(event: GameEvent): void; toJson(): string } {
  const unsaved: unknown[] = []

  return {
    append(event) {
      unsaved.push({ at: now(), ...source, ...event })
      if (!storage) return
      try {
        // If reading fails, nothing is written: that would replace records that are only out of reach.
        const records = [...readRecords(storage), ...unsaved].slice(-MAX_RECORDS)
        storage.setItem(STORAGE_KEY, JSON.stringify(records))
        unsaved.length = 0
      } catch {
        // Storage is full or blocked. The next append tries again.
      }
    },
    toJson() {
      let saved: unknown[] = []
      try {
        if (storage) saved = readRecords(storage)
      } catch {
        // Blocked: memory is all there is.
      }
      return JSON.stringify([...saved, ...unsaved])
    },
  }
}

/** Throws when storage is blocked. Broken content counts as an empty log. */
function readRecords(storage: LogStorage): unknown[] {
  const text = storage.getItem(STORAGE_KEY)
  try {
    const stored: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}
