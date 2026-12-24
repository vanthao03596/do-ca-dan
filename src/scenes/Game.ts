import Phaser from 'phaser'
import pavementUrl from '../assets/pavement.png'
import planksUrl from '../assets/planks.png'
import roadUrl from '../assets/road.png'
import atlasData from '../assets/sprites.json'
import atlasUrl from '../assets/sprites.png'
import boldFontUrl from '../assets/ui-bold.png'
import boldFontDataUrl from '../assets/ui-bold.xml?url'
import fontUrl from '../assets/ui.png'
import fontDataUrl from '../assets/ui.xml?url'
import levelData from '../levels/levels.json'
import { parseLevels } from '../rules/level.ts'
import { createDeferQueue } from '../session/deferQueue.ts'
import { createEventLog } from '../session/eventLog.ts'
import { GameSession } from '../session/GameSession.ts'
import type { Hint } from '../session/GameSession.ts'
import { createProgressStore, levelTiles } from '../session/progress.ts'
import { loadSettings, saveSettings } from '../session/settings.ts'
import type { Settings } from '../session/settings.ts'
import { loadVisit, saveVisit } from '../session/visit.ts'
import { animateOutcome } from '../view/animateOutcome.ts'
import { Backdrop } from '../view/Backdrop.ts'
import { BIKE_LENGTH } from '../view/BikeView.ts'
import { BoardView } from '../view/BoardView.ts'
import { DROP_TOUCHES_EVENT } from '../view/button.ts'
import { PANEL_EDGE } from '../view/draw.ts'
import { Feedback } from '../view/Feedback.ts'
import { GuideView } from '../view/GuideView.ts'
import type { GuideTarget } from '../view/GuideView.ts'
import { HelpPanel } from '../view/HelpPanel.ts'
import { HudView } from '../view/HudView.ts'
import {
  carAtRelease, HOLD_MS, isIntended, LEVEL_GUARD_MS, parseStartParams, releaseAction,
} from '../view/input.ts'
import { computeLayout, customerSpot, slotCenter } from '../view/layout.ts'
import type { Layout } from '../view/layout.ts'
import { LevelPanel } from '../view/LevelPanel.ts'
import { lossMessage, TEXT } from '../view/messages.ts'
import { Overlay } from '../view/Overlay.ts'

/** Sent by the events of the game, once, when the first level has been drawn. Never when loading failed. */
export const SHOWN_EVENT = 'shown'
/** Long enough for a tap to show on screen before the solver runs. */
const DEFER_MS = 250
const LOG_FILE = 'do-ca-dan-log.json'
/** Browsers may still read the file for a while after the click, for example while they ask the player. */
const EXPORT_URL_MS = 60_000

const { config, levels } = parseLevels(levelData)
const { search } = window.location
const { levelIndex: requestedIndex, showLog, player } = parseStartParams(search, levels.length)
const localStore = openStorage('localStorage')
const store = createProgressStore(localStore, player)
// Lasts as long as the tab, so that a reload goes on where the player was.
const visitStorage = openStorage('sessionStorage')
const start = loadVisit(visitStorage, search, levels.length)
  ?? { session: createSessionId(), levelIndex: requestedIndex ?? currentLevelIndex(), attempt: 1 }

const settings = loadSettings(localStore)

// One log and one queue for the page: a scene restart must neither lose nor repeat events.
const log = createEventLog(localStore, { session: start.session, player }, Date.now)
const deferred = createDeferQueue(DEFER_MS)
window.addEventListener('pagehide', () => deferred.flush())
// Android can end a hidden tab without `pagehide`.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') deferred.flush()
})

/** Only the id of the car: its view can be destroyed and drawn again under the finger. */
interface Press {
  carId: number
  downTime: number
  /** When the game heard of it, on a busy phone well after `downTime`. */
  seenAt: number
  /** Its preview came up, so it is no longer a tap, even if its end arrives later still. */
  isHeld: boolean
}

export class Game extends Phaser.Scene {
  private session!: GameSession
  private backdrop!: Backdrop
  private board!: BoardView
  private hud!: HudView
  private guide!: GuideView
  private overlay!: Overlay
  private help!: HelpPanel
  private levelPanel!: LevelPanel
  private feedback!: Feedback
  private levelIndex!: number
  private attempt!: number
  private layout!: Layout
  private drawnSize = { width: 0, height: 0 }
  private isAnimating = false
  private levelShownAt = 0
  /** The panel is drawn again after a resize, its sound belongs to the first time only. */
  private isResultAnnounced = false
  /** By pointer id, in the order the fingers went down. No two are on the same car. */
  private readonly presses = new Map<number, Press>()
  /** The pointer whose preview is on screen. */
  private previewPointerId: number | null = null

  constructor() {
    super('Game')
  }

  preload() {
    // Sent after the last retry. The rest may still be loading, but the player need not wait for it.
    // Sounds are not loaded here but by `Feedback`, so that a missing one never keeps the player out.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, showLoadError)
    this.load.atlas('sprites', atlasUrl, atlasData)
    this.load.image('pavement', pavementUrl)
    this.load.image('road', roadUrl)
    this.load.image('planks', planksUrl)
    this.load.bitmapFont('ui', fontUrl, fontDataUrl)
    this.load.bitmapFont('ui-bold', boldFontUrl, boldFontDataUrl)
  }

  create() {
    // Phaser gets here even when files failed.
    if (!this.hasAssets()) return showLoadError()
    document.getElementById('loading')?.remove()

    this.feedback = new Feedback(this, settings)
    this.backdrop = new Backdrop(this)
    // Below everything that drives: the words must never cover a car.
    const wordsLayer = this.add.container()
    this.hud = new HudView(this, {
      onRestart: (downTime) => {
        if (this.isLevelReady(downTime)) this.restart()
      },
      onHelp: (downTime) => {
        if (this.isLevelReady(downTime)) this.openHelp()
      },
      onLevels: (downTime) => {
        if (this.isLevelReady(downTime)) this.openLevels()
      },
      settings,
      onToggle: (key) => this.toggle(key),
      canVibrate: this.feedback.canVibrate,
      levelCount: levels.length,
      maxTopples: config.maxTopples,
    })
    // Above the HUD, so that a car stays visible while it drives to its slot.
    this.board = new BoardView(this)
    this.guide = new GuideView(this, config, wordsLayer, () => this.feedback.play('talk'))
    this.overlay = new Overlay(this)
    this.help = new HelpPanel(this, config)
    this.levelPanel = new LevelPanel(this, {
      onPick: (levelId) => this.pick(levelId),
      onExportLog: showLog ? exportLog : null,
    })
    this.startLevel(start.levelIndex, start.attempt)

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this)
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this)
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this)
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this)
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.onHidden, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.onHidden, this)
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this)
    })
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => this.game.events.emit(SHOWN_EVENT))
  }

  /** Also false for a file that arrived but was broken, for which the loader sends no error. */
  private hasAssets(): boolean {
    return ['sprites', 'pavement', 'road', 'planks'].every((key) => this.textures.exists(key))
      && ['ui', 'ui-bold'].every((key) => this.cache.bitmapFont.exists(key))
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
    this.guide.forget()
    this.goOnWith(levelIndex, attempt)
    this.showSession()
  }

  /** Stores where the player comes back to. Attempt 0 is a level that is not started yet. */
  private goOnWith(levelIndex: number, attempt: number): void {
    saveVisit(visitStorage, search, { session: start.session, levelIndex, attempt })
    store.setCurrent(levels[levelIndex].id)
  }

  /** Draws the session as it is now, in place of whatever was on screen. */
  private showSession(): void {
    this.dropPresses()
    this.overlay.hide()
    this.isResultAnnounced = false
    this.renderState()
    this.onSettled()
    this.levelShownAt = performance.now()
  }

  /** False for the second half of a double tap that started the level or went back in it. */
  private isLevelReady(downTime: number): boolean {
    return isIntended(downTime, this.levelShownAt, LEVEL_GUARD_MS)
  }

  private restart(): void {
    this.session.logRestart()
    this.startLevel(this.levelIndex, this.attempt + 1)
  }

  private rewind(): void {
    if (this.session.rewind()) this.showSession()
  }

  private pick(levelId: number): void {
    const levelIndex = levels.findIndex(({ id }) => id === levelId)
    // The player goes on with the level on screen: closing the panel is all it takes.
    if (levelIndex === this.levelIndex && this.session.status.kind === 'playing') return
    this.session.logPick(levelId)
    this.startLevel(levelIndex, 1)
  }

  private openHelp(): void {
    if (this.isPanelUp) return
    this.session.logHelp()
    this.settleForPanel()
    this.help.open(this.layout)
  }

  private openLevels(): void {
    if (this.isPanelUp) return
    this.settleForPanel()
    const tiles = levelTiles(levels.map(({ id }) => id), store.progress)
    // Not `current` of the store: that is the next level after a win, or one that another tab started.
    this.levelPanel.open(this.layout, tiles, levels[this.levelIndex].id)
  }

  /** A panel is open, or closed a moment ago. */
  private get isPanelUp(): boolean {
    return this.help.blocksTouches || this.levelPanel.blocksTouches
  }

  /** Nothing goes on behind a panel, and no finger that is down now does anything when it lifts. */
  private settleForPanel(): void {
    this.redraw()
    this.events.emit(DROP_TOUCHES_EVENT)
  }

  private toggle(key: keyof Settings): void {
    settings[key] = !settings[key]
    saveSettings(localStore, settings)
    this.hud.updateSwitches()
    this.feedback.confirm(key)
  }

  /** Shows the preview once a press is long enough. It is drawn on the latest state, so animations end first. */
  update() {
    if (this.isAnimating) return
    // Counted from `seenAt`: the end of a touch arrives as late as its start, and a slow tap must not turn into a hold.
    const now = performance.now()
    const due = [...this.presses].filter(([, press]) => !press.isHeld && now - press.seenAt >= HOLD_MS)
    for (const [, press] of due) press.isHeld = true
    // Only one preview fits on screen: that of the finger that got there last.
    const last = due.at(-1)
    if (!last) return
    const [pointerId, { carId }] = last
    const { stepsDone } = this.session
    const outcome = this.session.preview(carId)
    if (!outcome) return
    this.board.showPreview(outcome, this.session.state)
    this.previewPointerId = pointerId
    this.hud.markCustomers(false)
    this.guide.react(this.session.stepsDone > stepsDone)
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    // Only a mouse can still have a press here, when a second button goes down.
    this.releasePresses([pointer.id])
    if (this.isPanelUp || this.session.status.kind !== 'playing') return
    if (!this.isLevelReady(pointer.downTime)) return
    const carId = this.board.carAt(pointer.x, pointer.y)
    if (carId === null || [...this.presses.values()].some((press) => press.carId === carId)) return
    this.presses.set(pointer.id, { carId, downTime: pointer.downTime, seenAt: performance.now(), isHeld: false })
    this.board.setPressed(carId, true)
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.presses.get(pointer.id)
    if (!press) return
    this.releasePresses([pointer.id])
    // The system took the touch away, for example for a gesture: the player did not tap.
    if (pointer.wasCanceled || press.isHeld) return

    const heldMs = pointer.upTime - press.downTime
    const movedCells = Phaser.Math.Distance.Between(pointer.downX, pointer.downY, pointer.x, pointer.y) / this.layout.cell
    const releasedOn = carAtRelease(press.carId, movedCells, this.board.carAt(pointer.x, pointer.y))
    if (releaseAction({ carId: press.carId, heldMs }, releasedOn) === 'tap') this.tapCar(press.carId)
  }

  private dropPress(pointerId: number): void {
    const press = this.presses.get(pointerId)
    if (!press) return
    this.presses.delete(pointerId)
    this.board.setPressed(press.carId, false)
    if (this.previewPointerId === pointerId) this.endPreview()
  }

  private dropPresses(): void {
    for (const pointerId of [...this.presses.keys()]) this.dropPress(pointerId)
  }

  /** Drops presses while the game goes on as drawn: after a preview the guide goes on too. */
  private releasePresses(pointerIds: number[]): void {
    const hadPreview = this.previewPointerId !== null
    for (const pointerId of pointerIds) this.dropPress(pointerId)
    if (hadPreview && this.previewPointerId === null && !this.isAnimating) this.showHint()
  }

  private endPreview(): void {
    this.previewPointerId = null
    this.board.clearPreview()
  }

  /** The end of a touch may never arrive now. Phaser would keep its pointer busy, so it must forget it too. */
  private onHidden(): void {
    this.releasePresses([...this.presses.keys()])
    this.input.resetPointers()
  }

  private tapCar(carId: number): void {
    const result = this.session.tap(carId)
    // Nothing happened, so an animation that is running goes on.
    if (!result) return
    // At once: the player may close the page while the last car still drives.
    const { stars } = this.session
    if (stars !== null) {
      store.win(levels[this.levelIndex].id, stars)
      // After the last level the player stays there, and a reload is its next attempt.
      if (this.levelIndex < levels.length - 1) this.goOnWith(this.levelIndex + 1, 0)
    }
    // It showed the state before this one. Its finger stays down, but is no longer a tap.
    this.endPreview()
    // Nothing to say while the losing car drives, neither the words nor praise for the move before.
    if (result.status.kind === 'lost') this.guide.show(null, null, null)
    else this.guide.react(result.isStepLearnt)
    this.isAnimating = true
    const { board, hud, feedback, layout } = this
    animateOutcome({ scene: this, board, hud, feedback, result, layout, onDone: () => this.onSettled() })
  }

  /**
   * Runs when the latest state has just been drawn and nothing moves: once after the last animation,
   * after a resize and at the start of a level. A newer tap replaces the wait.
   */
  private onSettled(): void {
    this.isAnimating = false
    this.showHint()
    this.showResult()
  }

  /** Draws the words and the hand of the current step, or removes them. The latest state must be the one drawn. */
  private showHint(): void {
    const { hint } = this.session
    this.hud.markCustomers(hint?.say === 'match')
    this.guide.show(hint, this.layout.hint, hint && this.hintTarget(hint))
  }

  /** Null when what the words are about is not on screen. */
  private hintTarget({ say, carId }: Hint): GuideTarget | null {
    const { queue, pickable, slots } = this.session.state
    if (say === 'match') {
      const spots = queue.slice(0, pickable).map((_, index) => customerSpot(this.layout, index, pickable))
      if (spots.length === 0) return null
      return { x: Math.floor((spots[0].x + spots.at(-1)!.x) / 2), y: spots[0].y, side: 1 }
    }
    if (say === 'slots') {
      const free = slots.indexOf(null)
      return free === -1 ? null : { ...slotCenter(this.layout, free, slots.length), side: 1 }
    }
    const car = carId === null ? undefined : this.board.car(carId)
    if (carId === null || !car) return null
    const side = this.board.handSide(carId)
    // The fingertip never gets closer than the end of the car, so the symbol stays clear.
    return { x: car.x, y: car.y + side * (BIKE_LENGTH / 2), side }
  }

  /** The panel stays clear of whatever caused the loss, which gets red corners. */
  private showResult(): void {
    const { status, stars } = this.session
    if (status.kind === 'playing') return
    if (!this.isResultAnnounced) this.feedback.play(status.kind === 'won' ? 'win' : 'lose')
    this.isResultAnnounced = true

    const { queue, slots, bar } = this.layout
    const slotsBottom = slots.y + slots.height
    // The frame of the panel lies on the lower edge of the top bar, below its text.
    const panelTop = queue.y - PANEL_EDGE
    const aboveYard = { ...queue, y: panelTop, height: slotsBottom - panelTop }
    const yard = { ...slots, y: slotsBottom, height: bar.y - slotsBottom }
    const restart = { label: TEXT.restart, onTap: () => this.restart() }

    if (status.kind === 'lost') {
      // Only the deferred work knows whether there is a move to go back to.
      deferred.flush()
      const isStuck = status.reason === 'stuck'
      if (isStuck) this.board.highlightCars()
      else this.hud.highlightSlots()
      this.overlay.show({
        area: isStuck ? aboveYard : yard,
        title: TEXT.lost,
        detail: lossMessage(status.reason, config),
        buttons: this.session.canRewind
          ? [{ label: TEXT.undo, onTap: () => this.rewind() }, restart]
          : [restart],
      })
      return
    }

    const isLastLevel = this.levelIndex === levels.length - 1
    this.overlay.show({
      area: yard,
      title: isLastLevel ? TEXT.lastWon : TEXT.won(levels[this.levelIndex].id),
      stars: stars ?? undefined,
      buttons: isLastLevel
        ? [{ label: TEXT.levels, onTap: () => this.openLevels() }]
        : [{ label: TEXT.next, onTap: () => this.startLevel(this.levelIndex + 1, 1) }, restart],
    })
  }

  private onResize(): void {
    const { width, height } = this.scale
    // The event also fires when the size stays the same.
    if (width === this.drawnSize.width && height === this.drawnSize.height) return

    this.redraw()
    this.help.redraw(this.layout)
    this.levelPanel.redraw(this.layout)
  }

  /** Draws the latest state in place of any animation or preview. A result panel or a hint that is up stays up. */
  private redraw(): void {
    this.dropPresses()
    this.renderState()
    // Drawing stopped any animation, so its `onDone` will not come. It also removed the hand and the highlight.
    this.onSettled()
  }

  private renderState(): void {
    const { state } = this.session
    const { width, height } = this.scale
    this.drawnSize = { width, height }
    const { id, guide } = levels[this.levelIndex]
    this.layout = computeLayout(width, height, state.rows, state.cols, guide !== undefined)
    this.backdrop.render(this.layout, width, height)
    this.board.render(state, this.layout)
    this.hud.render(state, this.layout, id)
  }
}

/** The level to go on with after the last visit in any tab, or the first when there is none or it no longer exists. */
function currentLevelIndex(): number {
  const { current } = store.progress
  return Math.max(0, levels.findIndex(({ id }) => id === current))
}

/** Plain page text: the pixel font may be what is missing. */
function showLoadError(): void {
  const loading = document.getElementById('loading')
  if (loading) loading.textContent = TEXT.loadError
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
