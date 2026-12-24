import Phaser from 'phaser'
import levelData from '../levels/levels.json'
import { parseLevels } from '../rules/level.ts'
import { createDeferQueue } from '../session/deferQueue.ts'
import { createEventLog } from '../session/eventLog.ts'
import { GameSession } from '../session/GameSession.ts'
import { loadVisit, saveVisit } from '../session/visit.ts'
import { animateOutcome } from '../view/animateOutcome.ts'
import { BoardView } from '../view/BoardView.ts'
import { HudView } from '../view/HudView.ts'
import { carAtRelease, HOLD_MS, parseStartParams, releaseAction } from '../view/input.ts'
import { computeLayout } from '../view/layout.ts'
import type { Layout } from '../view/layout.ts'
import { lossMessage } from '../view/messages.ts'
import { Overlay } from '../view/Overlay.ts'

/** Long enough for a tap to show on screen before the solver runs. */
const DEFER_MS = 250
const LOG_FILE = 'do-ca-dan-log.json'
/** Browsers may still read the file for a while after the click, for example while they ask the player. */
const EXPORT_URL_MS = 60_000

const { config, levels } = parseLevels(levelData)
const { search } = window.location
const { levelIndex: startLevelIndex, showLog, player } = parseStartParams(search, levels.length)
// Lasts as long as the tab, so that a reload goes on where the player was.
const visitStorage = openStorage('sessionStorage')
const start = loadVisit(visitStorage, search, levels.length)
  ?? { session: createSessionId(), levelIndex: startLevelIndex, attempt: 1 }

// One log and one queue for the page: a scene restart must neither lose nor repeat events.
const log = createEventLog(openStorage('localStorage'), { session: start.session, player }, Date.now)
const deferred = createDeferQueue(DEFER_MS)
window.addEventListener('pagehide', () => deferred.flush())
// Android can end a hidden tab without `pagehide`.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') deferred.flush()
})

export class Game extends Phaser.Scene {
  private session!: GameSession
  private board!: BoardView
  private hud!: HudView
  private overlay!: Overlay
  private levelIndex!: number
  private attempt!: number
  private layout!: Layout
  private drawnSize = { width: 0, height: 0 }
  private isAnimating = false
  /** Only the id: the view of the car can be destroyed and drawn again under the finger. */
  private press: { carId: number; pointerId: number; downTime: number; isPreviewing: boolean } | null = null

  constructor() {
    super('Game')
  }

  create() {
    this.hud = new HudView(this, {
      onRestart: () => this.restart(),
      onExportLog: showLog ? exportLog : null,
    })
    // Above the HUD, so that a car stays visible while it drives to its slot.
    this.board = new BoardView(this)
    this.overlay = new Overlay(this)
    this.startLevel(start.levelIndex, start.attempt)

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this)
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this)
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this)
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this)
    })
  }

  /** Drops everything of the game before it, at any moment. */
  private startLevel(levelIndex: number, attempt: number): void {
    this.levelIndex = levelIndex
    this.attempt = attempt
    this.session = new GameSession(levels[levelIndex], config, attempt, {
      emit: log.append,
      now: Date.now,
      defer: deferred.defer,
    })
    saveVisit(visitStorage, search, { session: start.session, levelIndex, attempt })
    this.dropPress()
    this.overlay.hide()
    this.renderState()
    this.onSettled()
  }

  private restart(): void {
    this.session.logRestart()
    this.startLevel(this.levelIndex, this.attempt + 1)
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

  /**
   * Runs when the latest state has just been drawn and nothing moves: once after the last animation,
   * after a resize and at the start of a level. A newer tap replaces the wait.
   */
  private onSettled(): void {
    this.isAnimating = false
    this.board.showHand(this.session.guideCarId)
    this.showResult()
  }

  /** The panel stays clear of whatever caused the loss, which gets a red outline. */
  private showResult(): void {
    const { status, stars } = this.session
    if (status.kind === 'playing') return

    const { slots, bar } = this.layout
    const slotsBottom = slots.y + slots.height
    const top = { ...slots, y: 0, height: slotsBottom }
    const yard = { ...slots, y: slotsBottom, height: bar.y - slotsBottom }
    const restart = { label: 'Chơi lại', onTap: () => this.restart() }

    if (status.kind === 'lost') {
      const isStuck = status.reason === 'stuck'
      if (isStuck) this.board.highlightCars()
      else this.hud.highlightSlots()
      this.overlay.show({
        area: isStuck ? top : yard,
        title: 'Thua rồi',
        detail: lossMessage(status.reason, config),
        buttons: [restart],
      })
      return
    }

    const isLastLevel = this.levelIndex === levels.length - 1
    this.overlay.show({
      area: yard,
      title: isLastLevel ? 'Hết màn rồi!' : `Qua màn ${levels[this.levelIndex].id}`,
      detail: '★'.repeat(stars ?? 0).padEnd(3, '☆'),
      buttons: isLastLevel
        ? [{ label: 'Chơi lại từ màn 1', onTap: () => this.startLevel(0, 1) }]
        : [{ label: 'Màn tiếp', onTap: () => this.startLevel(this.levelIndex + 1, 1) }, restart],
    })
  }

  private onResize(): void {
    const { width, height } = this.scale
    // The event also fires when the size stays the same.
    if (width === this.drawnSize.width && height === this.drawnSize.height) return

    this.dropPress()
    this.renderState()
    // Drawing stopped any animation, so its `onDone` will not come. It also removed the hand and the highlight.
    this.onSettled()
  }

  private renderState(): void {
    const { state } = this.session
    const { width, height } = this.scale
    this.drawnSize = { width, height }
    this.layout = computeLayout(width, height, state.rows, state.cols)
    this.board.render(state, this.layout)
    this.hud.render(state, this.layout, levels[this.levelIndex].id)
  }
}

/** Needs neither the clipboard nor sharing: both are missing on plain HTTP, which phone tests use. */
function exportLog(): void {
  // Events of the last taps may still be waiting.
  deferred.flush()
  const url = URL.createObjectURL(new Blob([log.toJson()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = LOG_FILE
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), EXPORT_URL_MS)
}

/** Null when the browser blocks storage: even reading the property can throw. */
function openStorage(name: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[name]
  } catch {
    return null
  }
}

/** Not crypto.randomUUID: it does not exist on plain HTTP, which phone tests use. */
function createSessionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
