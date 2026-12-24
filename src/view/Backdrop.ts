import Phaser from 'phaser'
import { COLORS, drawJoints, drawShadow, JOINTS, SHADES } from './draw.ts'
import { propFrame } from './frames.ts'
import { propSpots, slabAt } from './ground.ts'
import type { Layout, Rect } from './layout.ts'

/** The kerb of the street takes the last rows of the customer area, below the feet; its face lies on the road. */
const KERB_HEIGHT = 4
const KERB_FACE = 3
const KERB_SHADE = 2
/** Its stones, and where the first of them ends. */
const KERB_STONE = { length: 48, first: 23 }
const BAR_EDGE = 2
/** The shade below the top bar, along the top of the yard and above the bottom bar. */
const TOP_SHADE = 3
const YARD_TOP_SHADE = 4
const YARD_BOTTOM_SHADE = 3
/** The low kerb around the grid, and its shade below. */
const YARD_KERB = 4
const YARD_KERB_SHADE = 3
const PROP_SHADOW = { extraWidth: 4, height: 6 }

/** The ground behind every other view, as wide as the canvas. Create it first. */
export class Backdrop {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  render(layout: Layout, width: number, height: number): void {
    this.root.removeAll(true)
    const { slots, hint, bar } = layout
    // The strip for the guide belongs to the road.
    const above = hint ?? slots
    const yardY = above.y + above.height
    // The street and the bars come later: they cover the slabs that reach past the yard.
    this.drawYard(layout, { x: 0, y: yardY, width, height: bar.y - yardY })
    this.drawStreet(layout, width, yardY)
    this.drawBars(layout, width, height)
  }

  /** The ground around the grid, up to `area`, with its kerb and the objects on it. The grid is `BoardView`'s. */
  private drawYard(layout: Layout, area: Rect): void {
    const { board, cell } = layout
    const bottom = area.y + area.height
    const rows = board.height / cell
    const cols = board.width / cell
    const firstCol = Math.floor((area.x - board.x) / cell)
    for (let row = Math.floor((area.y - board.y) / cell); board.y + row * cell < bottom; row++) {
      for (let col = firstCol; board.x + col * cell < area.x + area.width; col++) {
        if (row >= 0 && row < rows && col >= 0 && col < cols) continue
        const frame = slabAt(row, col, false)
        const slab = this.scene.add.image(board.x + col * cell, board.y + row * cell, 'sprites', frame)
        this.root.add(slab.setOrigin(0).setCrop(0, 0, cell, cell))
      }
    }

    const ground = this.scene.add.graphics()
    drawJoints(ground, area, layout, JOINTS.outside)
    ground.fillStyle(SHADES.yard)
    ground.fillRect(0, area.y, area.width, YARD_TOP_SHADE)
    ground.fillRect(0, bottom - YARD_BOTTOM_SHADE, area.width, YARD_BOTTOM_SHADE)
    drawYardKerb(ground, board, area.y, bottom)
    this.root.add(ground)

    for (const { name, x, ground: feet } of propSpots(layout, area.width)) {
      const prop = this.scene.add.image(0, feet, 'sprites', propFrame(name)).setOrigin(0, 1)
      // Whole pixels, also for an odd width.
      prop.x = x - Math.floor(prop.width / 2)
      drawShadow(ground, x, feet - 1, prop.width + PROP_SHADOW.extraWidth, 'yard', PROP_SHADOW.height)
      this.root.add(prop)
    }
  }

  private drawStreet({ queue, slots }: Layout, width: number, yardY: number): void {
    const kerbY = slots.y - KERB_HEIGHT
    const pavement = this.scene.add.tileSprite(0, queue.y, width, kerbY - queue.y, 'pavement').setOrigin(0)
    // Whole bricks at the kerb; the top bar cuts the others.
    pavement.tilePositionY = -pavement.height % pavement.frame.height
    const road = this.scene.add.tileSprite(0, slots.y, width, yardY - slots.y, 'road').setOrigin(0)

    const kerb = this.scene.add.graphics()
    kerb.fillStyle(SHADES.pavement).fillRect(0, queue.y, width, TOP_SHADE)
    kerb.fillStyle(COLORS.cream).fillRect(0, kerbY, width, 1)
    kerb.fillStyle(COLORS.kerb).fillRect(0, kerbY + 1, width, KERB_HEIGHT - 1)
    kerb.fillStyle(SHADES.road).fillRect(0, slots.y + KERB_FACE, width, KERB_SHADE)
    kerb.fillStyle(COLORS.kerbFace).fillRect(0, slots.y, width, KERB_FACE)
    for (let x = KERB_STONE.first; x < width; x += KERB_STONE.length) {
      kerb.fillRect(x, kerbY + 1, 1, KERB_HEIGHT - 1)
    }
    this.root.add([pavement, road, kerb])
  }

  private drawBars({ queue, bar }: Layout, width: number, height: number): void {
    const edges = this.scene.add.graphics()
    edges.fillStyle(COLORS.line)
    edges.fillRect(0, queue.y - BAR_EDGE, width, BAR_EDGE).fillRect(0, bar.y, width, BAR_EDGE)
    edges.fillStyle(COLORS.wood).fillRect(0, bar.y + BAR_EDGE, width, 1)
    this.root.add([
      this.scene.add.tileSprite(0, 0, width, queue.y, 'planks').setOrigin(0),
      this.scene.add.tileSprite(0, bar.y, width, height - bar.y, 'planks').setOrigin(0),
      edges,
    ])
  }
}

/** Between `top` and `bottom`. Its upper and lower side are left out where they do not fit. */
function drawYardKerb(g: Phaser.GameObjects.Graphics, board: Rect, top: number, bottom: number): void {
  const left = board.x - YARD_KERB
  const right = board.x + board.width
  const boardBottom = board.y + board.height
  const width = board.width + 2 * YARD_KERB
  const sideTop = Math.max(board.y - YARD_KERB, top)
  const sideHeight = Math.min(boardBottom + YARD_KERB, bottom) - sideTop
  g.fillStyle(COLORS.kerb)
  g.fillRect(left, sideTop, YARD_KERB, sideHeight).fillRect(right, sideTop, YARD_KERB, sideHeight)
  if (board.y - YARD_KERB >= top) {
    g.fillRect(left, board.y - YARD_KERB, width, YARD_KERB)
    g.fillStyle(COLORS.cream).fillRect(left, board.y - YARD_KERB, width, 1)
  }
  if (boardBottom + YARD_KERB + YARD_KERB_SHADE <= bottom) {
    g.fillStyle(COLORS.kerb).fillRect(left, boardBottom, width, YARD_KERB)
    g.fillStyle(SHADES.yard).fillRect(left, boardBottom + YARD_KERB, width, YARD_KERB_SHADE)
  }
}
