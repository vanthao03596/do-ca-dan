import Phaser from 'phaser'
import type { TapOutcome } from '../rules/tap.ts'
import type { Car, Cell, Dir, GameState } from '../rules/types.ts'
import { cellCenter } from './layout.ts'
import type { Layout } from './layout.ts'
import { ALERT_COLOR, drawSymbol, OBSTACLE_COLOR, PALETTE, YARD_COLOR } from './palette.ts'

const ARROW_ANGLE: Record<Dir, number> = { '>': 0, 'v': Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2 }

/** How much of its cell a car or an obstacle fills. */
export const BODY_SIZE = 0.84
const PRESSED_SCALE = 0.86
const GHOST_ALPHA = 0.6

/** The yard: ground, obstacles and the cars still parked in it. */
export class BoardView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  private readonly cars = new Map<number, Phaser.GameObjects.Container>()
  private layout!: Layout
  private readonly pressed = new Set<number>()
  private preview: Phaser.GameObjects.Container | null = null
  private hand: Phaser.GameObjects.Graphics | null = null

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  /** Throws away everything drawn or moving and draws `state` again. Pressed cars still look pressed. */
  render(state: GameState, layout: Layout): void {
    this.scene.tweens.killTweensOf(this.root.list)
    this.root.removeAll(true)
    this.cars.clear()
    this.preview = null
    this.hand = null
    this.layout = layout

    this.root.add(this.createGround(state, layout))
    for (const car of state.cars) {
      const { x, y } = cellCenter(layout, car)
      const view = createCar(this.scene, car, x, y, layout.cell)
      this.cars.set(car.id, view)
      this.root.add(view)
    }
    for (const id of this.pressed) this.car(id)?.setScale(PRESSED_SCALE)
  }

  car(id: number): Phaser.GameObjects.Container | undefined {
    return this.cars.get(id)
  }

  /**
   * The car drawn at this point right now, even in the middle of an animation. The whole cell takes the touch.
   * A car driving over others is drawn on top, but must not steal a tap meant for the parked car below.
   */
  carAt(x: number, y: number): number | null {
    const reach = this.layout.cell / 2
    const under = [...this.cars].filter(
      ([, view]) => Math.abs(x - view.x) <= reach && Math.abs(y - view.y) <= reach,
    )
    under.sort(([, a], [, b]) => this.root.getIndex(a) - this.root.getIndex(b))
    return under[0]?.[0] ?? null
  }

  setPressed(carId: number, isPressed: boolean): void {
    if (isPressed) this.pressed.add(carId)
    else this.pressed.delete(carId)
    this.car(carId)?.setScale(isPressed ? PRESSED_SCALE : 1)
  }

  /**
   * Shows what a tap would do. `state` must be the one drawn now.
   * Cars that would topple are hidden until the preview ends: an outline marks the old cell, a ghost the new one.
   */
  showPreview(outcome: TapOutcome, state: GameState): void {
    this.clearPreview()
    const car = state.cars.find((c) => c.id === outcome.carId)
    if (!car) return

    const { cell } = this.layout
    const { x, y } = cellCenter(this.layout, car)
    // From the nose of the car to outside the yard, or to whatever is in the way.
    const from = forward(car.dir, (BODY_SIZE / 2) * cell)
    const length = outcome.path.length + 1 - (outcome.kind === 'exit' ? 0 : BODY_SIZE / 2)
    const to = forward(car.dir, length * cell)
    const trail = this.scene.add.graphics()
    trail.lineStyle(cell * 0.2, 0xffffff, 0.6).lineBetween(x + from.x, y + from.y, x + to.x, y + to.y)

    this.preview = this.scene.add.container(0, 0, trail)
    this.root.add(this.preview)
    if (outcome.kind !== 'topple') return

    const step = forward(car.dir, cell)
    const size = cell * BODY_SIZE
    // Added first, so that every outline is below every ghost.
    const outlines = this.scene.add.graphics().lineStyle(3, 0x9ca3af)
    this.preview.add(outlines)
    for (const toppled of state.cars.filter((c) => outcome.toppled.includes(c.id))) {
      const spot = cellCenter(this.layout, toppled)
      outlines.strokeRoundedRect(spot.x - size / 2, spot.y - size / 2, size, size, size * 0.2)
      this.car(toppled.id)?.setVisible(false)
      const ghost = createCar(this.scene, toppled, spot.x + step.x, spot.y + step.y, cell)
      this.preview.add(ghost.setAlpha(GHOST_ALPHA))
    }
  }

  clearPreview(): void {
    if (!this.preview) return
    this.preview.destroy()
    this.preview = null
    for (const view of this.cars.values()) view.setVisible(true)
  }

  /** Outlines every car still in the yard. Lasts until the next `render`. */
  highlightCars(): void {
    const size = this.layout.cell * 0.92
    const marks = this.scene.add.graphics().lineStyle(6, ALERT_COLOR)
    for (const { x, y } of this.cars.values()) {
      marks.strokeRoundedRect(x - size / 2, y - size / 2, size, size, size * 0.2)
    }
    this.root.add(marks)
  }

  /**
   * Points at what stopped a car: an outline around the cell, or a bar on the edge of the yard if it lies outside.
   * Lasts until it ends or the next `render`.
   */
  flashBlocker(blocker: Cell): void {
    const { board, cell } = this.layout
    const { x, y } = cellCenter(this.layout, blocker)
    const edgeX = Phaser.Math.Clamp(x, board.x, board.x + board.width)
    const edgeY = Phaser.Math.Clamp(y, board.y, board.y + board.height)
    const size = cell * 0.92
    const mark = this.scene.add.graphics()
    if (edgeX === x && edgeY === y) {
      mark.lineStyle(6, ALERT_COLOR).strokeRoundedRect(x - size / 2, y - size / 2, size, size, size * 0.2)
    } else {
      const width = edgeX === x ? size : cell * 0.14
      const height = edgeY === y ? size : cell * 0.14
      mark.fillStyle(ALERT_COLOR).fillRect(edgeX - width / 2, edgeY - height / 2, width, height)
    }
    this.root.add(mark)
    this.scene.tweens.add({
      targets: mark, alpha: 0.2, duration: 120, yoyo: true, repeat: 2, onComplete: () => mark.destroy(),
    })
  }

  /** Points a bobbing hand at a car, or removes it. Any `render` removes it too. Touches pass through it. */
  showHand(carId: number | null): void {
    if (this.hand) this.scene.tweens.killTweensOf(this.hand)
    this.hand?.destroy()
    this.hand = null
    const car = carId === null ? undefined : this.car(carId)
    if (!car) return

    const { cell } = this.layout
    // From below, unless that would cover another car.
    const side = this.carAt(car.x, car.y + cell) === null ? 1 : -1
    // The fingertip never gets closer than the edge of the car, so the symbol and the arrow stay clear.
    const y = car.y + side * (BODY_SIZE / 2) * cell
    this.hand = createHand(this.scene, car.x, y, cell).setRotation(side === 1 ? 0 : Math.PI)
    this.root.add(this.hand)
    this.scene.tweens.add({
      targets: this.hand, y: y + side * 0.14 * cell, duration: 450, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
    })
  }

  private createGround(state: GameState, layout: Layout): Phaser.GameObjects.Graphics {
    const { board, cell } = layout
    const ground = this.scene.add.graphics()
    ground.fillStyle(YARD_COLOR).fillRoundedRect(board.x, board.y, board.width, board.height, cell * 0.16)

    const size = cell * BODY_SIZE
    ground.fillStyle(OBSTACLE_COLOR)
    for (const obstacle of state.obstacles) {
      const { x, y } = cellCenter(layout, obstacle)
      ground.fillRect(x - size / 2, y - size / 2, size, size)
    }
    return ground
  }
}

/** The offset of a point `distance` ahead of a car facing `dir`. */
export function forward(dir: Dir, distance: number): Phaser.Math.Vector2 {
  return new Phaser.Math.Vector2().setToPolar(ARROW_ANGLE[dir], distance)
}

/** Draws a car centred on (x, y) for a cell of the given size. */
export function createCar(
  scene: Phaser.Scene, car: Car, x: number, y: number, cell: number,
): Phaser.GameObjects.Container {
  const size = cell * BODY_SIZE
  const body = scene.add.graphics()
  body.fillStyle(PALETTE[car.color].fill).fillRoundedRect(-size / 2, -size / 2, size, size, size * 0.2)
  drawSymbol(body, car.color, 0, 0, size * 0.42)

  const arrow = scene.add.graphics()
  arrow.fillStyle(0xffffff).fillTriangle(size * 0.46, 0, size * 0.3, -size * 0.2, size * 0.3, size * 0.2)
  arrow.setRotation(ARROW_ANGLE[car.dir])
  return scene.add.container(x, y, [body, arrow])
}

/** Draws a hand below (x, y), with its index finger pointing up at that point. */
function createHand(scene: Phaser.Scene, x: number, y: number, cell: number): Phaser.GameObjects.Graphics {
  const hand = scene.add.graphics({ x, y })
  const line = cell * 0.03
  // Left, top, width and height in cells: index finger, three folded fingers, thumb, palm.
  const parts = [
    [-0.09, 0, 0.18, 0.55], [0.07, 0.27, 0.15, 0.3], [0.2, 0.3, 0.14, 0.3], [0.32, 0.34, 0.12, 0.26],
    [-0.25, 0.38, 0.15, 0.3], [-0.2, 0.45, 0.64, 0.33],
  ]
  const draw = (color: number, grow: number) => {
    hand.fillStyle(color)
    for (const [left, top, width, height] of parts) {
      const w = width * cell + 2 * grow
      const h = height * cell + 2 * grow
      hand.fillRoundedRect(left * cell - grow, top * cell - grow, w, h, Math.min(w, h, cell * 0.24) / 2)
    }
  }
  // The dark outline first, moved down by its own width so that it does not touch the car.
  hand.translateCanvas(0, line)
  draw(0x14181f, line)
  draw(0xffffff, 0)
  hand.lineStyle(line, 0x14181f)
  for (const left of [0.08, 0.21, 0.33]) hand.lineBetween(left * cell, 0.38 * cell, left * cell, 0.54 * cell)
  return hand
}
