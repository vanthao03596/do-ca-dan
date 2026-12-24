import Phaser from 'phaser'
import type { TapOutcome } from '../rules/tap.ts'
import type { Dir, GameState } from '../rules/types.ts'
import type { TapResult } from '../session/GameSession.ts'
import { touchDistance } from './BikeView.ts'
import type { BikeView } from './BikeView.ts'
import { forward } from './BoardView.ts'
import type { BoardView } from './BoardView.ts'
import type { Feedback } from './Feedback.ts'
import type { HudView } from './HudView.ts'
import { slotCenter } from './layout.ts'
import type { Layout } from './layout.ts'
import { FALL_MS, RAM_MS, STAND_MS, toppleTimeline } from './timeline.ts'

const DRIVE_MS = 220
const DEPART_MS = 180
const BOUNCE_BACK_MS = 150
/** A bike jumps this far when it lands, once up and down. */
const LANDING_HOP = 2
const LANDING_HOP_MS = 80
/** Each bike of a row sounds one semitone higher than the one before it, in cents. */
const FALL_DETUNE = 100
const MAX_FALL_DETUNE = 1200
const FALL_VIBRATION_MS = 25
const SHAKE_MS = 180
const SHAKES = 3
const SHAKE_DISTANCE = 3
/** On, off, on, in milliseconds. */
const SHAKE_VIBRATION = [30, 40, 30]

type Outcome<K extends TapOutcome['kind']> = Extract<TapOutcome, { kind: K }>

interface Views {
  scene: Phaser.Scene
  board: BoardView
  hud: HudView
  feedback: Feedback
  layout: Layout
}

/** What every animation needs. `finish` must run last, once. */
interface Stage extends Views {
  before: GameState
  finish: () => void
}

/**
 * Plays one move, draws the state after it, then calls `onDone`.
 * Any `render` of the views, such as the one that starts the next move, stops it for good without `onDone`.
 * For that to hold, tween only cars, customers and other objects that `render` finds at the top level of a view,
 * and start sounds and vibration only in the callbacks of those tweens.
 */
export function animateOutcome(
  { result, onDone, ...views }: Views & { result: TapResult; onDone: () => void },
): void {
  const { board, hud, layout } = views
  const { before, after, outcome } = result
  board.render(before, layout)
  hud.render(before, layout)

  const finish = () => {
    board.render(after, layout)
    hud.render(after, layout)
    // After the last render, which would stop the flash and remove the guard.
    if (outcome.kind === 'shake') {
      if (outcome.reason === 'blocked') board.flashBlocker(outcome.blocker)
      else hud.flashTopples()
    }
    if (outcome.kind === 'topple') board.showReaction(before.cars.find((c) => c.id === outcome.toppled[0])!)
    onDone()
  }
  const stage: Stage = { ...views, before, finish }
  switch (outcome.kind) {
    case 'exit': return playExit(stage, outcome)
    case 'topple': return playTopple(stage, outcome)
    case 'shake': return playShake(stage, outcome)
  }
}

function playExit(stage: Stage, { carId, path, slot, departures }: Outcome<'exit'>): void {
  const { scene, hud, feedback, before, layout, finish } = stage
  const { car, view } = findCar(stage, carId)
  // Half out of the yard: any further and it would leave a narrow screen for a moment.
  const out = forward(car.dir, (path.length + 0.5) * layout.cell)
  const edge = { x: view.x + out.x, y: view.y + out.y }
  const parked = slotCenter(layout, slot, before.slots.length)
  const toEdge = out.length()
  const toSlot = Phaser.Math.Distance.BetweenPoints(edge, parked)
  const edgeMs = DRIVE_MS * (toEdge / (toEdge + toSlot))

  // Customers still in the queue, so that each `queueIndex` finds the right one.
  const queue = before.queue.map((_, index) => hud.customer(index))
  const offScreen = scene.scale.width + layout.cell

  const depart = (index: number) => {
    const departure = departures[index]
    if (!departure) return finish()
    const leaving = departure.carId === carId ? view : hud.slotCar(departure.slot)
    const [customer] = queue.splice(departure.queueIndex, 1)
    const pair = [leaving, customer].filter((object) => object !== undefined)
    for (const object of pair) object.setToTop()
    scene.tweens.add({
      targets: pair, x: offScreen, duration: DEPART_MS, ease: 'Quad.easeIn', onComplete: () => depart(index + 1),
    })
  }

  view.setToTop()
  scene.tweens.add({
    targets: view, ...edge, duration: edgeMs, ease: 'Linear',
    onStart: () => feedback.play('start'),
    onComplete: () => scene.tweens.add({
      targets: view, ...parked, duration: DRIVE_MS - edgeMs, ease: 'Linear',
      onStart: () => feedback.play('drive'), onComplete: () => depart(0),
    }),
  })
}

function playTopple(stage: Stage, { carId, path, toppled }: Outcome<'topple'>): void {
  const { scene, board, layout } = stage
  const { car, view } = findCar(stage, carId)
  const home = { x: view.x, y: view.y }
  const contact = forward(car.dir, (path.length + 1) * layout.cell - touchDistance(car.dir))

  // Like the car in `playExit`: `carAt` gives a tap to the lower car, here the one it hits.
  view.setToTop()
  scene.tweens.add({
    targets: view, x: home.x + contact.x, y: home.y + contact.y, duration: RAM_MS, ease: 'Quad.easeIn',
    onComplete: () => {
      scene.tweens.add({ targets: view, ...home, duration: BOUNCE_BACK_MS, ease: 'Quad.easeOut' })
      // The last bike stands up long after the ramming one is home.
      toppleRow(stage, toppled.map((id) => board.car(id)!), car.dir)
    },
  })
}

/** Knocks the bikes over one after another. Each lands one cell further and stands up again there. */
function toppleRow({ scene, feedback, layout, finish }: Stage, row: BikeView[], push: Dir): void {
  const step = forward(push, layout.cell)
  const { fallAt, standAt } = toppleTimeline(row.length)
  for (const [index, bike] of row.entries()) {
    const landing = { x: Math.round(bike.x + step.x), y: Math.round(bike.y + step.y) }
    bike.push = push
    scene.tweens.chain({
      targets: bike,
      tweens: [
        {
          // Slow at first, so that it reaches the next bike about when that one starts to fall.
          x: { value: landing.x, ease: 'Quad.easeIn' }, y: { value: landing.y, ease: 'Quad.easeIn' },
          lean: 2, delay: fallAt[index], duration: FALL_MS, ease: 'Linear',
          onStart: () => {
            feedback.play('fall', Math.min(index * FALL_DETUNE, MAX_FALL_DETUNE))
            feedback.vibrate(FALL_VIBRATION_MS)
          },
        },
        { y: landing.y - LANDING_HOP, duration: LANDING_HOP_MS / 2, ease: 'Quad.easeOut', yoyo: true },
        {
          lean: 0, delay: standAt[index] - fallAt[index] - FALL_MS - LANDING_HOP_MS, duration: STAND_MS, ease: 'Linear',
          onStart: () => feedback.play('stand'),
        },
      ],
      onComplete: index === row.length - 1 ? finish : undefined,
    })
  }
}

function playShake(stage: Stage, { carId }: Outcome<'shake'>): void {
  const { feedback } = stage
  const { view } = findCar(stage, carId)
  stage.scene.tweens.add({
    targets: view, x: `+=${SHAKE_DISTANCE}`, duration: SHAKE_MS,
    ease: (progress: number) => Math.sin(progress * SHAKES * Phaser.Math.TAU),
    onStart: () => {
      feedback.play('horn')
      feedback.vibrate(SHAKE_VIBRATION)
    },
    onComplete: stage.finish,
  })
}

/** The tapped car is always in the state before the move, which has just been drawn. */
function findCar({ board, before }: Stage, id: number) {
  return { car: before.cars.find((c) => c.id === id)!, view: board.car(id)! }
}
