import type { Cell, Color, Dir } from '../rules/types.ts'

export type BikePose = 'stand' | 'ghost' | 'tilt' | 'lie'
export type IconName = 'sound-on' | 'sound-off' | 'vibration-on' | 'vibration-off' | 'star-on' | 'star-off'

export const HAND_FRAME = 'hand'
/** The four corners of a 48 × 48 cell. */
export const MARK_FRAME = 'mark'
export const ALERT_MARK_FRAME = 'mark-red'
/** The same for one customer, 28 × 44, so that it leaves the next one free. */
export const SMALL_ALERT_MARK_FRAME = 'mark-red-small'
/** A 24 × 20 piece of iron railing that repeats sideways. */
export const FENCE_FRAME = 'fence'
export const REACTION_FRAMES = ['guard-headache', 'guard-jump', 'guard-cry'] as const

const COLORS: readonly Color[] = ['A', 'B', 'C', 'D']
const DIRS: readonly Dir[] = ['^', 'v', '<', '>']
const POSES: readonly BikePose[] = ['stand', 'ghost', 'tilt', 'lie']
const ICONS: readonly IconName[] = ['sound-on', 'sound-off', 'vibration-on', 'vibration-off', 'star-on', 'star-off']
const OBSTACLES = ['cart', 'dog', 'stump'] as const

const VIEW: Record<Dir, string> = { '^': 'back', 'v': 'front', '<': 'left', '>': 'right' }
const PUSH: Record<Dir, string> = { '^': 'up', 'v': 'down', '<': 'left', '>': 'right' }

/**
 * `push` is the direction the bike is knocked in, needed only for 'tilt' and 'lie'.
 * A bike is only ever knocked over sideways: a push along its own axis gives the standing frame.
 */
export function bikeFrame(color: Color, dir: Dir, pose: BikePose = 'stand', push?: Dir): string {
  const stand = `bike-${color}-${VIEW[dir]}`
  if (pose === 'stand') return stand
  if (pose === 'ghost') return `${stand}-ghost`
  return push && isSideways(push) !== isSideways(dir) ? `${stand}-${pose}-${PUSH[push]}` : stand
}

export function iconFrame(name: IconName): string {
  return `icon-${name}`
}

export function customerFrame(color: Color, pose: 'stand' | 'sit'): string {
  return `customer-${color}-${pose}`
}

/** The same cell always gets the same obstacle, so a new level needs no code. */
export function obstacleFrame(cell: Cell): string {
  return `obstacle-${OBSTACLES[(cell.row * 7 + cell.col) % OBSTACLES.length]}`
}

/** Every frame the code can ask for. */
export function allFrames(): string[] {
  const bikes = COLORS.flatMap((color) => DIRS.flatMap((dir) => POSES.flatMap((pose) =>
    DIRS.map((push) => bikeFrame(color, dir, pose, push)))))
  const customers = COLORS.flatMap((color) => [customerFrame(color, 'stand'), customerFrame(color, 'sit')])
  const obstacles = OBSTACLES.map((_, col) => obstacleFrame({ row: 0, col }))
  return [
    ...new Set(bikes), ...customers, ...REACTION_FRAMES, ...obstacles, ...ICONS.map(iconFrame),
    HAND_FRAME, MARK_FRAME, ALERT_MARK_FRAME, SMALL_ALERT_MARK_FRAME, FENCE_FRAME,
  ]
}

function isSideways(dir: Dir): boolean {
  return dir === '<' || dir === '>'
}
