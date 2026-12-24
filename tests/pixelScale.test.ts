import { expect, test } from 'vitest'
import {
  MIN_HEIGHT, MIN_TOUCH_PIXELS, MIN_TOUCH_POINTS, MIN_WIDTH, pixelScale,
} from '../src/view/pixelScale.ts'

test.each([
  [360, 560, 2, 360, 560, 1], [360, 560, 3, 360, 560, 1], [375, 553, 2, 375, 553, 1],
  [412, 785, 2.625, 361, 687, 3 / 2.625], [393, 700, 2.75, 361, 642, 3 / 2.75], [1920, 950, 1, 1920, 950, 1],
])('%i×%i at %f: one art pixel is a whole number of screen pixels', (w, h, dpr, width, height, zoom) => {
  const scale = pixelScale(w, h, dpr)
  expect(scale).toEqual({ width, height, zoom: expect.closeTo(zoom) })
  expect(scale.zoom * dpr).toBeCloseTo(Math.round(scale.zoom * dpr))
})

test('gives up even pixels when they would make a cell too small to touch', () => {
  expect(pixelScale(360, 640, 1.5)).toEqual({ width: 360, height: 640, zoom: expect.closeTo(1) })
})

test('shrinks to fit a screen lower than the smallest layout', () => {
  expect(pixelScale(640, 360, 2).height).toBe(524)
})

// 1080 screen pixels are 411.43 points, which browsers may report as 411.
test.each([411, 1080 / 2.625])('a 1080-pixel phone that reports %f points keeps even pixels', (w) => {
  expect(pixelScale(w, 785, 2.625)).toEqual({ width: 360, height: 687, zoom: expect.closeTo(3 / 2.625) })
})

test('the smallest touch area is at least 44 points at every zoom (G-02)', () => {
  const points: number[] = []
  for (let dpr = 1; dpr <= 4; dpr += 0.05) {
    for (let w = MIN_WIDTH; w <= 1000; w += 5) {
      for (let h = MIN_HEIGHT; h <= 1000; h += 20) points.push(MIN_TOUCH_PIXELS * pixelScale(w, h, dpr).zoom)
    }
  }
  const smallest = points.reduce((a, b) => Math.min(a, b))
  expect(smallest).toBeGreaterThanOrEqual(MIN_TOUCH_POINTS)
  // The bound is reached, so a smaller area would be too small on some phone.
  expect(smallest).toBeLessThan(MIN_TOUCH_POINTS + 0.5)
})

test('always covers the window and holds the smallest layout', () => {
  for (const dpr of [1, 1.25, 1.5, 2, 2.625, 2.75, 3, 3.5]) {
    for (let w = 320; w <= 1000; w += 7) {
      for (let h = 320; h <= 1000; h += 13) {
        const { width, height, zoom } = pixelScale(w, h, dpr)
        expect(width).toBeGreaterThanOrEqual(MIN_WIDTH)
        expect(height).toBeGreaterThanOrEqual(MIN_HEIGHT)
        expect(width * zoom).toBeGreaterThan(w - 0.01)
        expect(height * zoom).toBeGreaterThan(h - 0.01)
      }
    }
  }
})
