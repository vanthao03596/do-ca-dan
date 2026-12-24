import { expect, test } from 'vitest'
import {
  carAtRelease, HOLD_MS, isIntended, LEVEL_GUARD_MS, PANEL_GUARD_MS, parseStartParams, releaseAction,
} from '../src/view/input.ts'

test.each([
  ['', null, false], ['?level=3', 2, false], ['?level=5&log=1', 4, true],
  ['?level=0', null, false], ['?level=99', null, false], ['?level=abc', null, false],
])('start params %s', (search, levelIndex, showLog) => {
  expect(parseStartParams(search, 5)).toEqual({ levelIndex, showLog, player: null })
})

test.each([
  ['?player=3', '3'], ['?level=2&player=%20An%207%20', 'An 7'], ['?player=', null], ['?player=%20', null], ['?log=1', null],
])('player code in %s', (search, player) => {
  expect(parseStartParams(search, 5).player).toBe(player)
})

test('the guard times are 500 ms for a panel, 400 ms for a level, and 400 ms make a hold', () => {
  expect([PANEL_GUARD_MS, LEVEL_GUARD_MS, HOLD_MS]).toEqual([500, 400, 400])
})

test.each([
  ['before it appeared', 999, false],
  ['as it appeared', 1000, false],
  ['just inside the guard time', 1499, false],
  ['right at the end of the guard time', 1500, true],
  ['long after', 9000, true],
])('a finger that went down %s', (_n, downTime, intended) => {
  expect(isIntended(downTime, 1000, 500)).toBe(intended)
})

test.each([
  ['quick tap', 120, 3, 'tap'],
  ['just under the hold time', HOLD_MS - 1, 3, 'tap'],
  ['held to preview', HOLD_MS, 3, 'none'],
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
