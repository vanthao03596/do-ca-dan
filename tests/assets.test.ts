import { expect, test } from 'vitest'
import atlas from '../src/assets/sprites.json'
import {
  allFrames, bikeFrame, DARK_SLAB_FRAMES, guideFrame, LOCK_FRAME, obstacleFrame, SLAB_FRAMES, SMALL_ALERT_MARK_FRAME,
  smallStarFrame, ticketFrame, TICKET_MARK_FRAME, toppleFrame, WORN_SLAB_FRAMES,
} from '../src/view/frames.ts'

/** The pictures that repeat, as data URLs. */
const grounds = import.meta.glob<string>(
  '../src/assets/{pavement,road,planks}.png', { query: '?inline', import: 'default', eager: true },
)

/** The frames by any name, for the functions that return a plain string. */
const frames: Record<string, { frame: { w: number; h: number } }> = atlas.frames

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

test('the three faces of the guide are interchangeable', () => {
  const faces = (['point', 'talk', 'cheer'] as const).map((face) => frames[guideFrame(face)].frame)
  expect(faces.map(({ w, h }) => [w, h])).toEqual([[40, 40], [40, 40], [40, 40]])
})

test('a spent topple has the size of a fresh one', () => {
  const [on, off] = [true, false].map((isLeft) => frames[toppleFrame(isLeft)].frame)
  expect([on.w, on.h]).toEqual([24, 20])
  expect([off.w, off.h]).toEqual([on.w, on.h])
})

test('the three tickets are interchangeable and small enough for the panel', () => {
  const sizes = (['won', 'open', 'locked'] as const).map((look) => frames[ticketFrame(look)].frame)
  expect(sizes.map(({ w, h }) => [w, h])).toEqual([[46, 45], [46, 45], [46, 45]])
  expect(frames[LOCK_FRAME].frame).toMatchObject({ w: 23, h: 29 })
})

test('the corners around the current ticket lie outside it and stay clear of the next one', () => {
  expect(allFrames()).toContain(TICKET_MARK_FRAME)
  const mark = frames[TICKET_MARK_FRAME].frame
  const ticket = frames[ticketFrame('won')].frame
  expect([mark.w, mark.h]).toEqual([54, 51])
  expect(Math.min(mark.w - ticket.w, mark.h - ticket.h)).toBeGreaterThanOrEqual(2)
  // How far apart the tickets are in `LevelPanel`.
  expect(mark.w).toBeLessThan(63)
  expect(mark.h).toBeLessThan(52)
})

test('a missing star has the size of an earned one', () => {
  expect([true, false].map((isEarned) => frames[smallStarFrame(isEarned)].frame))
    .toEqual([expect.objectContaining({ w: 11, h: 11 }), expect.objectContaining({ w: 11, h: 11 })])
})

test('a slab covers the largest cell', () => {
  for (const name of [...SLAB_FRAMES, ...DARK_SLAB_FRAMES, ...WORN_SLAB_FRAMES]) {
    expect(atlas.frames[name].frame).toMatchObject({ w: 56, h: 56 })
  }
})

test.each([
  ['pavement', 64], ['road', 64], ['planks', 96],
])('the picture of the %s is a square of %i pixels', (name, size) => {
  const bytes = Uint8Array.from(atob(grounds[`../src/assets/${name}.png`].split(',')[1]), (c) => c.charCodeAt(0))
  // A PNG file has its width and its height at bytes 16 and 20.
  const header = new DataView(bytes.buffer)
  expect([header.getUint32(16), header.getUint32(20)]).toEqual([size, size])
})
