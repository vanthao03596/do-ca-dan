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

  render({ top, queue, slots, hint, bar }: Layout, width: number, height: number): void {
    this.root.removeAll(true)

    const kerbY = slots.y - KERB_HEIGHT
    const pavement = this.scene.add.tileSprite(0, queue.y, width, kerbY - queue.y, 'pavement').setOrigin(0)
    // Whole bricks at the kerb; the top bar cuts the others.
    pavement.tilePositionY = -pavement.height % pavement.frame.height

    // The strip for the guide belongs to the road.
    const above = hint ?? slots
    const yardY = above.y + above.height
    const ground = this.scene.add.graphics()
    const strip = (color: number, from: number, to: number) => {
      ground.fillStyle(color).fillRect(0, from, width, to - from)
    }
    strip(COLORS.bar, top.y, queue.y - BAR_EDGE)
    strip(COLORS.line, queue.y - BAR_EDGE, queue.y)
    strip(COLORS.kerb, kerbY, slots.y)
    strip(COLORS.kerbShade, slots.y, slots.y + KERB_FACE)
    strip(COLORS.road, slots.y + KERB_FACE, yardY)
    strip(COLORS.yardDark, yardY, bar.y)
    strip(COLORS.line, bar.y, bar.y + BAR_EDGE)
    strip(COLORS.bar, bar.y + BAR_EDGE, height)
    this.root.add([pavement, ground])
  }
}
