import Phaser from 'phaser'
import type { TapOutcome } from '../rules/tap.ts'
import type { Cell, Dir, GameState } from '../rules/types.ts'
import { BIKE_LENGTH, BikeView } from './BikeView.ts'
import { blink, COLORS, drawJoints, drawShadow, JOINTS, SHADES } from './draw.ts'
import { ALERT_MARK_FRAME, bikeFrame, HAND_FRAME, MARK_FRAME, obstacleFrame, REACTION_FRAMES } from './frames.ts'
import type { ObstacleFrame } from './frames.ts'
import { GROUND_Y, slabAt } from './ground.ts'
import { cellCenter, edgeBar, trailSquares } from './layout.ts'
import type { Layout } from './layout.ts'

const ARROW_ANGLE: Record<Dir, number> = { '>': 0, 'v': Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2 }

/** The kerb around the yard throws it on the slabs along the top and the left. */
const KERB_SHADE = 2
/** As wide as the base of each picture. */
const OBSTACLE_SHADOW: Record<ObstacleFrame, number> = { 'obstacle-cart': 40, 'obstacle-dog': 44, 'obstacle-stump': 44 }
const GUARD_SHADOW = { width: 20, height: 5 }
/** The column of the fingertip in the picture of the hand. */
const FINGERTIP_X = 8
const HAND_BOB = 4
const REACTION_HOP = 2
const REACTION_HOPS = 3
const REACTION_MS = 900
const FLASHES = 3
const FLASH_MS = 100

/** The yard: ground, obstacles and the cars still parked in it. */
export class BoardView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  private readonly cars = new Map<number, BikeView>()
  private layout!: Layout
  private readonly pressed = new Set<number>()
  private preview: Phaser.GameObjects.Container | null = null
  private hand: Phaser.GameObjects.Image | null = null
  /** The parking guard above his shadow. Empty while he is not there. */
  private guard: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Image)[] = []
  private lastReaction = ''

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
    this.guard = []
    this.layout = layout

    this.root.add(this.createGround(state, layout))
    for (const obstacle of state.obstacles) {
      const { x, y } = cellCenter(layout, obstacle)
      this.root.add(this.scene.add.image(x, y, 'sprites', obstacleFrame(obstacle)))
    }
    for (const car of state.cars) {
      const { x, y } = cellCenter(layout, car)
      const view = new BikeView(this.scene, car, x, y).setGround('yard')
      this.cars.set(car.id, view)
      this.root.add(view)
    }
    for (const id of this.pressed) this.car(id)?.setPressed(true)
  }

  car(id: number): BikeView | undefined {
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
    this.car(carId)?.setPressed(isPressed)
  }

  /**
   * Shows what a tap would do. `state` must be the one drawn now.
   * Cars that would topple are hidden until the preview ends: corners mark the old cell, a ghost the new one.
   */
  showPreview(outcome: TapOutcome, state: GameState): void {
    this.clearPreview()
    const car = state.cars.find((c) => c.id === outcome.carId)
    if (!car) return

    const { cell } = this.layout
    const { x, y } = cellCenter(this.layout, car)
    const ahead = (distance: number) => {
      const offset = forward(car.dir, distance)
      return { x: Math.round(x + offset.x), y: Math.round(y + offset.y) }
    }
    // From the nose of the car to outside the yard, or to whatever is in the way.
    const length = (outcome.path.length + 1) * cell - (outcome.kind === 'exit' ? 0 : BIKE_LENGTH / 2)
    const trail = this.scene.add.graphics().fillStyle(COLORS.cream)
    for (const square of trailSquares(ahead(BIKE_LENGTH / 2), ahead(length))) {
      trail.fillRect(square.x, square.y, square.width, square.height)
    }

    this.preview = this.scene.add.container(0, 0, trail)
    this.root.add(this.preview)
    if (outcome.kind !== 'topple') return

    const step = forward(car.dir, cell)
    const toppled = state.cars.filter((c) => outcome.toppled.includes(c.id))
    const spots = toppled.map((c) => cellCenter(this.layout, c))
    // Added first, so that every mark is below every ghost.
    this.preview.add(spots.map((spot) => this.scene.add.image(spot.x, spot.y, 'sprites', MARK_FRAME)))
    this.preview.add(toppled.map(({ color, dir }, i) => this.scene.add.image(
      Math.round(spots[i].x + step.x), Math.round(spots[i].y + step.y), 'sprites', bikeFrame(color, dir, 'ghost'),
    )))
    for (const { id } of toppled) this.car(id)?.setVisible(false)
  }

  clearPreview(): void {
    if (!this.preview) return
    this.preview.destroy()
    this.preview = null
    for (const view of this.cars.values()) view.setVisible(true)
  }

  /** Marks every car still in the yard. Lasts until the next `render`. */
  highlightCars(): void {
    this.root.add([...this.cars.values()].map(({ x, y }) => this.createAlertMark(x, y)))
  }

  /**
   * Points at what stopped a car: corners around the cell, or a bar on the edge of the yard if it lies outside.
   * Lasts until it ends or the next `render`.
   */
  flashBlocker(blocker: Cell): void {
    const bar = edgeBar(this.layout, blocker)
    const { x, y } = cellCenter(this.layout, blocker)
    const mark = bar
      ? this.scene.add.graphics().fillStyle(COLORS.alert).fillRect(bar.x, bar.y, bar.width, bar.height)
      : this.createAlertMark(x, y)
    this.root.add(mark)
    blink(this.scene, mark, FLASHES, FLASH_MS, () => mark.destroy())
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
    // The fingertip never gets closer than the end of the car, so the symbol stays clear.
    const y = car.y + side * (BIKE_LENGTH / 2)
    this.hand = this.scene.add.image(car.x, y, 'sprites', HAND_FRAME).setFlipY(side === -1)
    this.hand.setDisplayOrigin(FINGERTIP_X, side === 1 ? 0 : this.hand.height)
    this.root.add(this.hand)
    for (const part of this.guard) this.root.bringToTop(part)
    this.scene.tweens.add({
      targets: this.hand, y: y + side * HAND_BOB, duration: 450, ease: 'Sine.easeInOut', yoyo: true, repeat: -1,
    })
  }

  /**
   * The parking guard despairs in an empty cell for a moment, never twice in a row in the same way.
   * Call it after `render`; the next one removes him. Touches pass through him.
   */
  showReaction(cell: Cell): void {
    const frame = Phaser.Utils.Array.GetRandom(REACTION_FRAMES.filter((name) => name !== this.lastReaction))
    this.lastReaction = frame
    const { x, y } = cellCenter(this.layout, cell)
    const feet = y + GROUND_Y
    // Not part of him: it stays on the ground while he hops.
    const shadow = this.scene.add.graphics()
    drawShadow(shadow, x, feet - 1, GUARD_SHADOW.width, 'yard', GUARD_SHADOW.height)
    const guard = this.scene.add.image(x, feet, 'sprites', frame).setOrigin(0.5, 1)
    this.guard = [shadow, guard]
    this.root.add(this.guard)
    this.scene.tweens.add({
      targets: guard, y: feet - REACTION_HOP, duration: REACTION_MS / REACTION_HOPS / 2, ease: 'Quad.easeOut',
      yoyo: true, repeat: REACTION_HOPS - 1,
      onComplete: () => {
        shadow.destroy()
        guard.destroy()
        this.guard = []
      },
    })
  }

  private createAlertMark(x: number, y: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, 'sprites', ALERT_MARK_FRAME)
  }

  /** One slab per cell, cut to its size. The joints come on top: a cut slab has lost its own edge. */
  private createGround({ rows, cols, obstacles }: GameState, layout: Layout): Phaser.GameObjects.Container {
    const { board, cell } = layout
    const ground = this.scene.add.container()
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const slab = this.scene.add.image(board.x + col * cell, board.y + row * cell, 'sprites', slabAt(row, col, true))
        ground.add(slab.setOrigin(0).setCrop(0, 0, cell, cell))
      }
    }
    const edges = this.scene.add.graphics()
    drawJoints(edges, board, layout, JOINTS.inside)
    edges.fillStyle(SHADES.yard)
    edges.fillRect(board.x, board.y, board.width, KERB_SHADE).fillRect(board.x, board.y, KERB_SHADE, board.height)
    for (const obstacle of obstacles) {
      const { x, y } = cellCenter(layout, obstacle)
      drawShadow(edges, x, y + GROUND_Y, OBSTACLE_SHADOW[obstacleFrame(obstacle)], 'yard')
    }
    return ground.add(edges)
  }
}

/** The offset of a point `distance` ahead of a car facing `dir`. */
export function forward(dir: Dir, distance: number): Phaser.Math.Vector2 {
  return new Phaser.Math.Vector2().setToPolar(ARROW_ANGLE[dir], distance)
}
