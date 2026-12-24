const STORAGE_KEY = 'do-ca-dan:progress'

type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>

export type Stars = 1 | 2 | 3

/**
 * By level id, not by place: levels can be swapped later. `current` is the level to go on with in a new visit:
 * the one started last, or the one after it once that is won.
 */
export interface Progress { best: Readonly<Record<number, Stars>>; current: number | null }

export interface LevelTile { id: number; state: 'won' | 'open' | 'locked'; stars: 0 | Stars }

/** This many levels that are not won yet are open, so one hard level never stops a player. */
export const OPEN_AHEAD = 3

export function levelTiles(ids: readonly number[], { best }: Progress): LevelTile[] {
  let notWon = 0
  return ids.map((id) => {
    const stars = best[id]
    if (stars) return { id, state: 'won', stars }
    return { id, state: notWon++ < OPEN_AHEAD ? 'open' : 'locked', stars: 0 }
  })
}

export interface ProgressStore {
  /** Reads storage every time: another tab may have won or started something. */
  readonly progress: Progress
  setCurrent(levelId: number): void
  /** Keeps the better result. */
  win(levelId: number, stars: Stars): void
}

/** One for every tester code. Memory holds what storage cannot, for example while it is blocked. */
export function createProgressStore(storage: ProgressStorage | null, player: string | null): ProgressStore {
  const key = player === null ? STORAGE_KEY : `${STORAGE_KEY}:${player}`
  let progress: Progress = { best: {}, current: null }
  /** Until it is written, the level set here counts, not the stored one. */
  let isCurrentUnsaved = false

  /** Throws when storage is blocked. */
  const takeInStored = () => {
    if (!storage) return
    const stored = readProgress(storage, key)
    progress = {
      best: mergeBest(stored.best, progress.best),
      current: isCurrentUnsaved ? progress.current : stored.current,
    }
  }

  const save = () => {
    try {
      // If reading fails, nothing is written: that would replace results that are only out of reach.
      takeInStored()
      storage?.setItem(key, JSON.stringify(progress))
      isCurrentUnsaved = false
    } catch {
      // Storage is full or blocked. The next change tries again.
    }
  }

  return {
    get progress() {
      try {
        takeInStored()
      } catch {
        // Blocked: memory is all there is.
      }
      return progress
    },
    setCurrent(levelId) {
      progress = { ...progress, current: levelId }
      isCurrentUnsaved = true
      save()
    },
    win(levelId, stars) {
      progress = { ...progress, best: mergeBest(progress.best, { [levelId]: stars }) }
      save()
    },
  }
}

function mergeBest(a: Progress['best'], b: Progress['best']): Progress['best'] {
  const best: Record<number, Stars> = { ...a }
  for (const [key, stars] of Object.entries(b)) {
    const id = Number(key)
    if (stars > (best[id] ?? 0)) best[id] = stars
  }
  return best
}

/** Throws when storage is blocked. Broken content counts as no progress. */
function readProgress(storage: ProgressStorage, key: string): Progress {
  const text = storage.getItem(key)
  let data: unknown
  try {
    data = JSON.parse(text ?? 'null')
  } catch {
    data = null
  }
  const { best: storedBest, current } = (data ?? {}) as Record<string, unknown>
  const best: Record<number, Stars> = {}
  for (const [levelId, stars] of Object.entries(storedBest ?? {})) {
    const id = Number(levelId)
    if (isLevelId(id) && isStars(stars)) best[id] = stars
  }
  return { best, current: isLevelId(current) ? current : null }
}

function isLevelId(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 1
}

function isStars(value: unknown): value is Stars {
  return value === 1 || value === 2 || value === 3
}
