import Phaser from 'phaser'
import { createButton, FONT } from './HudView.ts'
import type { Rect } from './layout.ts'

const MAX_WIDTH = 640
const MARGIN = 12
const PADDING = 20
const GAP = 14
/** 48 points on a 360-point screen; a touch area must be at least 44. */
const BUTTON_HEIGHT = 96
const MAX_BUTTON_WIDTH = 320

/** The result panel. Create it after the other views, so that it is drawn above them. */
export class Overlay {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  /** Replaces the panel on screen, if any. The new one stands in the middle of `area`. */
  show({ area, title, detail, buttons }: {
    area: Rect
    title: string
    detail: string
    buttons: { label: string; onTap: () => void }[]
  }): void {
    this.hide()
    const width = Math.min(area.width - 2 * MARGIN, MAX_WIDTH)
    const innerWidth = width - 2 * PADDING
    const centerX = Math.round(area.x + area.width / 2)

    const titleText = this.scene.add.text(centerX, 0, title, { ...FONT, fontSize: 48, fontStyle: 'bold' })
    const detailText = this.scene.add.text(centerX, 0, detail, {
      ...FONT, fontSize: 34, align: 'center', wordWrap: { width: innerWidth },
    })
    const height = 2 * PADDING + titleText.height + detailText.height + GAP + BUTTON_HEIGHT
    const top = Math.round(area.y + (area.height - height) / 2)
    titleText.setOrigin(0.5, 0).setY(top + PADDING)
    detailText.setOrigin(0.5, 0).setY(titleText.y + titleText.height)

    const panel = this.scene.add.graphics()
    panel.fillStyle(0x111827).fillRoundedRect(centerX - width / 2, top, width, height, 24)
    panel.lineStyle(3, 0x9ca3af).strokeRoundedRect(centerX - width / 2, top, width, height, 24)
    this.root.add([panel, titleText, detailText])

    const shownAt = performance.now()
    const buttonWidth = Math.min((innerWidth - GAP * (buttons.length - 1)) / buttons.length, MAX_BUTTON_WIDTH)
    const rowWidth = buttons.length * (buttonWidth + GAP) - GAP
    buttons.forEach(({ label, onTap }, index) => {
      const place = {
        x: centerX - rowWidth / 2 + index * (buttonWidth + GAP),
        y: top + height - PADDING - BUTTON_HEIGHT,
        width: buttonWidth,
        height: BUTTON_HEIGHT,
      }
      this.root.add(createButton(this.scene, label, place, (pointer) => {
        // A finger that was already down when the panel appeared was meant for the yard.
        if (pointer.downTime >= shownAt) onTap()
      }))
    })
  }

  hide(): void {
    this.root.removeAll(true)
  }
}
