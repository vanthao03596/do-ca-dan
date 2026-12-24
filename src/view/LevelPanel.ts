import Phaser from 'phaser'
import type { LevelTile } from '../session/progress.ts'
import { createButton, createTouchZone } from './button.ts'
import { addText, blink, COLORS, drawPanel } from './draw.ts'
import type { ButtonLook } from './draw.ts'
import { guideFrame, iconFrame, LOCK_FRAME, smallStarFrame, ticketFrame, TICKET_MARK_FRAME } from './frames.ts'
import { isIntended, PANEL_GUARD_MS } from './input.ts'
import type { Layout } from './layout.ts'
import { TEXT } from './messages.ts'
import { Popup } from './Popup.ts'

export interface LevelPanelHandlers {
  onPick: (levelId: number) => void
  /** Null hides the export button. */
  onExportLog: (() => void) | null
}

const PANEL = { width: 320, height: 386 }
/** All from the top left of the panel. */
const GUARD = { x: 12, y: 10 }
const TITLE = { x: 62, y: 12 }
const PASSED = { x: 62, y: 31 }
const TOTAL = { starX: 246, starY: 34, textX: 262, textY: 31 }
/** `x` and `y` are the middle of the first ticket. */
const GRID = { x: 34, y: 82, cols: 5, rows: 5, pitchX: 63, pitchY: 52 }
const PAGE_SIZE = GRID.cols * GRID.rows
/** The middles of the buttons. */
const BUTTONS_Y = 354
const ARROW = { width: 44, height: 44, prevX: 34, nextX: 286 }
const CLOSE = { width: 142, height: 44, x: 160 }
/** With the export button next to it. */
const NARROW = { width: 92, height: 44, closeX: 110, exportX: 210 }

const TICKET = { width: 46, height: 45 }
/** From the middle of a ticket to its top left. */
const TICKET_CORNER = { x: -23, y: -23 }
/** All from the top left of the ticket. */
const NUMBER_Y = { won: 10, open: 15 }
const STARS = { x: 5, y: 28, pitch: 12, count: 3 }
const LOCK = { x: 11, y: 11 }
const MARK = { x: -4, y: -3 }
const TICKET_SHADOW = { width: 40, height: 2 }
const PRESSED_DEPTH = 1
const LOCK_BLINKS = 2
const LOCK_BLINK_MS = 100

/** Every level as a parking ticket, on top of everything. Create it after the other views. */
export class LevelPanel {
  private readonly scene: Phaser.Scene
  private readonly handlers: LevelPanelHandlers
  private readonly popup: Popup
  private tiles: readonly LevelTile[] = []
  private currentId = 0
  private page = 0
  private pageShownAt = 0

  constructor(scene: Phaser.Scene, handlers: LevelPanelHandlers) {
    this.scene = scene
    this.handlers = handlers
    this.popup = new Popup(scene)
  }

  get blocksTouches(): boolean {
    return this.popup.blocksTouches
  }

  /** Starts at the page of the level being played. */
  open(layout: Layout, tiles: readonly LevelTile[], currentId: number): void {
    this.tiles = tiles
    this.currentId = currentId
    this.popup.open()
    this.showPage(layout, Math.floor(tiles.findIndex(({ id }) => id === currentId) / PAGE_SIZE))
  }

  /** Draws the page the player is on again, for example after a resize. Draws nothing while the panel is closed. */
  redraw(layout: Layout): void {
    const { popup, scene, tiles, page } = this
    popup.clear()
    if (popup.openedAt === null) return

    const { top: bar, bar: bottomBar } = layout
    const barBottom = bar.y + bar.height
    const left = Math.floor(bar.x + bar.width / 2) - PANEL.width / 2
    const top = barBottom + Math.floor((bottomBar.y - barBottom - PANEL.height) / 2)

    const panel = scene.add.graphics()
    drawPanel(panel, { x: left, y: top, ...PANEL })
    const won = tiles.filter(({ state }) => state === 'won').length
    const stars = tiles.reduce((sum, tile) => sum + tile.stars, 0)
    popup.content.add([
      panel,
      this.addPicture(left + GUARD.x, top + GUARD.y, guideFrame('talk')),
      addText(scene, left + TITLE.x, top + TITLE.y, TEXT.levels, { bold: true }),
      addText(scene, left + PASSED.x, top + PASSED.y, TEXT.passed(won, tiles.length)),
      this.addPicture(left + TOTAL.starX, top + TOTAL.starY, smallStarFrame(true)),
      addText(scene, left + TOTAL.textX, top + TOTAL.textY, String(stars)),
    ])

    const first = page * PAGE_SIZE
    tiles.slice(first, first + PAGE_SIZE).forEach((tile, index) => {
      const x = left + GRID.x + index % GRID.cols * GRID.pitchX
      const y = top + GRID.y + Math.floor(index / GRID.cols) * GRID.pitchY
      this.addTicket(panel, tile, x, y)
    })
    this.addButtons(layout, left, top + BUTTONS_Y)
  }

  private showPage(layout: Layout, page: number): void {
    this.page = page
    this.pageShownAt = performance.now()
    this.redraw(layout)
  }

  private addButtons(layout: Layout, left: number, y: number): void {
    const { popup, page } = this
    const { onExportLog } = this.handlers
    const add = (
      x: number, face: string | Phaser.GameObjects.Image, size: { width: number; height: number }, look: ButtonLook,
      onTap: () => void,
    ) => popup.content.add(
      createButton(this.scene, face, size, this.unlessTooEarly(onTap), look).setPosition(left + x, y),
    )
    const addArrow = (x: number, icon: 'prev' | 'next', target: number) =>
      add(x, this.scene.add.image(0, 0, 'sprites', iconFrame(icon)), ARROW, 'icon', () => this.showPage(layout, target))

    if (page > 0) addArrow(ARROW.prevX, 'prev', page - 1)
    if ((page + 1) * PAGE_SIZE < this.tiles.length) addArrow(ARROW.nextX, 'next', page + 1)
    add(onExportLog ? NARROW.closeX : CLOSE.x, TEXT.close, onExportLog ? NARROW : CLOSE, 'quiet', () => popup.close())
    if (onExportLog) add(NARROW.exportX, TEXT.exportLog, NARROW, 'quiet', onExportLog)
  }

  /** A ticket around `x`, `y`. Its shadow goes on `panel`: it stays there when the ticket sinks under a finger. */
  private addTicket(panel: Phaser.GameObjects.Graphics, { id, state, stars }: LevelTile, x: number, y: number): void {
    const { scene } = this
    const { content } = this.popup
    const left = x + TICKET_CORNER.x
    const top = y + TICKET_CORNER.y
    panel.fillStyle(COLORS.panelShade).fillRect(
      x - TICKET_SHADOW.width / 2, top + TICKET.height, TICKET_SHADOW.width, TICKET_SHADOW.height,
    )

    // All directly in `content`, so that `clear` finds the padlock while it blinks.
    const parts: (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] = [
      this.addPicture(left, top, ticketFrame(state)),
    ]
    let onTap = () => {
      this.popup.close()
      this.handlers.onPick(id)
    }
    if (state === 'locked') {
      const lock = this.addPicture(left + LOCK.x, top + LOCK.y, LOCK_FRAME)
      parts.push(lock)
      onTap = () => {
        if (!scene.tweens.isTweening(lock)) blink(scene, lock, LOCK_BLINKS, LOCK_BLINK_MS)
      }
    } else {
      const number = addText(scene, 0, top + NUMBER_Y[state], String(id), { bold: true, color: COLORS.line })
      number.x = x - Math.floor(number.width / 2)
      parts.push(number)
    }
    if (state === 'won') {
      for (let i = 0; i < STARS.count; i++) {
        parts.push(this.addPicture(left + STARS.x + i * STARS.pitch, top + STARS.y, smallStarFrame(i < stars)))
      }
    }
    if (id === this.currentId) {
      parts.push(this.addPicture(left + MARK.x, top + MARK.y, TICKET_MARK_FRAME))
    }

    let depth = 0
    const onPress = (isPressed: boolean) => {
      const sunk = isPressed ? PRESSED_DEPTH : 0
      for (const part of parts) part.y += sunk - depth
      depth = sunk
    }
    const touch = createTouchZone(scene, TICKET, y, { onPress, onTap: this.unlessTooEarly(onTap) }).setX(x)
    content.add([...parts, touch])
  }

  private addPicture(x: number, y: number, frame: string): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, 'sprites', frame).setOrigin(0)
  }

  /** A double tap on an arrow must not pick a level or close the page that comes up under it. */
  private unlessTooEarly(onTap: () => void): (downTime: number) => void {
    const { pageShownAt } = this
    return (downTime) => {
      if (isIntended(downTime, pageShownAt, PANEL_GUARD_MS)) onTap()
    }
  }
}
