export interface StartParams { levelIndex: number | null; showLog: boolean; player: string | null }

/** Reads `?level=N` (from 1), `?log=1` and `?player=CODE`. `levelIndex` is null without a level that exists. */
export function parseStartParams(search: string, levelCount: number): StartParams {
  const params = new URLSearchParams(search)
  const level = Number(params.get('level'))
  const exists = Number.isInteger(level) && level >= 1 && level <= levelCount
  return {
    levelIndex: exists ? level - 1 : null,
    showLog: params.get('log') === '1',
    player: params.get('player')?.trim() || null,
  }
}

/** How long a new panel ignores touches: a player who taps fast has not read it yet. */
export const PANEL_GUARD_MS = 500
/**
 * Against double taps: how long the yard, and the buttons that restart it or open a panel, ignore touches
 * after a level starts, and how long everything does after a panel closes.
 */
export const LEVEL_GUARD_MS = 400

/** Whether a finger that went down at `downTime` was meant for what appeared at `shownAt`. */
export function isIntended(downTime: number, shownAt: number, guardMs: number): boolean {
  return downTime - shownAt >= guardMs
}

/** A press this long shows the preview and is no longer a tap. */
export const HOLD_MS = 400

/** A finger that moved no more than this, in cells, has not slid off. */
const SLIDE_LIMIT = 0.2

/**
 * The car a release counts for. A still finger stays on the car it pressed, even if that car has driven away;
 * a finger that slid is on whatever car is under it now.
 */
export function carAtRelease(pressedId: number, movedCells: number, underFinger: number | null): number | null {
  return movedCells <= SLIDE_LIMIT ? pressedId : underFinger
}

/** `releasedOn` comes from `carAtRelease`. */
export function releaseAction(press: { carId: number; heldMs: number }, releasedOn: number | null): 'tap' | 'none' {
  return press.heldMs < HOLD_MS && releasedOn === press.carId ? 'tap' : 'none'
}
