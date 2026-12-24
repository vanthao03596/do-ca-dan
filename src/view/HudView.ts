import Phaser from 'phaser'
import type { GameState } from '../rules/types.ts'
import { BikeView } from './BikeView.ts'
import { addText, blink, BOXES, COLORS, drawBox } from './draw.ts'
import { ALERT_MARK_FRAME, customerFrame, FENCE_FRAME, iconFrame, SMALL_ALERT_MARK_FRAME } from './frames.ts'
import type { IconName } from './frames.ts'
import { CUSTOMER_WIDTH, customerSpot, SLOT_SIZE, slotCenter } from './layout.ts'
import type { Layout, Rect } from './layout.ts'
import { TEXT } from './messages.ts'
import { MIN_TOUCH_PIXELS } from './pixelScale.ts'

export interface HudHandlers {
  /** `downTime` is when the finger went down. */
  onRestart: (downTime: number) => void
  /** Null hides the export button. */
  onExportLog: (() => void) | null
}

const BUTTON = { width: 86, height: 44, gap: 8 }
const PRESSED_DEPTH = 2
/** From the middle of a button's face to that of its touch area, which so fills the bar and stays off the yard. */
const TOUCH_OFFSET = -1
const BAR_MARGIN = 10
/** The dark line along the top of the bar, which `Backdrop` draws. */
const BAR_EDGE = 2
const LINE_HEIGHT = 18
/** How far above the feet the middle of a customer is. */
const CUSTOMER_MIDDLE = 20
/** Customers behind the fence, and those further back from the fifth on. */
const BEHIND_TINT = 0xc8c0b8
const FAR_TINT = 0x9a9298
const FIRST_FAR = 4
const BOB_MS = 400
/** Below the faces of the customers behind it, above the feet of those in front. */
const FENCE = { top: 28, height: 20 }
const DASH = { length: 3, thickness: 2 }
const LAST_SLOT_BLINK_MS = 400
const FLASHES = 3
const FLASH_MS = 100

/** Everything around the yard: customers, waiting slots and the bottom bar. */
export class HudView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  /** From right to left. Never drawn again: a finger can be down on one while the rest is. */
  private readonly buttons: Phaser.GameObjects.Container[]
  private slotCars: (BikeView | undefined)[] = []
  private customers: Phaser.GameObjects.Image[] = []
  private topplesText!: Phaser.GameObjects.BitmapText
  private state!: GameState
  private layout!: Layout
  private levelNumber = 1

  constructor(scene: Phaser.Scene, handlers: HudHandlers) {
    this.scene = scene
    this.root = scene.add.container()
    this.buttons = [createButton(scene, TEXT.restart, BUTTON, handlers.onRestart)]
    if (handlers.onExportLog) {
      this.buttons.push(createButton(scene, TEXT.exportLog, BUTTON, handlers.onExportLog, false))
    }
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
  customer(index: number): Phaser.GameObjects.Image | undefined {
    return this.customers[index]
  }

  /** Points at the counter when a topple fails because none are left. Lasts until it ends or the next `render`. */
  flashTopples(): void {
    const text = this.topplesText.setTint(COLORS.alert)
    blink(this.scene, text, FLASHES, FLASH_MS, () => text.setTint(COLORS.cream))
  }

  /** Marks the waiting slots and the customers who can be picked up. Lasts until the next `render`. */
  highlightSlots(): void {
    const { slots, queue, pickable } = this.state
    this.root.add(slots.map((_, slot) => {
      const { x, y } = slotCenter(this.layout, slot, slots.length)
      return this.scene.add.image(x, y, 'sprites', ALERT_MARK_FRAME)
    }))
    this.root.add(queue.slice(0, pickable).map((_, index) => {
      const { x, y } = customerSpot(this.layout, index, pickable)
      return this.scene.add.image(x, y - CUSTOMER_MIDDLE, 'sprites', SMALL_ALERT_MARK_FRAME)
    }))
  }

  /** The fence stands between the customers who can be picked up and the others. */
  private renderCustomers({ queue, pickable }: GameState, layout: Layout): void {
    const right = layout.queue.x + layout.queue.width
    this.customers = []
    for (const [index, color] of queue.entries()) {
      const { x, y, isFront } = customerSpot(layout, index, pickable)
      if (x + CUSTOMER_WIDTH / 2 > right) break
      const customer = this.scene.add.image(x, y, 'sprites', customerFrame(color, 'stand')).setOrigin(0.5, 1)
      this.customers.push(customer)
      if (isFront) {
        this.scene.tweens.add({
          targets: customer, y: y - 1, duration: BOB_MS, delay: index * BOB_MS / 2, yoyo: true, repeat: -1,
        })
      } else {
        customer.setTint(index < FIRST_FAR ? BEHIND_TINT : FAR_TINT)
      }
    }
    const fence = this.scene.add.tileSprite(
      0, layout.queue.y + FENCE.top, this.scene.scale.width, FENCE.height, 'sprites', FENCE_FRAME,
    ).setOrigin(0)
    this.root.add([...this.customers.slice(pickable), fence, ...this.customers.slice(0, pickable)])
  }

  private renderSlots({ slots }: GameState, layout: Layout): void {
    const isLastFree = slots.filter((car) => car === null).length === 1

    this.slotCars = slots.map((car, slot) => {
      const { x, y } = slotCenter(layout, slot, slots.length)
      const frame = this.scene.add.graphics()
      drawDashedFrame(frame, x - SLOT_SIZE / 2, y - SLOT_SIZE / 2)
      this.root.add(frame)

      if (car) {
        // Its direction, like its row and column, is still that of the yard. Here every bike faces its way out.
        const view = new BikeView(this.scene, { color: car.color, dir: '>' }, x, y)
        this.root.add(view)
        return view
      }

      if (isLastFree) blink(this.scene, frame, -1, LAST_SLOT_BLINK_MS)
      return undefined
    })
  }

  private renderBar({ topplesLeft }: GameState, bar: Rect, levelNumber: number): void {
    const left = bar.x + BAR_MARGIN
    const middle = bar.y + (BAR_EDGE + bar.height) / 2
    this.topplesText = addText(this.scene, left, middle, TEXT.topples(topplesLeft))
    this.root.add([addText(this.scene, left, middle - LINE_HEIGHT, TEXT.level(levelNumber)), this.topplesText])

    const { width, gap } = BUTTON
    const right = bar.x + bar.width - BAR_MARGIN - width / 2
    this.buttons.forEach((button, index) => button.setPosition(right - index * (width + gap), middle))
  }
}

/**
 * A button whose face is centred on its own position. `onTap` gets the time the finger went down.
 * The touch area covers the face and is at least `MIN_TOUCH_PIXELS` wide and high, so leave room around a smaller face.
 * One that is not the main button of its row gets a calmer face.
 */
export function createButton(
  scene: Phaser.Scene, face: string | { icon: IconName }, { width, height }: { width: number; height: number },
  onTap: (downTime: number) => void, isMain = true,
): Phaser.GameObjects.Container {
  const box = scene.add.graphics()
  // Centred on the lit part of the face: the box is thicker at the bottom.
  const label = typeof face === 'string'
    ? addText(scene, 0, -1, face, { color: COLORS.line }).setOrigin(0.5)
    : scene.add.image(0, -1, 'sprites', iconFrame(face.icon))
  const labelY = label.y
  const touch = scene.add.zone(
    0, TOUCH_OFFSET, Math.max(width, MIN_TOUCH_PIXELS), Math.max(height, MIN_TOUCH_PIXELS),
  ).setInteractive()

  /** The top sinks and the bottom stays, so a pressed button never leaves its place. */
  const draw = (isPressed: boolean) => {
    const depth = isPressed ? PRESSED_DEPTH : 0
    drawBox(
      box.clear(), { x: -width / 2, y: -height / 2 + depth, width, height: height - depth },
      isMain ? BOXES.button : BOXES.quietButton,
    )
    label.y = labelY + depth
  }
  draw(false)

  // By pointer id, when each finger last went down on this button.
  const downTimes = new Map<number, number>()
  /** The pointers that hold it down now. Only for the look. */
  const holding = new Set<number>()
  const hold = (id: number) => {
    holding.add(id)
    draw(true)
  }
  const release = ({ id }: Phaser.Input.Pointer) => {
    holding.delete(id)
    draw(holding.size > 0)
  }
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, ({ id, downTime }: Phaser.Input.Pointer) => {
    downTimes.set(id, downTime)
    hold(id)
  })
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, ({ id, downTime, isDown }: Phaser.Input.Pointer) => {
    // Back on the button it went down on: letting go is a tap again.
    if (isDown && downTimes.get(id) === downTime) hold(id)
  })
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release)
  touch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
    const { id, downTime, wasCanceled } = pointer
    release(pointer)
    // A finger that slid here from a car is not a tap on the button, nor is a touch the system took away.
    if (downTimes.get(id) === downTime && !wasCanceled) onTap(downTime)
  })

  // The end of a touch may never arrive once the page is hidden.
  const releaseAll = () => {
    holding.clear()
    draw(false)
  }
  scene.game.events.on(Phaser.Core.Events.HIDDEN, releaseAll)
  touch.once(Phaser.GameObjects.Events.DESTROY, () => scene.game.events.off(Phaser.Core.Events.HIDDEN, releaseAll))
  return scene.add.container(0, 0, [box, label, touch])
}

/** The frame of a waiting slot. All four corners are closed. */
function drawDashedFrame(g: Phaser.GameObjects.Graphics, left: number, top: number): void {
  const { length, thickness } = DASH
  const far = SLOT_SIZE - thickness
  g.fillStyle(COLORS.cream)
  for (let start = 0; start < SLOT_SIZE; start += 2 * length) {
    g.fillRect(left + start, top, length, thickness).fillRect(left + start, top + far, length, thickness)
    g.fillRect(left, top + start, thickness, length).fillRect(left + far, top + start, thickness, length)
  }
  g.fillRect(left + far, top + far, thickness, thickness)
}
