/** Reads `?level=N` (from 1) and `?log=1`. A level that does not exist falls back to the first. */
export function parseStartParams(search: string, levelCount: number): { levelIndex: number; showLog: boolean } {
  const params = new URLSearchParams(search)
  const level = Number(params.get('level'))
  const exists = Number.isInteger(level) && level >= 1 && level <= levelCount
  return { levelIndex: exists ? level - 1 : 0, showLog: params.get('log') === '1' }
}

/** A press this long shows the preview and is no longer a tap. */
export const HOLD_MS = 300

/** `releasedOn` is the car under the finger when it lifts, or null. */
export function releaseAction(press: { carId: number; heldMs: number }, releasedOn: number | null): 'tap' | 'none' {
  return press.heldMs < HOLD_MS && releasedOn === press.carId ? 'tap' : 'none'
}
