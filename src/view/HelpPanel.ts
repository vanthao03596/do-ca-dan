import Phaser from 'phaser'
import type { Color, RulesConfig } from '../rules/types.ts'
import { BIKE_LENGTH, BikeView } from './BikeView.ts'
import {
  addSlab, addText, COLORS, CUSTOMER_SHADOW, drawJoints, drawPanel, drawShadow, drawSlotFrame, drawTrail, JOINTS,
} from './draw.ts'
import { bikeFrame, customerFrame, HAND_PRESS_FRAME, HOLD_FRAMES, MARK_FRAME } from './frames.ts'
import { GROUND_Y } from './ground.ts'
import { createHand, RING_OFFSET } from './GuideView.ts'
import { createButton } from './HudView.ts'
import { isIntended, LEVEL_GUARD_MS, PANEL_GUARD_MS } from './input.ts'
import { cellCenter, slotCenter } from './layout.ts'
import type { Layout, Rect } from './layout.ts'
import { helpPages, TEXT } from './messages.ts'

const PANEL = { width: 320, height: 244 }
const PADDING = 10
/** All from the top of the panel. `buttonsY` is the middle of the buttons. */
const TITLE_Y = 8
const PICTURE = { y: 32, height: 76 }
const WORDS_Y = 116
const DOTS = { y: 176, size: 6, pitch: 12 }
const BUTTONS = { y: 213, width: 142, height: 44, gap: 8 }
/** The piece of the yard in a picture: one whole row, with a strip of the ground all around it. */
const YARD = { cols: 5, cell: 56 }
/** Taken in turn. Up to three waiting bikes all differ; with more slots the colours come again. */
const WAITING: readonly Color[] = ['A', 'C', 'D']
/**
 * Of the bike that lies and of the one that leans; `y` is from the middle of its cell. `BikeView` draws none for
 * them, because in the game they move. Here they stay where they are.
 */
const FALLING_SHADOWS = [{ width: 40, y: 13 }, { width: 32, y: 18 }]
/** On the front wheel of a bike that faces right, clear of its symbol. */
const FINGER = { x: 14, y: 10 }

type GameObject = Phaser.GameObjects.GameObject

/** The rules in four pages, on top of everything. Create it after the other views. Nothing in it moves. */
export class HelpPanel {
  private readonly scene: Phaser.Scene
  private readonly config: RulesConfig
  /**
   * Over all of the canvas and below the panel: nothing behind gets a touch while it is on. It is never drawn again,
   * because Phaser lets touches through a new one until the next frame.
   */
  private readonly cover: Phaser.GameObjects.Zone
  /** Everything the player sees. */
  private readonly content: Phaser.GameObjects.Container
  private page = 0
  /** Null while there is no panel. */
  private openedAt: number | null = null
  private pageShownAt = 0

  constructor(scene: Phaser.Scene, config: RulesConfig) {
    this.scene = scene
    this.config = config
    this.cover = scene.add.zone(0, 0, 1, 1).setOrigin(0).setInteractive()
    this.cover.input!.enabled = false
    this.content = scene.add.container()
    scene.add.container(0, 0, [this.cover, this.content])
  }

  /** Keeps touches from everything behind: while the panel is open, and for a moment after, against double taps. */
  get blocksTouches(): boolean {
    return this.cover.input!.enabled
  }

  /** Always starts at the first page. */
  open(layout: Layout): void {
    this.scene.tweens.killTweensOf(this.cover)
    this.cover.input!.enabled = true
    this.openedAt = this.pageShownAt = performance.now()
    this.page = 0
    this.redraw(layout)
  }

  /** Draws the page the player is on again, for example after a resize. Draws nothing while the panel is closed. */
  redraw(layout: Layout): void {
    const { openedAt, pageShownAt, scene } = this
    this.cover.setSize(scene.scale.width, scene.scale.height)
    if (openedAt === null) return
    this.content.removeAll(true)

    const { slots, bar } = layout
    const areaTop = slots.y + slots.height
    const centerX = Math.floor(slots.x + slots.width / 2)
    const left = centerX - PANEL.width / 2
    const top = areaTop + Math.floor((bar.y - areaTop - PANEL.height) / 2)
    const pages = helpPages(this.config)
    const innerWidth = PANEL.width - 2 * PADDING
    const box = { x: left + PADDING, y: top + PICTURE.y, width: innerWidth, height: PICTURE.height }

    const panel = scene.add.graphics()
    drawPanel(panel, { x: left, y: top, ...PANEL })
    panel.fillStyle(COLORS.line).fillRect(box.x - 1, box.y - 1, box.width + 2, box.height + 2)
    const dotsLeft = centerX - ((pages.length - 1) * DOTS.pitch + DOTS.size) / 2
    pages.forEach((_, index) => {
      panel.fillStyle(index === this.page ? COLORS.cream : COLORS.calm)
      panel.fillRect(dotsLeft + index * DOTS.pitch, top + DOTS.y, DOTS.size, DOTS.size)
    })
    const title = addText(scene, 0, top + TITLE_Y, TEXT.help, { bold: true })
    title.x = centerX - Math.floor(title.width / 2)
    const words = addText(scene, box.x, top + WORDS_Y, pages[this.page], { maxWidth: innerWidth })
    this.content.add([panel, title, words, ...this.createPicture(box)])

    const isLast = this.page === pages.length - 1
    const buttons = [
      // A double tap on the button of the page before must not close the last one unread.
      isLast
        ? { label: TEXT.play, since: pageShownAt, onTap: () => this.close() }
        : { label: TEXT.nextPage, since: openedAt, onTap: () => this.turnPage(layout) },
      { label: TEXT.close, since: openedAt, onTap: () => this.close() },
    ]
    buttons.forEach(({ label, since, onTap }, index) => {
      const button = createButton(scene, label, BUTTONS, (downTime) => {
        if (isIntended(downTime, since, PANEL_GUARD_MS)) onTap()
      }, index === 0 ? 'main' : 'quiet')
      const side = index === 0 ? -1 : 1
      this.content.add(button.setPosition(centerX + side * (BUTTONS.width + BUTTONS.gap) / 2, top + BUTTONS.y))
    })
  }

  close(): void {
    this.content.removeAll(true)
    this.openedAt = null
    this.scene.tweens.add({
      // Stays where it is: only the time matters.
      targets: this.cover, x: 0, duration: LEVEL_GUARD_MS,
      onComplete: () => { this.cover.input!.enabled = false },
    })
  }

  private turnPage(layout: Layout): void {
    this.page++
    this.pageShownAt = performance.now()
    this.redraw(layout)
  }

  /** The picture of the current page. Everything in it stays inside `box`. */
  private createPicture(box: Rect): GameObject[] {
    switch (this.page) {
      case 0: return this.createPickup(box)
      case 1: return this.createWaiting(box)
      case 2: return this.createTopple(box)
      default: return this.createPreview(box)
    }
  }

  /** A bike on its way to a customer with a helmet of the same colour. */
  private createPickup(box: Rect): GameObject[] {
    const { ground, drawing, at } = this.createYard(box)
    const bike = at(0)
    const { x, y } = at(4)
    const feet = y + GROUND_Y
    const customer = this.scene.add.image(x, feet, 'sprites', customerFrame('B', 'stand')).setOrigin(0.5, 1)
    drawTrail(drawing, { x: bike.x + BIKE_LENGTH / 2, y }, { x: x - customer.width / 2, y })
    drawShadow(drawing, x, feet - 1, CUSTOMER_SHADOW.width, 'yard', CUSTOMER_SHADOW.height)
    return [...ground, this.createBike('B', bike), customer]
  }

  /** The waiting slots, with only one still free. */
  private createWaiting(box: Rect): GameObject[] {
    const { scene } = this
    const count = this.config.slots
    const road = scene.add.tileSprite(box.x, box.y, box.width, box.height, 'road').setOrigin(0)
    const frames = scene.add.graphics()
    const spots = Array.from({ length: count }, (_, slot) => slotCenter({ slots: box }, slot, count))
    for (const { x, y } of spots) drawSlotFrame(frames, x, y)
    const bikes = spots.slice(0, -1).map(({ x, y }, slot) =>
      new BikeView(scene, { color: WAITING[slot % WAITING.length], dir: '>' }, x, y).setGround('road'))
    return [road, frames, ...bikes]
  }

  /** A row in the middle of its fall, and the empty cell behind it that makes the fall possible. */
  private createTopple(box: Rect): GameObject[] {
    const { ground, drawing, at } = this.createYard(box)
    const row = (['B', 'C', 'D'] as const).map((color, index) => {
      const { x, y } = at(index + 1)
      const bike = new BikeView(this.scene, { color, dir: 'v' }, x, y).setGround('yard')
      // The first one lies, the next one leans, the last one has not been hit yet.
      bike.lean = 2 - index
      return bike
    })
    const free = at(4)
    const mark = this.scene.add.image(free.x, free.y, 'sprites', MARK_FRAME)
    FALLING_SHADOWS.forEach(({ width, y }, index) => {
      const bike = at(index + 1)
      drawShadow(drawing, bike.x, bike.y + y, width, 'yard')
    })
    return [...ground, mark, ...row, this.createBike('A', at(0))]
  }

  /** What holding a bike shows: its way to the bike it will hit, and where that one will end up. */
  private createPreview(box: Rect): GameObject[] {
    const { scene } = this
    const { ground, drawing, at } = this.createYard(box)
    const held = at(0)
    const blocker = at(2)
    const next = at(3)
    drawTrail(drawing, { x: held.x + BIKE_LENGTH / 2, y: held.y }, { x: blocker.x - BIKE_LENGTH / 2, y: held.y })
    const finger = { x: held.x + FINGER.x, y: held.y + FINGER.y }
    return [
      ...ground,
      this.createBike('A', held).setPressed(true),
      new BikeView(scene, { color: 'B', dir: 'v' }, blocker.x, blocker.y).setGround('yard'),
      scene.add.image(next.x, next.y, 'sprites', bikeFrame('B', 'v', 'ghost')),
      scene.add.image(finger.x, finger.y + RING_OFFSET, 'sprites', HOLD_FRAMES[HOLD_FRAMES.length - 1]),
      createHand(scene, { ...finger, side: 1 }).setFrame(HAND_PRESS_FRAME),
    ]
  }

  private createBike(color: Color, { x, y }: { x: number; y: number }): BikeView {
    return new BikeView(this.scene, { color, dir: '>' }, x, y).setGround('yard')
  }

  /** The slabs of the yard, cut to `box`. `drawing` lies on them; `at` is the middle of a cell in the whole row. */
  private createYard(box: Rect) {
    const { cols, cell } = YARD
    const board = {
      x: box.x + (box.width - cols * cell) / 2, y: box.y + (box.height - cell) / 2, width: cols * cell, height: cell,
    }
    const grid = { board, cell }
    const slabs: Phaser.GameObjects.Image[] = []
    for (let row = -1; row <= 1; row++) {
      for (let col = -1; col <= cols; col++) slabs.push(addSlab(this.scene, grid, { row, col }, true, box))
    }
    const drawing = this.scene.add.graphics()
    drawJoints(drawing, box, grid, JOINTS.inside)
    return { ground: [...slabs, drawing], drawing, at: (col: number) => cellCenter(grid, { row: 0, col }) }
  }
}
