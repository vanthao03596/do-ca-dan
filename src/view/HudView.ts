import Phaser from 'phaser'
import type { Color, GameState } from '../rules/types.ts'
import { createCar } from './BoardView.ts'
import { customerSpot, slotCenter, slotSize } from './layout.ts'
import type { Layout, Rect } from './layout.ts'
import { drawSymbol, PALETTE, YARD_COLOR } from './palette.ts'

export interface HudHandlers {
  onRestart: () => void
  /** Null hides the export button. */
  onExportLog: (() => void) | null
}

const FONT = { fontFamily: 'Arial, sans-serif', color: '#ffffff', padding: { x: 2, y: 6 } }
/** 96 is 48 points on a 360-point screen; a touch area must be at least 44. */
const BUTTON = { width: 172, height: 96, gap: 16 }
const BAR_MARGIN = 24
const DASHES_PER_SIDE = 5

/** Everything around the yard: customers, waiting slots and the bottom bar. */
export class HudView {
  private readonly scene: Phaser.Scene
  private readonly handlers: HudHandlers
  private readonly root: Phaser.GameObjects.Container
  private slotCars: (Phaser.GameObjects.Container | undefined)[] = []
  private customers: Phaser.GameObjects.Container[] = []
  private topplesText!: Phaser.GameObjects.Text
  private levelNumber = 1

  constructor(scene: Phaser.Scene, handlers: HudHandlers) {
    this.scene = scene
    this.handlers = handlers
    this.root = scene.add.container()
  }

  /** Throws away everything drawn or moving and draws `state` again. Keeps the level number if none is given. */
  render(state: GameState, layout: Layout, levelNumber = this.levelNumber): void {
    this.levelNumber = levelNumber
    this.scene.tweens.killTweensOf(this.root.list)
    this.root.removeAll(true)

    this.renderCustomers(state, layout)
    this.renderSlots(state, layout)
    this.renderBar(state, layout.bar, levelNumber)
  }

  slotCar(slot: number): Phaser.GameObjects.Container | undefined {
    return this.slotCars[slot]
  }

  /** Undefined for customers too far back to be drawn. */
  customer(index: number): Phaser.GameObjects.Container | undefined {
    return this.customers[index]
  }

  /** Points at the counter when a topple fails because none are left. Lasts until it ends or the next `render`. */
  flashTopples(): void {
    this.topplesText.setColor('#ff5a5a')
    this.scene.tweens.add({
      targets: this.topplesText, alpha: 0.2, duration: 90, yoyo: true, repeat: 2,
      onComplete: () => this.topplesText.setColor(FONT.color),
    })
  }

  private renderCustomers({ queue, pickable }: GameState, layout: Layout): void {
    const right = layout.queue.x + layout.queue.width
    this.customers = []
    for (const [index, color] of queue.entries()) {
      const { x, y, size, alpha } = customerSpot(layout, index, pickable)
      if (x + size / 2 > right) break
      this.customers.push(this.createCustomer(color, x, y, size).setAlpha(alpha))
    }
    this.root.add(this.customers)
  }

  private createCustomer(color: Color, x: number, y: number, size: number): Phaser.GameObjects.Container {
    const g = this.scene.add.graphics()
    g.fillStyle(PALETTE[color].fill).fillCircle(0, 0, size / 2)
    drawSymbol(g, color, 0, 0, size * 0.42)
    return this.scene.add.container(x, y, g)
  }

  private renderSlots({ slots }: GameState, layout: Layout): void {
    const size = slotSize(layout, slots.length)
    const isLastFree = slots.filter((car) => car === null).length === 1

    this.slotCars = slots.map((car, slot) => {
      const { x, y } = slotCenter(layout, slot, slots.length)
      const ground = this.scene.add.graphics({ x, y })
      ground.fillStyle(YARD_COLOR).fillRect(-size / 2, -size / 2, size, size)
      this.root.add(ground)

      if (car) {
        // Its row and column are still those of the yard, so the slot gives the place.
        const view = createCar(this.scene, car, x, y, size)
        this.root.add(view)
        return view
      }

      const outline = this.scene.add.graphics({ x, y })
      strokeDashedSquare(outline, size)
      this.root.add(outline)
      if (isLastFree) {
        this.scene.tweens.add({
          targets: outline, alpha: 0.15, duration: 400, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
        })
      }
      return undefined
    })
  }

  private renderBar({ topplesLeft }: GameState, bar: Rect, levelNumber: number): void {
    const left = bar.x + BAR_MARGIN
    const middle = bar.y + bar.height / 2
    this.topplesText = this.scene.add.text(left, middle, `Lượt đổ: ${topplesLeft}`, { ...FONT, fontSize: 36 })
    this.root.add([
      this.scene.add.text(left, middle, `Màn ${levelNumber}`, { ...FONT, fontSize: 32 }).setOrigin(0, 1),
      this.topplesText.setOrigin(0, 0),
    ])

    const { width, height, gap } = BUTTON
    const x = bar.x + bar.width - BAR_MARGIN - width
    const y = middle - height / 2
    const { onRestart, onExportLog } = this.handlers
    this.addButton('Chơi lại', { x, y, width, height }, onRestart)
    if (onExportLog) this.addButton('Xuất log', { x: x - gap - width, y, width, height }, onExportLog)
  }

  private addButton(label: string, area: Rect, onTap: () => void): void {
    const { x, y, width, height } = area
    const face = this.scene.add.rectangle(x + width / 2, y + height / 2, width, height, 0x4b5563).setRounded(16)
    const text = this.scene.add.text(face.x, face.y, label, { ...FONT, fontSize: 32 }).setOrigin(0.5)
    face.setInteractive()
    face.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, ({ downX, downY }: Phaser.Input.Pointer) => {
      // A finger that slid here from a car is not a tap on the button.
      const startedHere = downX >= x && downX <= x + width && downY >= y && downY <= y + height
      if (startedHere) onTap()
    })
    this.root.add([face, text])
  }
}

/** Dashes start and end at the corners, so the corners stay closed. */
function strokeDashedSquare(g: Phaser.GameObjects.Graphics, size: number): void {
  const half = size / 2
  const dash = size / (2 * DASHES_PER_SIDE - 1)
  g.lineStyle(4, 0x9ca3af)
  for (let i = 0; i < DASHES_PER_SIDE; i++) {
    const from = -half + 2 * i * dash
    const to = from + dash
    g.lineBetween(from, -half, to, -half)
    g.lineBetween(from, half, to, half)
    g.lineBetween(-half, from, -half, to)
    g.lineBetween(half, from, half, to)
  }
}
