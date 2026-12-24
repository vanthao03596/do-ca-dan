import { expect, test } from 'vitest'
import atlas from '../src/assets/sprites.json'
import { allFrames, bikeFrame, obstacleFrame, SMALL_ALERT_MARK_FRAME } from '../src/view/frames.ts'

test('names bike frames by colour, view and fall', () => {
  expect(bikeFrame('A', '^')).toBe('bike-A-back')
  expect(bikeFrame('B', 'v', 'tilt', '<')).toBe('bike-B-front-tilt-left')
  expect(bikeFrame('C', '^', 'lie', '>')).toBe('bike-C-back-lie-right')
  expect(bikeFrame('D', '<', 'lie', 'v')).toBe('bike-D-left-lie-down')
  expect(bikeFrame('D', '>', 'tilt', '^')).toBe('bike-D-right-tilt-up')
  expect(bikeFrame('A', '>', 'lie', '<')).toBe('bike-A-right')
  expect(bikeFrame('A', '^', 'tilt', 'v')).toBe('bike-A-back')
  expect(bikeFrame('A', '>', 'ghost')).toBe('bike-A-right-ghost')
})

test('an obstacle keeps its look, and the shipped levels show all three', () => {
  const frames = [[1, 5], [1, 3], [2, 0]].map(([row, col]) => obstacleFrame({ row, col }))
  expect(frames).toEqual(['obstacle-cart', 'obstacle-dog', 'obstacle-stump'])
  expect(obstacleFrame({ row: 5, col: 4 })).toBe('obstacle-cart')
})

test('every frame the code can ask for is in the atlas', () => {
  expect(allFrames().filter((name) => !(name in atlas.frames))).toEqual([])
})

test('the small alert mark goes around one customer without touching the next', () => {
  expect(allFrames()).toContain(SMALL_ALERT_MARK_FRAME)
  expect(atlas.frames[SMALL_ALERT_MARK_FRAME].frame).toMatchObject({ w: 28, h: 44 })
})
