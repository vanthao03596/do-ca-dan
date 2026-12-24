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
/** Another bike of a convoy crosses the whole screen. */
export const PASS_MS = 340
/** Between the starts of two honks, which last 200 ms each. */
const HONK_MS = 150

/**
 * When the two bikes behind the first one of a convoy set off, when each of the three honks, and when the last one
 * is gone. In milliseconds from the moment the first one rides off.
 * Both bikes drive `distance`, evenly and `gap` apart.
 */
export function convoyTimeline(distance: number, gap: number): { followAt: number[]; honkAt: number[]; total: number } {
  const followAt = [0, PASS_MS * gap / distance]
  return { followAt, honkAt: [0, HONK_MS, 2 * HONK_MS], total: followAt[1] + PASS_MS }
}
