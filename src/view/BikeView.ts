import Phaser from 'phaser'
import type { Color, Dir } from '../rules/types.ts'
import { drawShadow } from './draw.ts'
import type { Ground } from './draw.ts'
import { bikeFrame, customerFrame, MARK_FRAME } from './frames.ts'
import type { BikePose } from './frames.ts'

/** From nose to tail seen from the side, without the headlight beam. */
export const BIKE_LENGTH = 44

const FRAME_SIZE = 64
/** The top left of a sitting customer inside the frame of a bike that faces right. */
const RIDER = { x: 20, y: 3 }
const PRESSED_DEPTH = 2
/** By how the bike stands; `y` is from its middle down to that of the shadow. */
const SHADOW = { across: { width: 44, y: 20 }, along: { width: 28, y: 21 } }
const LEAN_POSES: readonly BikePose[] = ['stand', 'tilt', 'lie']

/** Between the centres of a bike facing `dir` and one that stands across its way, when their bodies touch. */
export function touchDistance(dir: Dir): number {
  // Half the length of the first plus half the width, as drawn, of the second.
  return dir === '<' || dir === '>' ? 22 + 13 : 19 + 18
}

/** A bike centred on its own position, with its customer once `seat` was called. */
export class BikeView extends Phaser.GameObjects.Container {
  /** The direction the bike is knocked in. Set it before `lean` changes. */
  push: Dir = '>'
  private readonly color: Color
  private dir: Dir
  private leanValue = 0
  private ground: Ground | null = null
  private readonly shadow: Phaser.GameObjects.Graphics
  private readonly mark: Phaser.GameObjects.Image
  private readonly bike: Phaser.GameObjects.Image
  /** Everything that sinks under a finger. */
  private readonly sinking: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene, { color, dir }: { color: Color; dir: Dir }, x: number, y: number) {
    super(scene, x, y)
    this.color = color
    this.dir = dir
    this.shadow = scene.add.graphics()
    this.mark = scene.add.image(0, 0, 'sprites', MARK_FRAME).setVisible(false)
    this.bike = scene.add.image(0, 0, 'sprites', bikeFrame(color, dir))
    this.sinking = scene.add.container(0, 0, this.bike)
    this.add([this.shadow, this.mark, this.sinking])
    scene.add.existing(this)
  }

  /** 0 stands, 1 leans, 2 lies. Rounded to a frame, so a tween can go through all three. */
  get lean(): number {
    return this.leanValue
  }

  set lean(value: number) {
    this.leanValue = value
    this.updateFrame()
    this.updateShadow()
  }

  setDir(dir: Dir): this {
    this.dir = dir
    this.updateFrame()
    this.updateShadow()
    return this
  }

  /** What the bike stands on, for the colour of its shadow. Null while it moves: no shadow. */
  setGround(ground: Ground | null): this {
    this.ground = ground
    this.updateShadow()
    return this
  }

  /** The top middle of a customer who sits on the bike, once it faces right. */
  get riderTop(): { x: number; y: number } {
    return { x: this.x, y: this.y + RIDER.y - FRAME_SIZE / 2 }
  }

  setPressed(isPressed: boolean): this {
    this.sinking.y = isPressed ? PRESSED_DEPTH : 0
    this.mark.setVisible(isPressed)
    return this
  }

  /** Puts a customer on the bike and turns it to the right, the only direction with a sitting picture. */
  seat(customer: Color): this {
    const left = RIDER.x - FRAME_SIZE / 2
    const top = RIDER.y - FRAME_SIZE / 2
    this.sinking.add(this.scene.add.image(left, top, 'sprites', customerFrame(customer, 'sit')).setOrigin(0))
    return this.setDir('>')
  }

  /** A bike that is falling over has none either. */
  private updateShadow(): void {
    this.shadow.clear()
    if (!this.ground || this.leanValue !== 0) return
    const { width, y } = this.dir === '<' || this.dir === '>' ? SHADOW.across : SHADOW.along
    drawShadow(this.shadow, 0, y, width, this.ground)
  }

  private updateFrame(): void {
    const pose = LEAN_POSES[Phaser.Math.Clamp(Math.round(this.leanValue), 0, 2)]
    this.bike.setFrame(bikeFrame(this.color, this.dir, pose, this.push))
  }
}
