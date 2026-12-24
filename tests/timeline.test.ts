import { expect, test } from 'vitest'
import { FALL_MS, LIE_MS, RAM_MS, SLIDE_MS, STAND_MS, toppleTimeline } from '../src/view/timeline.ts'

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
