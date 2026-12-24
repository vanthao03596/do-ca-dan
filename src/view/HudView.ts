import Phaser from 'phaser'
import type { Color, GameState } from '../rules/types.ts'
import type { Settings } from '../session/settings.ts'
import { BikeView } from './BikeView.ts'
import { addText, blink, COLORS, CUSTOMER_SHADOW, drawButton, drawShadow, drawSlotFrame } from './draw.ts'
import type { ButtonLook } from './draw.ts'
import {
  ALERT_MARK_FRAME, CUSTOMER_HEAD_FRAME, customerFrame, FENCE_FRAME, iconFrame, SMALL_ALERT_MARK_FRAME,
  SMALL_MARK_FRAME, toppleFrame,
} from './frames.ts'
import { CUSTOMER_WIDTH, customerSpot, slotCenter } from './layout.ts'
import type { Layout, Rect } from './layout.ts'
import { TEXT } from './messages.ts'
import { MIN_TOUCH_PIXELS } from './pixelScale.ts'

export interface HudHandlers {
  /** `downTime` is when the finger went down. */
  onRestart: (downTime: number) => void
  onHelp: (downTime: number) => void
  /** Null hides the export button. */
  onExportLog: (() => void) | null
  /** Read again by every `updateSwitches`. */
  settings: Settings
  onToggle: (key: keyof Settings) => void
  /** False hides the vibration switch. */
  canVibrate: boolean
  levelCount: number
  /** How many topples every level starts with. */
  maxTopples: number
}

interface BarButton { view: Phaser.GameObjects.Container; width: number }

const BUTTON = { width: 86, height: 44 }
const ICON_BUTTON = { width: 44, height: 44 }
const BUTTON_GAP = 8
const PRESSED_DEPTH = 2
/** From the middle of a button up to that of its face: the wall below is thicker than the outline above. */
const FACE_OFFSET = -2
/** From the middle of a button to that of its touch area, which so fills the bar and stays off the yard. */
const TOUCH_OFFSET = -1
const BAR_MARGIN = 10
/** The dark line along the top of the bar, which `Backdrop` draws. */
const BAR_EDGE = 2
/** The top bar. The text ends above y 18, where the panel of a stuck game begins. */
const TOP = { textY: 3, iconY: 1, left: 10, right: 6 }
/** From the middle of the top bar. Fixed, so that nothing moves when the number gets shorter. */
const CUSTOMER_COUNT = { headX: -54, textX: -30 }
const TOPPLE_PITCH = 24
/** From the start of the label to the first topple. */
const TOPPLE_LABEL_WIDTH = 20
/** How far above the feet the middle of a customer is. */
const CUSTOMER_MIDDLE = 20
/** Customers behind the fence, and those further back from the fifth on. */
const BEHIND_TINT = 0xc8c0b8
const FAR_TINT = 0x9a9298
const FIRST_FAR = 4
const BOB_MS = 400
/** Below the faces of the customers behind it, above the feet of those in front. */
const FENCE = { top: 28, height: 20 }
const LAST_SLOT_BLINK_MS = 400
const FLASHES = 3
const FLASH_MS = 100
/** Over before even a single bike stands again, when the next `render` comes. */
const SPEND = { flashes: 2, ms: 70 }

/**
 * An event of the scene, for when something new comes up under the fingers: every button forgets those that are down,
 * so none of them taps it any more, no matter where and when it lifts.
 */
export const DROP_TOUCHES_EVENT = 'drop-touches'

/** Everything around the yard: the top bar, customers, waiting slots and the bottom bar. */
export class HudView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  /** From the left edge of the bar inwards. No button is ever drawn again: a finger can be down on one meanwhile. */
  private readonly leftButtons: BarButton[] = []
  /** From the right edge inwards. */
  private readonly rightButtons: BarButton[] = []
  private readonly settings: Settings
  private readonly levelCount: number
  private readonly maxTopples: number
  private readonly switchIcons = new Map<keyof Settings, Phaser.GameObjects.Image>()
  private slotCars: (BikeView | undefined)[] = []
  private customers: Phaser.GameObjects.Image[] = []
  /** By the same index. Not part of the customers: they stay on the ground when one bobs. */
  private customerShadows: Phaser.GameObjects.Graphics[] = []
  /** Corners around the customers the guide talks about. */
  private customerMarks: Phaser.GameObjects.Image[] = []
  private customersText!: Phaser.GameObjects.BitmapText
  /** The ones that are left come first. */
  private toppleIcons: Phaser.GameObjects.Image[] = []
  private state!: GameState
  private layout!: Layout
  private levelNumber = 1

  constructor(scene: Phaser.Scene, handlers: HudHandlers) {
    this.scene = scene
    this.root = scene.add.container()
    this.settings = handlers.settings
    this.levelCount = handlers.levelCount
    this.maxTopples = handlers.maxTopples
    const { onRestart, onHelp, onExportLog, onToggle, canVibrate } = handlers
    const helpIcon = scene.add.image(0, 0, 'sprites', iconFrame('help'))
    this.addButton(this.leftButtons, helpIcon, ICON_BUTTON, onHelp, 'icon')
    this.addButton(this.rightButtons, TEXT.restart, BUTTON, onRestart, 'main')
    if (onExportLog) this.addButton(this.rightButtons, TEXT.exportLog, BUTTON, onExportLog, 'quiet')
    const switches: (keyof Settings)[] = canVibrate ? ['sound', 'vibration'] : ['sound']
    for (const key of switches) {
      const icon = scene.add.image(0, 0, 'sprites', switchFrame(key, this.settings))
      this.switchIcons.set(key, icon)
      this.addButton(this.rightButtons, icon, ICON_BUTTON, () => onToggle(key), 'icon')
    }
  }

  /** Shows the settings as they are now. The buttons themselves stay. */
  updateSwitches(): void {
    for (const [key, icon] of this.switchIcons) icon.setFrame(switchFrame(key, this.settings))
  }

  /** Throws away everything drawn or moving and draws `state` again. Keeps the level number if none is given. */
  render(state: GameState, layout: Layout, levelNumber = this.levelNumber): void {
    this.state = state
    this.layout = layout
    this.levelNumber = levelNumber
    this.scene.tweens.killTweensOf(this.root.list)
    this.root.removeAll(true)
    this.customerMarks = []

    this.renderCustomers(state, layout)
    this.renderSlots(state, layout)
    this.renderTop(state, layout.top, levelNumber)
    this.placeButtons(layout.bar)
  }

  slotCar(slot: number): BikeView | undefined {
    return this.slotCars[slot]
  }

  /** Takes over a bike from the yard that has reached its slot, so that it is drawn among the customers. */
  park(bike: BikeView, slot: number): void {
    this.root.add(bike.setGround('road'))
    this.slotCars[slot] = bike
  }

  /** A bike with its customer, on top of everything here. Only for show: the next `render` removes it. */
  addRider(color: Color, x: number, y: number): BikeView {
    const rider = new BikeView(this.scene, { color, dir: '>' }, x, y).seat(color)
    this.root.add(rider)
    return rider
  }

  /**
   * The customer at this place of the drawn queue, who is about to jump: his shadow goes away.
   * Undefined for customers too far back to be drawn.
   */
  liftCustomer(index: number): Phaser.GameObjects.Image | undefined {
    this.customerShadows[index]?.destroy()
    return this.customers[index]
  }

  /** The number of customers left, ahead of the next `render`. */
  countCustomers(left: number): void {
    this.customersText.setText(TEXT.customers(left))
  }

  /** Blinks the topple that is being used, then greys it out. */
  spendTopple(): void {
    const icon = this.toppleIcons[this.state.topplesLeft - 1]
    blink(this.scene, icon, SPEND.flashes, SPEND.ms, () => icon.setFrame(toppleFrame(false)))
  }

  /** Points at the topples when one fails because none are left. Lasts until it ends or the next `render`. */
  flashTopples(): void {
    for (const icon of this.toppleIcons) {
      // Filled: the usual tint would hardly show on the dark picture of a spent topple.
      icon.setTint(COLORS.alert).setTintMode(Phaser.TintModes.FILL)
      blink(this.scene, icon, FLASHES, FLASH_MS, () => icon.clearTint())
    }
  }

  /** Marks the waiting slots and the customers who can be picked up. Lasts until the next `render`. */
  highlightSlots(): void {
    const { slots } = this.state
    this.root.add(slots.map((_, slot) => {
      const { x, y } = slotCenter(this.layout, slot, slots.length)
      return this.scene.add.image(x, y, 'sprites', ALERT_MARK_FRAME)
    }))
    this.root.add(this.createCustomerMarks(SMALL_ALERT_MARK_FRAME))
  }

  /** Puts corners around the customers who can be picked up, or removes them. Any `render` removes them too. */
  markCustomers(isMarked: boolean): void {
    for (const mark of this.customerMarks) mark.destroy()
    this.customerMarks = isMarked ? this.createCustomerMarks(SMALL_MARK_FRAME) : []
    this.root.add(this.customerMarks)
  }

  private createCustomerMarks(frame: string): Phaser.GameObjects.Image[] {
    const { queue, pickable } = this.state
    return queue.slice(0, pickable).map((_, index) => {
      const { x, y } = customerSpot(this.layout, index, pickable)
      return this.scene.add.image(x, y - CUSTOMER_MIDDLE, 'sprites', frame)
    })
  }

  private addButton(
    group: BarButton[], face: string | Phaser.GameObjects.Image, size: { width: number; height: number },
    onTap: (downTime: number) => void, look: ButtonLook,
  ): void {
    group.push({ view: createButton(this.scene, face, size, onTap, look), width: size.width })
  }

  /** The fence stands between the customers who can be picked up and the others. */
  private renderCustomers({ queue, pickable }: GameState, layout: Layout): void {
    const right = layout.queue.x + layout.queue.width
    this.customers = []
    this.customerShadows = []
    for (const [index, color] of queue.entries()) {
      const { x, y, isFront } = customerSpot(layout, index, pickable)
      if (x + CUSTOMER_WIDTH / 2 > right) break
      const customer = this.scene.add.image(x, y, 'sprites', customerFrame(color, 'stand')).setOrigin(0.5, 1)
      this.customers.push(customer)
      const shadow = this.scene.add.graphics()
      drawShadow(shadow, x, y - 1, CUSTOMER_SHADOW.width, 'pavement', CUSTOMER_SHADOW.height)
      this.customerShadows.push(shadow)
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
    this.root.add([
      ...this.customerShadows, ...this.customers.slice(pickable), fence, ...this.customers.slice(0, pickable),
    ])
  }

  private renderSlots({ slots }: GameState, layout: Layout): void {
    const isLastFree = slots.filter((car) => car === null).length === 1

    this.slotCars = slots.map((car, slot) => {
      const { x, y } = slotCenter(layout, slot, slots.length)
      const frame = this.scene.add.graphics()
      drawSlotFrame(frame, x, y)
      this.root.add(frame)

      if (car) {
        // Its direction, like its row and column, is still that of the yard. Here every bike faces its way out.
        const view = new BikeView(this.scene, { color: car.color, dir: '>' }, x, y).setGround('road')
        this.root.add(view)
        return view
      }

      if (isLastFree) blink(this.scene, frame, -1, LAST_SLOT_BLINK_MS)
      return undefined
    })
  }

  private renderTop({ queue, topplesLeft }: GameState, top: Rect, levelNumber: number): void {
    const text = (x: number, content: string) => addText(this.scene, x, top.y + TOP.textY, content)
    const icon = (x: number, frame: string) =>
      this.scene.add.image(x, top.y + TOP.iconY, 'sprites', frame).setOrigin(0)
    const middle = Math.floor(top.x + top.width / 2)
    const firstTopple = top.x + top.width - TOP.right - this.maxTopples * TOPPLE_PITCH

    this.customersText = text(middle + CUSTOMER_COUNT.textX, TEXT.customers(queue.length))
    this.toppleIcons = Array.from({ length: this.maxTopples }, (_, index) =>
      icon(firstTopple + index * TOPPLE_PITCH, toppleFrame(index < topplesLeft)))
    this.root.add([
      text(top.x + TOP.left, TEXT.level(levelNumber, this.levelCount)),
      icon(middle + CUSTOMER_COUNT.headX, CUSTOMER_HEAD_FRAME), this.customersText,
      text(firstTopple - TOPPLE_LABEL_WIDTH, TEXT.toppleLabel), ...this.toppleIcons,
    ])
  }

  /** Even with the export button both groups fit from 360 pixels on, and `pixelScale` makes no canvas narrower. */
  private placeButtons(bar: Rect): void {
    const middle = bar.y + (BAR_EDGE + bar.height) / 2
    let left = bar.x + BAR_MARGIN
    for (const { view, width } of this.leftButtons) {
      view.setPosition(left + width / 2, middle)
      left += width + BUTTON_GAP
    }
    let right = bar.x + bar.width - BAR_MARGIN
    for (const { view, width } of this.rightButtons) {
      view.setPosition(right - width / 2, middle)
      right -= width + BUTTON_GAP
    }
  }
}

function switchFrame(key: keyof Settings, settings: Settings): string {
  return iconFrame(`${key}-${settings[key] ? 'on' : 'off'}`)
}

/**
 * A button centred on its own position. `onTap` gets the time the finger went down.
 * The touch area covers the face and is at least `MIN_TOUCH_PIXELS` wide and high, so leave room around a smaller face.
 * An image as its face becomes part of the button.
 */
export function createButton(
  scene: Phaser.Scene, face: string | Phaser.GameObjects.Image, { width, height }: { width: number; height: number },
  onTap: (downTime: number) => void, look: ButtonLook,
): Phaser.GameObjects.Container {
  const box = scene.add.graphics()
  const label = typeof face === 'string'
    ? addText(scene, 0, FACE_OFFSET, face, { color: COLORS.line }).setOrigin(0.5)
    : face.setPosition(0, FACE_OFFSET)
  const touch = scene.add.zone(
    0, TOUCH_OFFSET, Math.max(width, MIN_TOUCH_PIXELS), Math.max(height, MIN_TOUCH_PIXELS),
  ).setInteractive()

  /** The top sinks and the bottom stays, so a pressed button never leaves its place. */
  const draw = (isPressed: boolean) => {
    const depth = isPressed ? PRESSED_DEPTH : 0
    drawButton(box.clear(), { x: -width / 2, y: -height / 2, width, height }, look, depth)
    label.y = FACE_OFFSET + depth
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

  const releaseAll = () => {
    downTimes.clear()
    holding.clear()
    draw(false)
  }
  // The end of a touch may never arrive once the page is hidden.
  scene.game.events.on(Phaser.Core.Events.HIDDEN, releaseAll)
  scene.events.on(DROP_TOUCHES_EVENT, releaseAll)
  touch.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.game.events.off(Phaser.Core.Events.HIDDEN, releaseAll)
    scene.events.off(DROP_TOUCHES_EVENT, releaseAll)
  })
  return scene.add.container(0, 0, [box, label, touch])
}
