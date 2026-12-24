import { expect, test } from 'vitest'
import { BIKE_REACH, computeLayout, CONVOY_GAP, slotCenter } from '../src/view/layout.ts'
import { MIN_HEIGHT, MIN_WIDTH } from '../src/view/pixelScale.ts'
import {
  convoyTimeline, FALL_MS, LIE_MS, RAM_MS, SLIDE_MS, STAND_MS, toppleTimeline,
} from '../src/view/timeline.ts'
import { game } from './helpers.ts'

test.each([1, 3, 7])('a row of %i falls one by one and is up again within 1.2 s (Đ-08)', (count) => {
  const { fallAt, standAt, total } = toppleTimeline(count)
  expect(fallAt).toEqual(Array.from({ length: count }, (_, i) => i * 70))
  expect(standAt.every((at, i) => at > fallAt[i])).toBe(true)
  expect(RAM_MS + total).toBeLessThan(1200)
})

test('every bike lies for a while, and the last one to stand up ends it', () => {
  const { fallAt, standAt, total } = toppleTimeline(3)
  expect(standAt.map((at, i) => at - fallAt[i])).toEqual(Array(3).fill(FALL_MS + LIE_MS))
  expect(SLIDE_MS).toBeLessThan(FALL_MS + LIE_MS)
  expect(total).toBe(standAt[2] + STAND_MS)
})

/** The narrowest canvas and a wide one, each with the third bike of the convoy in every slot. */
const convoys = [MIN_WIDTH, 1920].flatMap((width) => [0, 1, 2].map((slot) => {
  const layout = computeLayout(width, MIN_HEIGHT, 7, 7)
  return { width, slot, leaderX: slotCenter(layout, slot, game.config.slots).x }
}))

test.each(convoys)('canvas $width, slot $slot: a convoy stays in one line (L-10)', ({ width, leaderX }) => {
  const { from, to, startAt, honkAt, total } = convoyTimeline(width, leaderX)
  /** As the tweens move the bikes: evenly, each once its wait is over. */
  const at = (ms: number) => from.map((x, i) => {
    return x + (to[i] - x) * Math.max(0, (ms - startAt[i]) / (total - startAt[i]))
  })
  expect(from[0]).toBe(leaderX)
  expect(startAt[0]).toBeGreaterThan(0)
  expect(startAt.slice(1)).toEqual([0, 0])
  for (const ms of [startAt[0], (startAt[0] + total) / 2, total]) {
    const [leader, second, third] = at(ms)
    expect(leader - second).toBeCloseTo(CONVOY_GAP)
    expect(second - third).toBeCloseTo(CONVOY_GAP)
  }
  // Out of sight at both ends, and no longer than allowed.
  expect(Math.max(from[1], from[2])).toBeLessThanOrEqual(-BIKE_REACH)
  expect(Math.min(...to)).toBeGreaterThanOrEqual(width + BIKE_REACH)
  expect(total).toBeLessThan(700)

  expect(honkAt[0]).toBe(0)
  for (const [index, ms] of honkAt.entries()) {
    expect(at(ms)[index]).toBeGreaterThan(0)
    expect(at(ms)[index]).toBeLessThan(width)
  }
})
