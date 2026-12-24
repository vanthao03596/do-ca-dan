const STORAGE_KEY = 'do-ca-dan:visit'

type VisitStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * Where a player goes on after a reload. `session` is the id written in the event log.
 * `attempt` is the attempt started last, 0 when the level was not started yet.
 */
export interface Visit { session: string; levelIndex: number; attempt: number }

/**
 * How to go on after a page load, given the text stored before it: same session and level, next attempt.
 * Null means a fresh start: another URL, for example that of the next tester, or nothing usable stored.
 */
export function resumeVisit(stored: string | null, search: string, levelCount: number): Visit | null {
  let data: unknown
  try {
    data = JSON.parse(stored ?? 'null')
  } catch {
    return null
  }
  if (typeof data !== 'object' || data === null) return null

  const { search: storedSearch, session, levelIndex, attempt } = data as Record<string, unknown>
  if (storedSearch !== search || typeof session !== 'string' || session === '') return null
  if (!isWholeFrom(0, levelIndex) || levelIndex >= levelCount || !isWholeFrom(0, attempt)) return null
  return { session, levelIndex, attempt: attempt + 1 }
}

export function loadVisit(storage: VisitStorage | null, search: string, levelCount: number): Visit | null {
  try {
    return resumeVisit(storage?.getItem(STORAGE_KEY) ?? null, search, levelCount)
  } catch {
    return null
  }
}

export function saveVisit(storage: VisitStorage | null, search: string, visit: Visit): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ search, ...visit }))
  } catch {
    // Storage is full or blocked: a reload then starts fresh.
  }
}

function isWholeFrom(min: number, value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min
}
