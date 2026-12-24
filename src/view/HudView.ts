import Phaser from 'phaser'
import type { Color, GameState } from '../rules/types.ts'
import { BikeView } from './BikeView.ts'
import { CUSTOMER_WIDTH, customerSpot, SLOT_SIZE, slotCenter } from './layout.ts'
import type { Layout, Rect } from './layout.ts'
import { ALERT_COLOR, drawSymbol, PALETTE, YARD_COLOR } from './palette.ts'

export interface HudHandlers {
  /** `downTime` is when the finger went down. */
  onRestart: (downTime: number) => void
  /** Null hides the export button. */
  onExportLog: (() => void) | null
}

export const FONT = { fontFamily: 'Arial, sans-serif', color: '#ffffff', padding: { x: 1, y: 3 } }
/** At least 44 points high on a phone; a touch area must not be smaller. */
const BUTTON = { width: 86, height: 48, gap: 8 }
const BAR_MARGIN = 12
/** How far above the feet the middle of a customer is. */
const CUSTOMER_MIDDLE = 20
const DASHES_PER_SIDE = 5

/** Everything around the yard: customers, waiting slots and the bottom bar. */
export class HudView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  /** From right to left. Never drawn again: a finger can be down on one while the rest is. */
  private readonly buttons: Phaser.GameObjects.Container[]
  private slotCars: (BikeView | undefined)[] = []
  private customers: Phaser.GameObjects.Container[] = []
  private topplesText!: Phaser.GameObjects.Text
  private state!: GameState
  private layout!: Layout
  private levelNumber = 1

  constructor(scene: Phaser.Scene, handlers: HudHandlers) {
    this.scene = scene
    this.root = scene.add.container()
    this.buttons = [createButton(scene, 'Chơi lại', BUTTON, handlers.onRestart)]
    if (handlers.onExportLog) this.buttons.push(createButton(scene, 'Xuất log', BUTTON, handlers.onExportLog))
  }

  /** Throws away everything drawn or moving and draws `state` again. Keeps the level number if none is given. */
  render(state: GameState, layout: Layout, levelNumber = this.levelNumber): void {
    this.state = state
    this.layout = layout
    this.levelNumber = levelNumber
    this.scene.tweens.killTweensOf(this.root.list)
    this.root.removeAll(true)

    this.renderCustomers(state, layout)
    this.renderSlots(state, layout)
    this.renderBar(state, layout.bar, levelNumber)
  }

  slotCar(slot: number): BikeView | undefined {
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

  /** Outlines the waiting slots and the customers who can be picked up. Lasts until the next `render`. */
  highlightSlots(): void {
    const { slots, pickable } = this.state
    const marks = this.scene.add.graphics().lineStyle(3, ALERT_COLOR)
    slots.forEach((_, slot) => {
      const { x, y } = slotCenter(this.layout, slot, slots.length)
      marks.strokeRect(x - SLOT_SIZE / 2, y - SLOT_SIZE / 2, SLOT_SIZE, SLOT_SIZE)
    })
    for (const { x, y } of this.customers.slice(0, pickable)) marks.strokeCircle(x, y, CUSTOMER_WIDTH / 2 + 1)
    this.root.add(marks)
  }

  private renderCustomers({ queue, pickable }: GameState, layout: Layout): void {
    const right = layout.queue.x + layout.queue.width
    this.customers = []
    for (const [index, color] of queue.entries()) {
      const { x, y, isFront } = customerSpot(layout, index, pickable)
      if (x + CUSTOMER_WIDTH / 2 > right) break
      this.customers.push(this.createCustomer(color, x, y - CUSTOMER_MIDDLE).setAlpha(isFront ? 1 : 0.7))
    }
    this.root.add(this.customers)
  }

  private createCustomer(color: Color, x: number, y: number): Phaser.GameObjects.Container {
    const g = this.scene.add.graphics()
    g.fillStyle(PALETTE[color].fill).fillCircle(0, 0, CUSTOMER_WIDTH / 2)
    drawSymbol(g, color, 0, 0, CUSTOMER_WIDTH * 0.42)
    return this.scene.add.container(x, y, g)
  }

  private renderSlots({ slots }: GameState, layout: Layout): void {
    const isLastFree = slots.filter((car) => car === null).length === 1

    this.slotCars = slots.map((car, slot) => {
      const { x, y } = slotCenter(layout, slot, slots.length)
      const ground = this.scene.add.graphics({ x, y })
      ground.fillStyle(YARD_COLOR).fillRect(-SLOT_SIZE / 2, -SLOT_SIZE / 2, SLOT_SIZE, SLOT_SIZE)
      this.root.add(ground)

      if (car) {
        // Its direction, like its row and column, is still that of the yard. Here every bike faces its way out.
        const view = new BikeView(this.scene, { color: car.color, dir: '>' }, x, y)
        this.root.add(view)
        return view
      }

      const outline = this.scene.add.graphics({ x, y })
      strokeDashedSquare(outline, SLOT_SIZE)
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
    this.topplesText = this.scene.add.text(left, middle, `Lượt đổ: ${topplesLeft}`, { ...FONT, fontSize: 18 })
    this.root.add([
      this.scene.add.text(left, middle, `Màn ${levelNumber}`, { ...FONT, fontSize: 16 }).setOrigin(0, 1),
      this.topplesText.setOrigin(0, 0),
    ])

    const { width, gap } = BUTTON
    const right = bar.x + bar.width - BAR_MARGIN - width / 2
    this.buttons.forEach((button, index) => button.setPosition(right - index * (width + gap), middle))
  }
}

/** A button centred on its own position; the whole face takes the touch. `onTap` gets the time the finger went down. */
export function createButton(
  scene: Phaser.Scene, label: string, { width, height }: { width: number; height: number },
  onTap: (downTime: number) => void,
): Phaser.GameObjects.Container {
  const face = scene.add.rectangle(0, 0, width, height, 0x4b5563).setRounded(8).setInteractive()
  const text = scene.add.text(0, 0, label, { ...FONT, fontSize: 16 }).setOrigin(0.5)

  // By pointer id, when each finger last went down on this button.
  const downTimes = new Map<number, number>()
  face.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, ({ id, downTime }: Phaser.Input.Pointer) => {
    downTimes.set(id, downTime)
  })
  face.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, ({ id, downTime, wasCanceled }: Phaser.Input.Pointer) => {
    // A finger that slid here from a car is not a tap on the button, nor is a touch the system took away.
    if (downTimes.get(id) === downTime && !wasCanceled) onTap(downTime)
  })
  return scene.add.container(0, 0, [face, text])
}

/** Dashes start and end at the corners, so the corners stay closed. */
function strokeDashedSquare(g: Phaser.GameObjects.Graphics, size: number): void {
  const half = size / 2
  const dash = size / (2 * DASHES_PER_SIDE - 1)
  g.lineStyle(2, 0x9ca3af)
  for (let i = 0; i < DASHES_PER_SIDE; i++) {
    const from = -half + 2 * i * dash
    const to = from + dash
    g.lineBetween(from, -half, to, -half)
    g.lineBetween(from, half, to, half)
    g.lineBetween(-half, from, -half, to)
    g.lineBetween(half, from, half, to)
  }
}
