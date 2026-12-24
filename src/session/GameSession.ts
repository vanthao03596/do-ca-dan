import { createState } from '../rules/level.ts'
import { createSolver } from '../rules/solver.ts'
import { getStatus, starsFor } from '../rules/status.ts'
import type { GameStatus, LossReason } from '../rules/status.ts'
import { applyTap } from '../rules/tap.ts'
import type { TapOutcome } from '../rules/tap.ts'
import type { Car, Cell, Color, GameState, HintKey, Level, RulesConfig } from '../rules/types.ts'
import { currentStep, stepsDone } from './guide.ts'
import type { GuideFacts } from './guide.ts'

/** `move` counts from 1 and leaves out shakes. Rows and columns in events count from 1. */
export interface BadMove extends Cell { move: number; kind: 'exit' | 'topple' }

export type GameEvent = { level: number; attempt: number } & (
  | { type: 'level_start' }
  | { type: 'tap'; row: number; col: number; result: TapOutcome['kind'] }
  | { type: 'preview'; row: number; col: number; result: TapOutcome['kind'] }
  | { type: 'topple'; count: number; topplesLeft: number; winnable: boolean }
  | { type: 'lose'; reason: LossReason; carsLeft: number; badMove: BadMove | null }
  | { type: 'win'; durationMs: number; topples: number; stars: number }
  /** `move` is the number of the move that was undone, the bad one. */
  | { type: 'rewind'; move: number }
  | { type: 'restart'; when: 'midgame' | 'after_loss' | 'after_win' }
  /** The player opened the help panel. */
  | { type: 'help'; during: GameStatus['kind'] }
  /** The player chose a level in the level picker. `to` is its id. */
  | { type: 'pick'; to: number }
)

/** `defer` must run the functions in the order it got them, now or later. */
export interface SessionDeps {
  emit: (event: GameEvent) => void
  now: () => number
  defer: (fn: () => void) => void
}

export interface TapResult {
  before: GameState
  after: GameState
  outcome: TapOutcome
  status: GameStatus
  /** Index in `outcome.departures` of the bike that completes a convoy, three of one colour in a row (L-10). */
  convoyAt: number | null
  /** The tap finished a step of the lesson the right way: a bike that picks nobody up ends 'match' without that. */
  isStepLearnt: boolean
}

/** What the guide says now. `carId` is the car the hand points at, null when the words are not about one car. */
export interface Hint { say: HintKey; carId: number | null }

type EventDetails<E = GameEvent> = E extends GameEvent ? Omit<E, 'level' | 'attempt'> : never

/** Everything a move changes, as it was at the tap. */
interface Snapshot { state: GameState; moves: number; exits: number; topples: number; guidedTopples: number }

const CONVOY_SIZE = 3
const RESTART_WHEN = { playing: 'midgame', lost: 'after_loss', won: 'after_win' } as const

/** One attempt at a level. */
export class GameSession {
  private readonly level: Level
  private readonly attempt: number
  private readonly deps: SessionDeps
  private readonly solver = createSolver()
  private readonly startedAt: number
  /** The cars where they start: the steps of the guide find theirs by that. */
  private readonly startCars: readonly Car[]

  private current: GameState
  private currentStatus: GameStatus
  private moves = 0
  private exits = 0
  private topples = 0
  private guidedTopples = 0
  /** Going back does not undo these: the player has seen them. */
  private previews = 0
  /** The latest departures in a row of one colour, over all taps, that are not yet part of a convoy. */
  private streak: { color: Color; count: number } | null = null

  /** Deferred work sets these three, so they lag behind `current`. `rewind` resets them at once. */
  private winnable = true
  private spoiled: { by: BadMove; before: Snapshot } | null = null
  /** The deferred work of the losing move is done, so nothing older is still waiting. */
  private isLossLogged = false

  constructor(level: Level, config: RulesConfig, attempt: number, deps: SessionDeps) {
    this.level = level
    this.attempt = attempt
    this.deps = deps
    this.current = createState(level, config)
    this.currentStatus = getStatus(this.current)
    this.startCars = this.current.cars
    this.startedAt = deps.now()
    deps.defer(() => this.emit({ type: 'level_start' }))
  }

  get state(): GameState { return this.current }

  get status(): GameStatus { return this.currentStatus }

  /** Null until the level is won. */
  get stars(): 1 | 2 | 3 | null {
    if (this.currentStatus.kind !== 'won') return null
    return starsFor(this.topples - this.guidedTopples, this.level.par)
  }

  /** Null when there is nothing left to teach, or when the car of the step can no longer show it. */
  get hint(): Hint | null {
    if (this.currentStatus.kind !== 'playing') return null
    const step = currentStep(this.level.guide ?? [], this.guideFacts)
    if (!step) return null
    const { say, car: start } = step
    if (!start) return { say, carId: null }
    const car = this.startCars.find(({ row, col }) => row === start.row && col === start.col)
    if (!car || this.peek(car.id)?.kind !== (say === 'tap' ? 'exit' : 'topple')) return null
    return { say, carId: car.id }
  }

  /** How many steps of the lesson are done. Unlike `hint`, it does not change when the car of a step cannot show it. */
  get stepsDone(): number { return stepsDone(this.level.guide ?? [], this.guideFacts) }

  /** Whether the attempt is lost and the move to blame is known. */
  get canRewind(): boolean { return this.isLossLogged && this.spoiled !== null }

  /** What a tap on the car would do. Changes nothing. */
  peek(carId: number): TapOutcome | null {
    return applyTap(this.current, carId)?.outcome ?? null
  }

  /** Like `peek`, for a preview the player gets to see: logs it. Null, and no log, when a tap would do nothing. */
  preview(carId: number): TapOutcome | null {
    if (this.currentStatus.kind !== 'playing') return null
    const car = this.current.cars.find((c) => c.id === carId)
    const outcome = this.peek(carId)
    if (!car || !outcome) return null
    this.previews++
    this.deps.defer(() => this.emit({ type: 'preview', row: car.row + 1, col: car.col + 1, result: outcome.kind }))
    return outcome
  }

  /** Null when the car is not in the yard or the attempt is over; nothing is logged then. */
  tap(carId: number): TapResult | null {
    if (this.currentStatus.kind !== 'playing') return null
    const before = this.current
    const car = before.cars.find((c) => c.id === carId)
    const result = applyTap(before, carId)
    if (!car || !result) return null

    const { state: after, outcome } = result
    const { stepsDone } = this
    const step = currentStep(this.level.guide ?? [], this.guideFacts)
    const wasGuided = this.hint?.carId === carId
    const { moves, exits, topples, guidedTopples } = this
    const snapshot = { state: before, moves, exits, topples, guidedTopples }
    if (outcome.kind !== 'shake') this.moves++
    if (outcome.kind === 'exit') this.exits++
    if (outcome.kind === 'topple') {
      this.topples++
      if (wasGuided) this.guidedTopples++
    }
    this.current = after
    this.currentStatus = getStatus(after)

    const convoyAt = outcome.kind === 'exit'
      // The tapped car was not in a slot yet.
      ? this.findConvoy(outcome.departures.map(({ slot }) => (before.slots[slot] ?? car).color))
      : null
    const isMismatch = step?.say === 'match' && outcome.kind === 'exit' && outcome.departures.length === 0
    const isStepLearnt = this.stepsDone > stepsDone && !isMismatch
    const tapped = { before, after, outcome, status: this.currentStatus, convoyAt, isStepLearnt }
    this.logTap(tapped, { row: car.row + 1, col: car.col + 1 }, snapshot)
    return tapped
  }

  /** Goes back to just before the bad move, in the same attempt. False, and nothing changes, unless `canRewind`. */
  rewind(): boolean {
    if (!this.canRewind || !this.spoiled) return false
    const { by: { move }, before } = this.spoiled
    this.current = before.state
    this.currentStatus = getStatus(before.state)
    this.moves = before.moves
    this.exits = before.exits
    this.topples = before.topples
    this.guidedTopples = before.guidedTopples
    this.streak = null
    this.winnable = true
    this.spoiled = null
    this.isLossLogged = false
    this.deps.defer(() => this.emit({ type: 'rewind', move }))
    return true
  }

  /** Only logs: the caller starts a new session. */
  logRestart(): void {
    const when = RESTART_WHEN[this.currentStatus.kind]
    this.deps.defer(() => this.emit({ type: 'restart', when }))
  }

  /** Only logs that the player opened the help. */
  logHelp(): void {
    const during = this.currentStatus.kind
    this.deps.defer(() => this.emit({ type: 'help', during }))
  }

  /** Only logs: the caller starts the level. */
  logPick(levelId: number): void {
    this.deps.defer(() => this.emit({ type: 'pick', to: levelId }))
  }

  private get guideFacts(): GuideFacts {
    const { exits, topples, previews } = this
    return { exits, topples, previews }
  }

  /** Counts the departures of one tap. Returns the index of the first that completes a convoy, or null. */
  private findConvoy(colors: Color[]): number | null {
    let convoyAt: number | null = null
    for (const [index, color] of colors.entries()) {
      const count = this.streak?.color === color ? this.streak.count + 1 : 1
      const isConvoy = count === CONVOY_SIZE
      this.streak = isConvoy ? null : { color, count }
      if (isConvoy) convoyAt ??= index
    }
    return convoyAt
  }

  /** Reads everything about this move now: more taps can happen before the deferred work runs. */
  private logTap({ after, outcome, status }: TapResult, cell: Cell, snapshot: Snapshot): void {
    const { moves: move, topples, stars } = this
    const durationMs = this.deps.now() - this.startedAt

    this.deps.defer(() => {
      this.emit({ type: 'tap', ...cell, result: outcome.kind })
      if (outcome.kind === 'shake') return

      this.checkWinnable(snapshot, after, { move, ...cell, kind: outcome.kind })
      if (outcome.kind === 'topple') {
        const { topplesLeft } = after
        this.emit({ type: 'topple', count: outcome.toppled.length, topplesLeft, winnable: this.winnable })
      }
      if (status.kind === 'lost') {
        const carsLeft = after.cars.length + after.slots.filter((car) => car !== null).length
        this.emit({ type: 'lose', reason: status.reason, carsLeft, badMove: this.spoiled?.by ?? null })
        this.isLossLogged = true
      }
      if (stars !== null) this.emit({ type: 'win', durationMs, topples, stars })
    })
  }

  /** Slow, so only for deferred work. Asks the solver nothing more once the game is lost. */
  private checkWinnable(before: Snapshot, after: GameState, move: BadMove): void {
    if (!this.winnable || this.solver.isWinnable(after)) return
    this.winnable = false
    // A level that could not be won from the start has no bad move.
    if (this.solver.isWinnable(before.state)) this.spoiled = { by: move, before }
  }

  private emit(details: EventDetails): void {
    const { level, attempt } = this
    this.deps.emit({ level: level.id, attempt, ...details })
  }
}
