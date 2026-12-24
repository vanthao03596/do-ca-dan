import { BIKE_REACH, CONVOY_GAP } from './layout.ts'

/** From the start of the ramming bike to the contact. */
export const RAM_MS = 100
export const FALL_MS = 120
export const LIE_MS = 160
export const STAND_MS = 120
/** Shorter than a fall, so that each bike knocks over the next one while it is still falling. */
const NEXT_MS = 70
/** A knocked bike slides on after it fell, at an even speed, so that it does not end up on top of the next one. */
export const SLIDE_MS = FALL_MS + NEXT_MS

/**
 * When each bike of a row starts to fall and to stand up, and when the last one stands.
 * In milliseconds from the contact with the first bike.
 */
export function toppleTimeline(count: number): { fallAt: number[]; standAt: number[]; total: number } {
  const fallAt = Array.from({ length: count }, (_, index) => index * NEXT_MS)
  const standAt = fallAt.map((at) => at + FALL_MS + LIE_MS)
  return { fallAt, standAt, total: standAt[count - 1] + STAND_MS }
}

/** The customer jumps from the queue to the seat. */
export const HOP_MS = 140
/** A bike with its customer leaves the screen. */
export const RIDE_OFF_MS = 220
/** A bike of a convoy crosses the whole screen. */
const PASS_MS = 340
/** Between the starts of two honks, which last 200 ms each. */
const HONK_MS = 150

/** For each bike of a convoy, the first one first. Times in milliseconds from the moment its customer sits. */
export interface ConvoyTimeline {
  /** Each drives evenly from here to there, all at the same speed. */
  from: number[]
  to: number[]
  startAt: number[]
  honkAt: number[]
  /** When all three arrive, out of sight. */
  total: number
}

/**
 * The first bike waits at `leaderX` until the two that come in from the left are right behind it.
 * Even the leftmost of the three slots is far enough in for the wait to be more than 0.
 */
export function convoyTimeline(width: number, leaderX: number): ConvoyTimeline {
  const speed = (width + 2 * BIKE_REACH) / PASS_MS
  const total = PASS_MS + CONVOY_GAP / speed
  const from = [leaderX, -BIKE_REACH, -BIKE_REACH - CONVOY_GAP]
  const end = width + BIKE_REACH
  return {
    from,
    to: [end + 2 * CONVOY_GAP, end + CONVOY_GAP, end],
    startAt: [(leaderX - from[1] - CONVOY_GAP) / speed, 0, 0],
    honkAt: [0, HONK_MS, 2 * HONK_MS],
    total,
  }
}
