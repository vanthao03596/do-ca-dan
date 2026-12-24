import Phaser from 'phaser'
import type { Car, Dir, GameState } from '../rules/types.ts'
import { cellCenter } from './layout.ts'
import type { Layout } from './layout.ts'
import { drawSymbol, OBSTACLE_COLOR, PALETTE, YARD_COLOR } from './palette.ts'

const ARROW_ANGLE: Record<Dir, number> = { '>': 0, 'v': Math.PI / 2, '<': Math.PI, '^': -Math.PI / 2 }

/** The yard: ground, obstacles and the cars still parked in it. */
export class BoardView {
  private readonly scene: Phaser.Scene
  private readonly root: Phaser.GameObjects.Container
  private readonly cars = new Map<number, Phaser.GameObjects.Container>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.root = scene.add.container()
  }

  /** Throws away everything drawn or moving and draws `state` again. */
  render(state: GameState, layout: Layout): void {
    this.scene.tweens.killTweensOf(this.root.list)
    this.root.removeAll(true)
    this.cars.clear()

    this.root.add(this.createGround(state, layout))
    for (const car of state.cars) {
      const { x, y } = cellCenter(layout, car)
      const view = createCar(this.scene, car, x, y, layout.cell)
      // The whole cell takes the touch, not only the drawn body.
      view.setSize(layout.cell, layout.cell).setInteractive()
      this.cars.set(car.id, view)
      this.root.add(view)
    }
  }

  car(id: number): Phaser.GameObjects.Container | undefined {
    return this.cars.get(id)
  }

  private createGround(state: GameState, layout: Layout): Phaser.GameObjects.Graphics {
    const { board, cell } = layout
    const ground = this.scene.add.graphics()
    ground.fillStyle(YARD_COLOR).fillRoundedRect(board.x, board.y, board.width, board.height, cell * 0.16)

    const size = cell * 0.84
    ground.fillStyle(OBSTACLE_COLOR)
    for (const obstacle of state.obstacles) {
      const { x, y } = cellCenter(layout, obstacle)
      ground.fillRect(x - size / 2, y - size / 2, size, size)
    }
    return ground
  }
}

/** Draws a car centred on (x, y) for a cell of the given size. */
export function createCar(
  scene: Phaser.Scene, car: Car, x: number, y: number, cell: number,
): Phaser.GameObjects.Container {
  const size = cell * 0.84
  const body = scene.add.graphics()
  body.fillStyle(PALETTE[car.color].fill).fillRoundedRect(-size / 2, -size / 2, size, size, size * 0.2)
  drawSymbol(body, car.color, 0, 0, size * 0.42)

  const arrow = scene.add.graphics()
  arrow.fillStyle(0xffffff).fillTriangle(size * 0.46, 0, size * 0.3, -size * 0.2, size * 0.3, size * 0.2)
  arrow.setRotation(ARROW_ANGLE[car.dir])
  return scene.add.container(x, y, [body, arrow])
}
