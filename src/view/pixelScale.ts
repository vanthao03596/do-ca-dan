export const MIN_WIDTH = 360
export const MIN_HEIGHT = 500

/** The smallest touch area, and the smallest cell of the layout in art pixels (G-02). */
const MIN_TOUCH = 44
const MIN_CELL = 48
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
  const isUsable = whole >= 1 && MIN_CELL * whole / dpr >= MIN_TOUCH
  const zoom = isUsable ? whole / dpr : Math.min(cssWidth / MIN_WIDTH, cssHeight / MIN_HEIGHT)
  return { width: Math.ceil(cssWidth / zoom - EPSILON), height: Math.ceil(cssHeight / zoom - EPSILON), zoom }
}
