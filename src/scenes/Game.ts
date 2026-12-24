import Phaser from 'phaser'
import levelData from '../levels/levels.json'
import { parseLevels } from '../rules/level.ts'
import { createDeferQueue } from '../session/deferQueue.ts'
import { createEventLog } from '../session/eventLog.ts'
import { GameSession } from '../session/GameSession.ts'
import { BoardView } from '../view/BoardView.ts'
import { HudView } from '../view/HudView.ts'
import { parseStartParams } from '../view/input.ts'
import { computeLayout } from '../view/layout.ts'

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

  constructor() {
    super('Game')
  }

  create() {
    this.session = new GameSession(levels[levelIndex], config, 1, {
      emit: log.append,
      now: Date.now,
      defer: deferred.defer,
    })
    this.board = new BoardView(this)
    this.hud = new HudView(this, {
      onRestart: () => {},
      onExportLog: showLog ? () => {} : null,
    })
    this.renderState()

    this.scale.on(Phaser.Scale.Events.RESIZE, this.renderState, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.renderState, this)
    })
  }

  private renderState(): void {
    const { state } = this.session
    const layout = computeLayout(this.scale.width, this.scale.height, state.rows, state.cols)
    this.board.render(state, layout)
    this.hud.render(state, layout, levels[levelIndex].id)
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
