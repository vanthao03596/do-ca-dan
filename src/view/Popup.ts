import Phaser from 'phaser'
import { LEVEL_GUARD_MS } from './input.ts'

/** What every panel on top of the game needs: a place to draw in, and a cover that keeps touches from the game. */
export class Popup {
  /** Everything the player sees. */
  readonly content: Phaser.GameObjects.Container
  private readonly scene: Phaser.Scene
  /**
   * Over all of the canvas and below the panel: nothing behind gets a touch while it is on. It is never drawn again,
   * because Phaser lets touches through a new one until the next frame.
   */
  private readonly cover: Phaser.GameObjects.Zone
  private shownAt: number | null = null

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.cover = scene.add.zone(0, 0, 1, 1).setOrigin(0).setInteractive()
    this.cover.input!.enabled = false
    this.content = scene.add.container()
    scene.add.container(0, 0, [this.cover, this.content])
  }

  /** Null while it is closed. */
  get openedAt(): number | null {
    return this.shownAt
  }

  /** Keeps touches from everything behind: while it is open, and for a moment after, against double taps. */
  get blocksTouches(): boolean {
    return this.cover.input!.enabled
  }

  open(): void {
    this.scene.tweens.killTweensOf(this.cover)
    this.cover.input!.enabled = true
    this.shownAt = performance.now()
  }

  /** Empties `content`, stops what moves directly in it, and fits the cover to the canvas. */
  clear(): void {
    this.scene.tweens.killTweensOf(this.content.list)
    this.content.removeAll(true)
    this.cover.setSize(this.scene.scale.width, this.scene.scale.height)
  }

  close(): void {
    this.clear()
    this.shownAt = null
    this.scene.tweens.add({
      // Stays where it is: only the time matters.
      targets: this.cover, x: 0, duration: LEVEL_GUARD_MS,
      onComplete: () => { this.cover.input!.enabled = false },
    })
  }
}
