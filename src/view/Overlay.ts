import Phaser from 'phaser'
import { addText, BOXES, drawBox } from './draw.ts'
import { iconFrame } from './frames.ts'
import { createButton } from './HudView.ts'
import { isIntended, PANEL_GUARD_MS } from './input.ts'
import type { Rect } from './layout.ts'

const WIDTH = 320
const PADDING = 10
/** The drawn edge at the top and at the bottom. */
const EDGE = 3
const LINE_HEIGHT = 18
const STAR = { size: 24, gap: 4, count: 3 }
/** At least 44 high; a touch area must not be smaller. */
const BUTTON = { height: 44, maxWidth: 160, gap: 8 }
/** Space above the title, the detail and the buttons, and below the buttons: as much as the area allows. */
const SPACE = { count: 4, min: 2, max: 8 }

/** The result panel. Create it after the other views, so that it is drawn above them. */
export class Overlay {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  /** Null while there is no panel. */
  private shownAt: number | null = null

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  /**
   * Draws the panel in the middle of `area`, or draws it again there after a resize.
   * With two lines of detail it needs 112 pixels, exactly what is free above the yard.
   * The first button stands out. All of them ignore fingers that went down before the player could read the panel.
   */
  show({ area, title, detail, stars, buttons }: {
    area: Rect
    title: string
    detail?: string
    stars?: 1 | 2 | 3
    buttons: { label: string; onTap: () => void }[]
  }): void {
    // Drawn again, it is still the panel the player has been looking at.
    const shownAt = this.shownAt ?? performance.now()
    this.hide()
    this.shownAt = shownAt
    const innerWidth = WIDTH - 2 * PADDING
    const centerX = Math.floor(area.x + area.width / 2)

    const titleText = addText(this.scene, 0, 0, title, { bold: true })
    const detailText = addText(this.scene, 0, 0, detail ?? '', { maxWidth: innerWidth }).setCenterAlign()
    const detailLines = detail ? detailText.getTextBounds().wrappedText.split('\n').length : 0
    const detailHeight = stars ? STAR.size : detailLines * LINE_HEIGHT

    const content = 2 * EDGE + LINE_HEIGHT + detailHeight + BUTTON.height
    const space = Phaser.Math.Clamp(Math.floor((area.height - content) / SPACE.count), SPACE.min, SPACE.max)
    const height = content + SPACE.count * space
    const top = Math.max(area.y, Math.floor(area.y + (area.height - height) / 2))

    const titleY = top + EDGE + space
    const detailY = titleY + LINE_HEIGHT + space
    titleText.setPosition(centerX - Math.floor(titleText.width / 2), titleY)
    detailText.setPosition(centerX - Math.floor(detailText.width / 2), detailY)
    const panel = this.scene.add.graphics()
    drawBox(panel, { x: centerX - WIDTH / 2, y: top, width: WIDTH, height }, BOXES.panel)
    this.root.add([panel, titleText, detailText])
    if (stars) this.root.add(this.createStars(stars, centerX, detailY))

    const buttonWidth = Math.min(
      (innerWidth - BUTTON.gap * (buttons.length - 1)) / buttons.length, BUTTON.maxWidth,
    )
    const rowWidth = buttons.length * (buttonWidth + BUTTON.gap) - BUTTON.gap
    buttons.forEach(({ label, onTap }, index) => {
      const button = createButton(this.scene, label, { width: buttonWidth, height: BUTTON.height }, (downTime) => {
        if (isIntended(downTime, shownAt, PANEL_GUARD_MS)) onTap()
      }, index === 0)
      this.root.add(button.setPosition(
        centerX - rowWidth / 2 + buttonWidth / 2 + index * (buttonWidth + BUTTON.gap),
        top + height - EDGE - space - BUTTON.height / 2,
      ))
    })
  }

  hide(): void {
    this.root.removeAll(true)
    this.shownAt = null
  }

  private createStars(earned: number, centerX: number, y: number): Phaser.GameObjects.Image[] {
    const { size, gap, count } = STAR
    const left = centerX - (count * (size + gap) - gap) / 2
    return Array.from({ length: count }, (_, i) => this.scene.add.image(
      left + i * (size + gap), y, 'sprites', iconFrame(i < earned ? 'star-on' : 'star-off'),
    ).setOrigin(0))
  }
}
