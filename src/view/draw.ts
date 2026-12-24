import type Phaser from 'phaser'
import palette from '../../art/palette.json'
import type { Cell } from '../rules/types.ts'
import { slabAt } from './ground.ts'
import { SLOT_SIZE, trailSquares } from './layout.ts'
import type { Grid, Rect } from './layout.ts'

const [BUTTON_WALL, BUTTON_LOW, BUTTON_HIGH] = palette.B.map(toNumber)
const [YARD_DARK, YARD, YARD_LIGHT, YARD_SHADE] = palette.yard.map(toNumber)
const [ROAD, ROAD_SHADE, ROAD_LIGHT] = palette.road.map(toNumber)
const [METAL_DARK, METAL, METAL_LIGHT] = palette.metal.map(toNumber)
const [BAR, BAR_SHADE] = palette.bar.map(toNumber)
const [WOOD, WOOD_LIGHT] = palette.seat.map(toNumber)
const WOOD_SHADE = toNumber(palette.tyre[0])

/** The colours of the sprites, for what `Graphics` and bitmap text draw. */
export const COLORS = {
  line: toNumber(palette.line[0]),
  cream: toNumber(palette.cream[0]),
  kerb: YARD_LIGHT,
  /** The side of the street kerb and the joints between its stones. */
  kerbFace: YARD_SHADE,
  wood: WOOD,
  alert: toNumber(palette.alert[0]),
  /** The shade that something throws on the dark face of a panel. */
  panelShade: BAR_SHADE,
  /** For what is there but not in use. */
  calm: METAL_DARK,
}

export type Ground = 'yard' | 'road' | 'pavement'

/** The shade that something throws on each ground. */
export const SHADES: Record<Ground, number> = {
  yard: YARD_SHADE,
  road: ROAD_SHADE,
  pavement: toNumber(palette.pavement[2]),
}

/** The light and the dark edge of a slab. */
export const JOINTS = {
  inside: { light: YARD_LIGHT, dark: YARD_DARK },
  outside: { light: YARD, dark: YARD_SHADE },
}

export type ButtonLook = 'main' | 'quiet' | 'icon'

const BUTTON_COLORS: Record<ButtonLook, { wall: number; low: number; high: number; glint: number }> = {
  main: { wall: BUTTON_WALL, low: BUTTON_LOW, high: BUTTON_HIGH, glint: toNumber(palette.lamp[1]) },
  /** For a button that must not draw the eye first. */
  quiet: { wall: METAL_DARK, low: YARD, high: YARD_LIGHT, glint: COLORS.cream },
  /** Dark, so that the cream icons stand out. */
  icon: { wall: BAR, low: ROAD, high: ROAD_LIGHT, glint: METAL },
}
const BUTTON_CORNER = 3
/** The wall below the face of a button that is not pressed. */
const WALL_HEIGHT = 4

/** The dashes around a waiting slot. */
const DASH = { length: 3, thickness: 2 }
/** Of a standing customer. */
export const CUSTOMER_SHADOW = { width: 20, height: 5 }

/** From the outside of a panel to its dark face. */
export const PANEL_EDGE = 6

/** Bitmap text at the only size its font has, so that it stays on the pixel grid. */
export function addText(
  scene: Phaser.Scene, x: number, y: number, text: string,
  { color = COLORS.cream, bold = false, maxWidth = 0 }: { color?: number; bold?: boolean; maxWidth?: number } = {},
): Phaser.GameObjects.BitmapText {
  return scene.add.bitmapText(x, y, bold ? 'ui-bold' : 'ui', text).setMaxWidth(maxWidth).setTint(color)
}

/** A panel on top of the game: a wooden frame with a nail in every corner around a dark face. */
export function drawPanel(g: Phaser.GameObjects.Graphics, rect: Rect): void {
  const { x, y, width, height } = rect
  fillStepped(g, rect, COLORS.line, 2)
  fillStepped(g, inset(rect, 1), WOOD, 1)
  g.fillStyle(WOOD_LIGHT)
  g.fillRect(x + 3, y + 1, width - 6, 1).fillRect(x + 2, y + 2, 1, 1).fillRect(x + 1, y + 3, 1, height - 7)
  g.fillStyle(WOOD_SHADE)
  g.fillRect(x + 2, y + height - 3, width - 4, 1).fillRect(x + 3, y + height - 2, width - 6, 1)

  fillStepped(g, inset(rect, PANEL_EDGE - 1), COLORS.line, 0)
  const face = inset(rect, PANEL_EDGE)
  fillStepped(g, face, BAR, 0)
  // The frame throws its shade on the face.
  g.fillStyle(BAR_SHADE).fillRect(face.x, face.y, face.width, 2).fillRect(face.x, face.y, 2, face.height)

  for (const left of [x + 3, x + width - 5]) {
    for (const top of [y + 3, y + height - 5]) {
      g.fillStyle(METAL_LIGHT).fillRect(left, top, 2, 2)
      g.fillStyle(METAL_DARK).fillRect(left + 1, top + 1, 1, 1)
    }
  }
}

/** `depth` is how far the face has sunk under a finger. The bottom edge stays where it is. */
export function drawButton(g: Phaser.GameObjects.Graphics, rect: Rect, look: ButtonLook, depth: number): void {
  const { wall, low, high, glint } = BUTTON_COLORS[look]
  const outline = { ...rect, y: rect.y + depth, height: rect.height - depth }
  const body = inset(outline, 1)
  const face = { ...body, height: body.height - WALL_HEIGHT + depth }
  fillStepped(g, outline, COLORS.line, BUTTON_CORNER)
  fillStepped(g, body, wall, BUTTON_CORNER)
  fillStepped(g, face, low, BUTTON_CORNER)

  const { x, y, width } = face
  const middle = Math.floor(face.height / 2)
  g.fillStyle(high)
  for (let row = 0; row < BUTTON_CORNER; row++) {
    g.fillRect(x + BUTTON_CORNER - row, y + row, width - 2 * (BUTTON_CORNER - row), 1)
  }
  g.fillRect(x, y + BUTTON_CORNER, width, middle - BUTTON_CORNER)
  g.fillStyle(glint).fillRect(x + BUTTON_CORNER, y, width - 2 * BUTTON_CORNER, 1)
  g.fillStyle(COLORS.cream).fillRect(x + 4, y + 3, 3, 2).fillRect(x + 4, y + 5, 1, 2)
}

/** An ellipse of whole rows around `x`, `y`. */
export function drawShadow(
  g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, ground: Ground, height = 8,
): void {
  g.fillStyle(SHADES[ground])
  const top = y - Math.floor(height / 2)
  for (let row = 0; row < height; row++) {
    const fromMiddle = (row + 0.5) / (height / 2) - 1
    const half = Math.round(width / 2 * Math.sqrt(1 - fromMiddle ** 2))
    g.fillRect(x - half, top + row, 2 * half, 1)
  }
}

/** The slab of one cell, cut to the cell and to `area` if there is one. */
export function addSlab(
  scene: Phaser.Scene, { board, cell }: Grid, { row, col }: Cell, isInside: boolean, area?: Rect,
): Phaser.GameObjects.Image {
  const x = board.x + col * cell
  const y = board.y + row * cell
  const left = area ? Math.max(area.x - x, 0) : 0
  const top = area ? Math.max(area.y - y, 0) : 0
  const right = area ? Math.min(area.x + area.width - x, cell) : cell
  const bottom = area ? Math.min(area.y + area.height - y, cell) : cell
  return scene.add.image(x, y, 'sprites', slabAt(row, col, isInside))
    .setOrigin(0).setCrop(left, top, right - left, bottom - top)
}

/** The edges of all slabs in `area`, on the grid of the yard. Each is lit from the top left. */
export function drawJoints(
  g: Phaser.GameObjects.Graphics, area: Rect, { board, cell }: Grid, { light, dark }: { light: number; dark: number },
): void {
  const right = area.x + area.width
  const bottom = area.y + area.height
  /** One line per cell, `offset` into it. */
  const lines = (color: number, offset: number) => {
    g.fillStyle(color)
    for (let x = firstAfter(area.x, board.x + offset, cell); x < right; x += cell) g.fillRect(x, area.y, 1, area.height)
    for (let y = firstAfter(area.y, board.y + offset, cell); y < bottom; y += cell) g.fillRect(area.x, y, area.width, 1)
  }
  lines(light, 0)
  lines(dark, cell - 1)
}

/** The way of a bike, straight across or straight up and down. */
export function drawTrail(
  g: Phaser.GameObjects.Graphics, from: { x: number; y: number }, to: { x: number; y: number },
): void {
  g.fillStyle(COLORS.cream)
  for (const { x, y, width, height } of trailSquares(from, to)) g.fillRect(x, y, width, height)
}

/** The dashed frame of a waiting slot around `x`, `y`. All four corners are closed. */
export function drawSlotFrame(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  const { length, thickness } = DASH
  const left = x - SLOT_SIZE / 2
  const top = y - SLOT_SIZE / 2
  const far = SLOT_SIZE - thickness
  g.fillStyle(COLORS.cream)
  for (let start = 0; start < SLOT_SIZE; start += 2 * length) {
    g.fillRect(left + start, top, length, thickness).fillRect(left + start, top + far, length, thickness)
    g.fillRect(left, top + start, thickness, length).fillRect(left + far, top + start, thickness, length)
  }
  g.fillRect(left + far, top + far, thickness, thickness)
}

/**
 * Hides and shows `target` again `times` times, changing every `ms`. -1 goes on until the target is destroyed.
 * It is a tween of the target, so `killTweensOf` stops it, possibly while the target is hidden.
 */
export function blink(
  scene: Phaser.Scene, target: Phaser.GameObjects.GameObject & { x: number; visible: boolean },
  times: number, ms: number, onDone?: () => void,
): void {
  scene.tweens.add({
    targets: target,
    // Stays where it is: only the repeats matter.
    x: target.x,
    duration: ms,
    repeat: times === -1 ? -1 : 2 * times,
    onRepeat: () => { target.visible = !target.visible },
    onComplete: () => onDone?.(),
  })
}

/** A rectangle whose corners are cut in `steps` steps of one pixel. */
function fillStepped(
  g: Phaser.GameObjects.Graphics, { x, y, width, height }: Rect, color: number, steps: number,
): void {
  g.fillStyle(color)
  for (let step = 0; step <= steps; step++) {
    const side = steps - step
    g.fillRect(x + side, y + step, width - 2 * side, height - 2 * step)
  }
}

function inset({ x, y, width, height }: Rect, by: number): Rect {
  return { x: x + by, y: y + by, width: width - 2 * by, height: height - 2 * by }
}

/** The first of the points `origin` + n × `step` that is not before `from`. */
function firstAfter(from: number, origin: number, step: number): number {
  return origin + Math.ceil((from - origin) / step) * step
}

function toNumber(hex: string): number {
  return parseInt(hex.slice(1), 16)
}
