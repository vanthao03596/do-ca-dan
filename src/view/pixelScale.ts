export const MIN_WIDTH = 360
export const MIN_HEIGHT = 524

/** The smallest touch area in CSS points (G-02). */
export const MIN_TOUCH_POINTS = 44
/** The same in art pixels: enough at every zoom that `pixelScale` picks for a window that holds the smallest layout. */
export const MIN_TOUCH_PIXELS = 48
/** Keeps a rounding error from adding a pixel. */
const EPSILON = 1e-6

/**
 * The canvas size in art pixels; `zoom` is how many CSS points one of them takes.
 * The canvas covers the window and may be up to one art pixel larger.
 */
export function pixelScale(
  cssWidth: number, cssHeight: number, dpr: number,
): { width: number; height: number; zoom: number } {
  // Screen pixels per art pixel. Up to one art pixel may be missing: the canvas size is rounded up anyway, and
  // browsers round the window to whole points, so a 1080-pixel phone at 2.625 can report 411 × 2.625 = 1079.
  const whole = Math.ceil(Math.min(cssWidth * dpr / (MIN_WIDTH - 1), cssHeight * dpr / (MIN_HEIGHT - 1))) - 1
  const isUsable = whole >= 1 && MIN_TOUCH_PIXELS * whole / dpr >= MIN_TOUCH_POINTS
  const zoom = isUsable ? whole / dpr : Math.min(cssWidth / MIN_WIDTH, cssHeight / MIN_HEIGHT)
  return { width: Math.ceil(cssWidth / zoom - EPSILON), height: Math.ceil(cssHeight / zoom - EPSILON), zoom }
}
