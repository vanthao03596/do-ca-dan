import { expect, test } from 'vitest'
import atlas from '../src/assets/sprites.json'
import { allFrames, bikeFrame } from '../src/view/frames.ts'

test('names bike frames by colour, view and fall', () => {
  expect(bikeFrame('A', '^')).toBe('bike-A-back')
  expect(bikeFrame('B', 'v', 'tilt', '<')).toBe('bike-B-front-tilt-left')
  expect(bikeFrame('C', '^', 'lie', '>')).toBe('bike-C-back-lie-right')
  expect(bikeFrame('D', '<', 'lie', 'v')).toBe('bike-D-left-lie')
  expect(bikeFrame('D', '>', 'tilt', '^')).toBe('bike-D-right')
  expect(bikeFrame('A', '>', 'ghost')).toBe('bike-A-right-ghost')
})

test('every frame the code can ask for is in the atlas', () => {
  expect(allFrames().filter((name) => !(name in atlas.frames))).toEqual([])
})
