import { expect, test } from 'vitest'
import {
  convoyTimeline, FALL_MS, LIE_MS, PASS_MS, RAM_MS, SLIDE_MS, STAND_MS, toppleTimeline,
} from '../src/view/timeline.ts'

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

test.each([360, 960])('on a canvas %i wide a convoy passes within 0.7 s and honks on screen (L-10)', (width) => {
  const reach = 32
  const distance = width + 2 * reach
  const gap = 52
  const { followAt, honkAt, total } = convoyTimeline(distance, gap)
  const speed = distance / PASS_MS
  expect((followAt[1] - followAt[0]) * speed).toBeCloseTo(gap)
  expect(total).toBeLessThan(700)
  expect(honkAt[0]).toBe(0)
  for (const [index, start] of followAt.entries()) {
    const x = (honkAt[index + 1] - start) * speed - reach
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(width)
  }
})
