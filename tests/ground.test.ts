import { expect, test } from 'vitest'
import atlas from '../src/assets/sprites.json'
import { DARK_SLAB_FRAMES, propFrame, WORN_SLAB_FRAMES } from '../src/view/frames.ts'
import { propSpots, slabAt } from '../src/view/ground.ts'
import { computeLayout } from '../src/view/layout.ts'
import type { Rect } from '../src/view/layout.ts'

/** The frames by any name, for the functions that return a plain string. */
const frames: Record<string, { frame: { w: number; h: number } }> = atlas.frames

test('most slabs are plain, and a cell always gets the same one', () => {
  const cells = Array.from({ length: 49 }, (_, i) => slabAt(Math.floor(i / 7), i % 7, true))
  const worn = cells.filter((name) => (WORN_SLAB_FRAMES as readonly string[]).includes(name))
  expect(worn.length).toBeGreaterThanOrEqual(3)
  expect(worn.length).toBeLessThanOrEqual(12)
  expect(slabAt(2, 3, true)).toBe(slabAt(2, 3, true))
  expect(DARK_SLAB_FRAMES).toContain(slabAt(-3, -5, false))
})

test('no object stands around the yard where there is no room', () => {
  expect(propSpots(computeLayout(360, 560, 6, 6, true), 360)).toEqual([])
})

test.each([[390, 664, false], [430, 740, false], [995, 560, true], [1920, 950, false]] as const)(
  'objects at %i × %i stay clear of the yard and the bars', (width, height, hasHint) => {
    const layout = computeLayout(width, height, 6, 6, hasHint)
    const spots = propSpots(layout, width)
    expect(spots.length).toBeGreaterThanOrEqual(4)
    const top = (layout.hint ?? layout.slots).y + (layout.hint ?? layout.slots).height
    for (const { name, x, ground } of spots) {
      const { w, h } = frames[propFrame(name)].frame
      const box = { x: x - Math.floor(w / 2), y: ground - h, width: w, height: h }
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + w).toBeLessThanOrEqual(width)
      expect(box.y).toBeGreaterThanOrEqual(top)
      expect(ground).toBeLessThanOrEqual(layout.bar.y)
      expect(overlaps(box, layout.board)).toBe(false)
    }
  })

/** Whether two rectangles share at least one pixel. */
function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}
