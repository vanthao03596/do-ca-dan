import type Phaser from 'phaser'
import palette from '../../art/palette.json'
import type { Rect } from './layout.ts'

/** The colours of the sprites, for what `Graphics` and bitmap text draw. */
export const COLORS = {
  line: toNumber(palette.line[0]),
  cream: toNumber(palette.cream[0]),
  yardDark: toNumber(palette.yard[0]),
  yard: toNumber(palette.yard[1]),
  road: toNumber(palette.road[0]),
  kerb: toNumber(palette.yard[2]),
  kerbShade: toNumber(palette.metal[0]),
  bar: toNumber(palette.bar[0]),
  alert: toNumber(palette.alert[0]),
}

export interface BoxColors { fill: number; light: number; line: number }

export const BOXES = {
  panel: { fill: COLORS.bar, light: COLORS.road, line: COLORS.line },
  button: { fill: toNumber(palette.B[1]), light: toNumber(palette.B[2]), line: COLORS.line },
  /** For a button that must not draw the eye first. */
  quietButton: { fill: COLORS.yard, light: COLORS.cream, line: COLORS.line },
  /** Dark, so that the cream icons stand out. */
  iconButton: { fill: COLORS.road, light: toNumber(palette.metal[1]), line: COLORS.line },
} satisfies Record<string, BoxColors>

/** Bitmap text at the only size its font has, so that it stays on the pixel grid. */
export function addText(
  scene: Phaser.Scene, x: number, y: number, text: string,
  { color = COLORS.cream, bold = false, maxWidth = 0 }: { color?: number; bold?: boolean; maxWidth?: number } = {},
): Phaser.GameObjects.BitmapText {
  return scene.add.bitmapText(x, y, bold ? 'ui-bold' : 'ui', text).setMaxWidth(maxWidth).setTint(color)
}

/** A box with stepped corners, light along the top and a thick lower edge. */
export function drawBox(
  g: Phaser.GameObjects.Graphics, { x, y, width, height }: Rect,
  { fill, light, line }: BoxColors,
): void {
  g.fillStyle(line)
  g.fillRect(x + 2, y, width - 4, height)
  g.fillRect(x + 1, y + 1, width - 2, height - 2)
  g.fillRect(x, y + 2, width, height - 4)
  g.fillStyle(fill)
  g.fillRect(x + 2, y + 1, width - 4, height - 4)
  g.fillRect(x + 1, y + 2, width - 2, height - 6)
  g.fillStyle(light)
  g.fillRect(x + 2, y + 1, width - 4, 1)
  g.fillRect(x + 1, y + 2, width - 2, 1)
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

function toNumber(hex: string): number {
  return parseInt(hex.slice(1), 16)
}
