import type { Color, Dir } from '../rules/types.ts'

export type BikePose = 'stand' | 'ghost' | 'tilt' | 'lie'
export type IconName = 'sound-on' | 'sound-off' | 'vibration-on' | 'vibration-off' | 'star-on' | 'star-off'

export const HAND_FRAME = 'hand'
/** The four corners of a 48 × 48 cell. */
export const MARK_FRAME = 'mark'
export const ALERT_MARK_FRAME = 'mark-red'

const COLORS: readonly Color[] = ['A', 'B', 'C', 'D']
const DIRS: readonly Dir[] = ['^', 'v', '<', '>']
const POSES: readonly BikePose[] = ['stand', 'ghost', 'tilt', 'lie']
const ICONS: readonly IconName[] = ['sound-on', 'sound-off', 'vibration-on', 'vibration-off', 'star-on', 'star-off']

const VIEW: Record<Dir, string> = { '^': 'back', 'v': 'front', '<': 'left', '>': 'right' }

/**
 * `push` is the direction the bike is knocked in, needed only for 'tilt' and 'lie'.
 * A pose that has no frame of its own gives the standing frame.
 */
export function bikeFrame(color: Color, dir: Dir, pose: BikePose = 'stand', push?: Dir): string {
  const stand = `bike-${color}-${VIEW[dir]}`
  if (pose === 'stand') return stand
  if (pose === 'ghost') return `${stand}-ghost`
  if (isSideways(dir)) return pose === 'lie' ? `${stand}-lie` : stand
  return push && isSideways(push) ? `${stand}-${pose}-${VIEW[push]}` : stand
}

export function iconFrame(name: IconName): string {
  return `icon-${name}`
}

/** Every frame the code can ask for. */
export function allFrames(): string[] {
  const bikes = COLORS.flatMap((color) => DIRS.flatMap((dir) => POSES.flatMap((pose) =>
    DIRS.map((push) => bikeFrame(color, dir, pose, push)))))
  return [...new Set(bikes), ...ICONS.map(iconFrame), HAND_FRAME, MARK_FRAME, ALERT_MARK_FRAME]
}

function isSideways(dir: Dir): boolean {
  return dir === '<' || dir === '>'
}
