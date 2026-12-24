import Phaser from 'phaser'
import { COLORS } from './draw.ts'
import type { Layout } from './layout.ts'

/** The kerb takes the last rows of the customer area, below the feet; its shaded face lies on the road. */
const KERB_HEIGHT = 4
const KERB_FACE = 2
const BAR_EDGE = 2

/** The ground behind every other view, as wide as the canvas. Create it first. */
export class Backdrop {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  render({ slots, bar }: Layout, width: number, height: number): void {
    this.root.removeAll(true)

    const kerbY = slots.y - KERB_HEIGHT
    const pavement = this.scene.add.tileSprite(0, 0, width, kerbY, 'pavement').setOrigin(0)
    // Whole bricks at the kerb; the top of the screen cuts the others.
    pavement.tilePositionY = -kerbY % pavement.frame.height

    const yardY = slots.y + slots.height
    const ground = this.scene.add.graphics()
    const strip = (color: number, top: number, bottom: number) => {
      ground.fillStyle(color).fillRect(0, top, width, bottom - top)
    }
    strip(COLORS.kerb, kerbY, slots.y)
    strip(COLORS.kerbShade, slots.y, slots.y + KERB_FACE)
    strip(COLORS.road, slots.y + KERB_FACE, yardY)
    strip(COLORS.yardDark, yardY, bar.y)
    strip(COLORS.line, bar.y, bar.y + BAR_EDGE)
    strip(COLORS.bar, bar.y + BAR_EDGE, height)
    this.root.add([pavement, ground])
  }
}
