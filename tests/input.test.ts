import { expect, test } from 'vitest'
import { parseStartParams, releaseAction } from '../src/view/input.ts'

test.each([
  ['', 0, false], ['?level=3', 2, false], ['?level=5&log=1', 4, true],
  ['?level=0', 0, false], ['?level=99', 0, false], ['?level=abc', 0, false],
])('start params %s', (search, levelIndex, showLog) => {
  expect(parseStartParams(search, 5)).toEqual({ levelIndex, showLog })
})

test.each([
  ['quick tap', 120, 3, 'tap'],
  ['just under the hold time', 299, 3, 'tap'],
  ['held to preview', 300, 3, 'none'],
  ['slid onto another car', 120, 4, 'none'],
  ['slid off the lot', 120, null, 'none'],
])('%s', (_n, heldMs, releasedOn, action) => {
  expect(releaseAction({ carId: 3, heldMs }, releasedOn)).toBe(action)
})
