import type { Cell, Color, Dir } from '../rules/types.ts'

export type BikePose = 'stand' | 'ghost' | 'tilt' | 'lie'
export type IconName =
  'sound-on' | 'sound-off' | 'vibration-on' | 'vibration-off' | 'star-on' | 'star-off' | 'help' |
  'levels' | 'prev' | 'next'
export type GuideFace = 'point' | 'talk' | 'cheer'
/** A level in the picker: finished, ready to play, or not reached yet. */
export type TicketLook = 'won' | 'open' | 'locked'
export type ObstacleFrame = `obstacle-${(typeof OBSTACLES)[number]}`
export type PropName = 'kumquat' | 'tea' | 'cone' | 'herbs' | 'tyres'

export const HAND_FRAME = 'hand'
export const HAND_PRESS_FRAME = 'hand-press'
/** The ring around a finger that holds, filling up. */
export const HOLD_FRAMES = ['hold-1', 'hold-2', 'hold-3', 'hold-4'] as const
export const CUSTOMER_HEAD_FRAME = 'customer-head'
/** The padlock on a locked ticket. */
export const LOCK_FRAME = 'lock'
/** The four corners of a 48 × 48 cell. */
export const MARK_FRAME = 'mark'
export const ALERT_MARK_FRAME = 'mark-red'
/** The same for one customer, 28 × 44, so that it leaves the next one free. */
export const SMALL_ALERT_MARK_FRAME = 'mark-red-small'
export const SMALL_MARK_FRAME = 'mark-small'
/** The corners around the ticket of the level being played, 54 × 51: all of it lies outside the ticket. */
export const TICKET_MARK_FRAME = 'ticket-mark'
/** A 24 × 20 piece of iron railing that repeats sideways. */
export const FENCE_FRAME = 'fence'
export const REACTION_FRAMES = ['guard-headache', 'guard-jump', 'guard-cry'] as const
/** The same plain slab in four turns, and the same again for the ground outside the yard. */
export const SLAB_FRAMES = ['slab-0', 'slab-1', 'slab-2', 'slab-3'] as const
export const DARK_SLAB_FRAMES = ['slab-dark-0', 'slab-dark-1', 'slab-dark-2', 'slab-dark-3'] as const
export const WORN_SLAB_FRAMES = ['slab-crack', 'slab-oil', 'slab-grass'] as const

const COLORS: readonly Color[] = ['A', 'B', 'C', 'D']
const DIRS: readonly Dir[] = ['^', 'v', '<', '>']
const POSES: readonly BikePose[] = ['stand', 'ghost', 'tilt', 'lie']
const ICONS: readonly IconName[] = [
  'sound-on', 'sound-off', 'vibration-on', 'vibration-off', 'star-on', 'star-off', 'help',
  'levels', 'prev', 'next',
]
const GUIDE_FACES: readonly GuideFace[] = ['point', 'talk', 'cheer']
const TICKET_LOOKS: readonly TicketLook[] = ['won', 'open', 'locked']
const PROPS: readonly PropName[] = ['kumquat', 'tea', 'cone', 'herbs', 'tyres']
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

export function guideFrame(face: GuideFace): string {
  return `guide-${face}`
}

/** One of the topples of a level, in the top bar: still there, or spent. */
export function toppleFrame(isLeft: boolean): string {
  return isLeft ? 'topple-on' : 'topple-off'
}

export function ticketFrame(look: TicketLook): string {
  return `ticket-${look}`
}

/** One of the three stars on a ticket: earned, or missing. */
export function smallStarFrame(isEarned: boolean): string {
  return isEarned ? 'star-small-on' : 'star-small-off'
}

export function propFrame(name: PropName): string {
  return `prop-${name}`
}

export function customerFrame(color: Color, pose: 'stand' | 'sit'): string {
  return `customer-${color}-${pose}`
}

/** The same cell always gets the same obstacle, so a new level needs no code. */
export function obstacleFrame(cell: Cell): ObstacleFrame {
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
    ...GUIDE_FACES.map(guideFrame), toppleFrame(true), toppleFrame(false), CUSTOMER_HEAD_FRAME,
    ...TICKET_LOOKS.map(ticketFrame), LOCK_FRAME, smallStarFrame(true), smallStarFrame(false),
    ...SLAB_FRAMES, ...DARK_SLAB_FRAMES, ...WORN_SLAB_FRAMES, ...PROPS.map(propFrame),
    HAND_FRAME, HAND_PRESS_FRAME, ...HOLD_FRAMES,
    MARK_FRAME, SMALL_MARK_FRAME, ALERT_MARK_FRAME, SMALL_ALERT_MARK_FRAME, TICKET_MARK_FRAME,
    FENCE_FRAME,
  ]
}

function isSideways(dir: Dir): boolean {
  return dir === '<' || dir === '>'
}
