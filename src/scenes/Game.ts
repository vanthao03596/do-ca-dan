import Phaser from 'phaser'
import levelData from '../levels/levels.json'
import { parseLevels } from '../rules/level.ts'
import { createDeferQueue } from '../session/deferQueue.ts'
import { createEventLog } from '../session/eventLog.ts'
import { GameSession } from '../session/GameSession.ts'
import { animateOutcome } from '../view/animateOutcome.ts'
import { BoardView } from '../view/BoardView.ts'
import { HudView } from '../view/HudView.ts'
import { carAtRelease, HOLD_MS, parseStartParams, releaseAction } from '../view/input.ts'
import { computeLayout } from '../view/layout.ts'
import type { Layout } from '../view/layout.ts'

/** Long enough for a tap to show on screen before the solver runs. */
const DEFER_MS = 250

const { config, levels } = parseLevels(levelData)
const { levelIndex, showLog } = parseStartParams(window.location.search, levels.length)

// One log and one queue for the page: a scene restart must neither lose nor repeat events.
const log = createEventLog(openStorage(), createSessionId(), Date.now)
const deferred = createDeferQueue(DEFER_MS)
window.addEventListener('pagehide', () => deferred.flush())

export class Game extends Phaser.Scene {
  private session!: GameSession
  private board!: BoardView
  private hud!: HudView
  private layout!: Layout
  private drawnSize = { width: 0, height: 0 }
  private isAnimating = false
  /** Only the id: the view of the car can be destroyed and drawn again under the finger. */
  private press: { carId: number; pointerId: number; downTime: number; isPreviewing: boolean } | null = null

  constructor() {
    super('Game')
  }

  create() {
    this.session = new GameSession(levels[levelIndex], config, 1, {
      emit: log.append,
      now: Date.now,
      defer: deferred.defer,
    })
    this.isAnimating = false
    this.press = null
    this.hud = new HudView(this, {
      onRestart: () => {},
      onExportLog: showLog ? () => {} : null,
    })
    // Above the HUD, so that a car stays visible while it drives to its slot.
    this.board = new BoardView(this)
    this.renderState()

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this)
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this)
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this)
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this)
    })
  }

  /** Shows the preview once the press is long enough. It is drawn on the latest state, so animations end first. */
  update() {
    const { press } = this
    if (!press || press.isPreviewing || this.isAnimating) return
    // Pointer times come from DOM events, which use the same clock.
    if (performance.now() - press.downTime < HOLD_MS) return
    press.isPreviewing = true
    const outcome = this.session.peek(press.carId)
    if (outcome) this.board.showPreview(outcome, this.session.state)
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    this.dropPress()
    if (this.session.status.kind !== 'playing') return
    const carId = this.board.carAt(pointer.x, pointer.y)
    if (carId === null) return
    this.press = { carId, pointerId: pointer.id, downTime: pointer.downTime, isPreviewing: false }
    this.board.setPressed(carId)
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const { press } = this
    if (!press || pointer.id !== press.pointerId) return
    this.dropPress()
    // The system took the touch away, for example for a gesture: the player did not tap.
    if (pointer.wasCanceled) return

    const heldMs = pointer.upTime - press.downTime
    const movedCells = Phaser.Math.Distance.Between(pointer.downX, pointer.downY, pointer.x, pointer.y) / this.layout.cell
    const releasedOn = carAtRelease(press.carId, movedCells, this.board.carAt(pointer.x, pointer.y))
    if (releaseAction({ carId: press.carId, heldMs }, releasedOn) === 'tap') this.tapCar(press.carId)
  }

  private dropPress(): void {
    this.press = null
    this.board.clearPreview()
    this.board.setPressed(null)
  }

  private tapCar(carId: number): void {
    const result = this.session.tap(carId)
    // Nothing happened, so an animation that is running goes on.
    if (!result) return
    this.isAnimating = true
    animateOutcome(this, this.board, this.hud, result, this.layout, () => this.onSettled())
  }

  /** Runs once after the last animation, when the latest state is on screen. A newer tap replaces the wait. */
  private onSettled(): void {
    this.isAnimating = false
  }

  private onResize(): void {
    const { width, height } = this.scale
    // The event also fires when the size stays the same.
    if (width === this.drawnSize.width && height === this.drawnSize.height) return

    this.dropPress()
    this.renderState()
    // Drawing stopped the animation, so its `onDone` will not come.
    if (this.isAnimating) this.onSettled()
  }

  private renderState(): void {
    const { state } = this.session
    const { width, height } = this.scale
    this.drawnSize = { width, height }
    this.layout = computeLayout(width, height, state.rows, state.cols)
    this.board.render(state, this.layout)
    this.hud.render(state, this.layout, levels[levelIndex].id)
  }
}

/** Null when the browser blocks storage: even reading the property can throw. */
function openStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** Not crypto.randomUUID: it does not exist on plain HTTP, which phone tests use. */
function createSessionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
