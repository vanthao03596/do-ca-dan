import { expect, test } from 'vitest'
import { carAtRelease, parseStartParams, releaseAction } from '../src/view/input.ts'

test.each([
  ['', 0, false], ['?level=3', 2, false], ['?level=5&log=1', 4, true],
  ['?level=0', 0, false], ['?level=99', 0, false], ['?level=abc', 0, false],
])('start params %s', (search, levelIndex, showLog) => {
  expect(parseStartParams(search, 5)).toEqual({ levelIndex, showLog, player: null })
})

test.each([
  ['?player=3', '3'], ['?level=2&player=%20An%207%20', 'An 7'], ['?player=', null], ['?player=%20', null], ['?log=1', null],
])('player code in %s', (search, player) => {
  expect(parseStartParams(search, 5).player).toBe(player)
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

test.each([
  ['the car moved away but the finger stayed', 0, null, 'tap'],
  ['another car slid under a still finger', 0.1, 4, 'tap'],
  ['the finger moved exactly the limit', 0.2, null, 'tap'],
  ['the finger moved beyond the limit onto another car', 0.21, 4, 'none'],
  ['the finger moved beyond the limit onto empty ground', 0.21, null, 'none'],
  ['the finger moved beyond the limit but is still on the same car', 0.4, 3, 'tap'],
])('release: %s', (_n, movedCells, underFinger, action) => {
  const press = { carId: 3, heldMs: 120 }
  expect(releaseAction(press, carAtRelease(press.carId, movedCells, underFinger))).toBe(action)
})
