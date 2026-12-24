import Phaser from 'phaser'
import type { Color } from '../rules/types.ts'

export const PALETTE: Record<Color, { fill: number; symbol: 'circle' | 'square' | 'cross' | 'star' }> = {
  A: { fill: 0x3b8eea, symbol: 'circle' },
  B: { fill: 0xf0932b, symbol: 'square' },
  C: { fill: 0x2fa866, symbol: 'cross' },
  D: { fill: 0xd9629f, symbol: 'star' },
}

export const YARD_COLOR = 0x2b2f36
export const OBSTACLE_COLOR = 0x6b7280
/** Marks what caused a loss or stopped a car. */
export const ALERT_COLOR = 0xff5a5a

/** Dark, so that the white arrow is the only white mark on a car. */
const SYMBOL_COLOR = 0x14181f

/** Draws the symbol of `color` centred on (x, y), `size` across. */
export function drawSymbol(
  g: Phaser.GameObjects.Graphics, color: Color, x: number, y: number, size: number,
): void {
  const r = size / 2
  g.fillStyle(SYMBOL_COLOR)
  switch (PALETTE[color].symbol) {
    case 'circle':
      g.fillCircle(x, y, r)
      break
    case 'square':
      g.fillRect(x - r * 0.88, y - r * 0.88, size * 0.88, size * 0.88)
      break
    case 'cross': {
      // One outline, not two bars: the overlap would show on a faded customer.
      const a = r * 0.36
      const outline = [
        [-a, -r], [a, -r], [a, -a], [r, -a], [r, a], [a, a],
        [a, r], [-a, r], [-a, a], [-r, a], [-r, -a], [-a, -a],
      ]
      g.fillPoints(outline.map(([dx, dy]) => new Phaser.Math.Vector2(x + dx, y + dy)), true)
      break
    }
    case 'star':
      g.fillPoints(Array.from({ length: 10 }, (_, i) => {
        const angle = (i * Math.PI) / 5 - Math.PI / 2
        const radius = i % 2 === 0 ? r * 1.15 : r * 0.5
        return new Phaser.Math.Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
      }), true)
      break
  }
}
