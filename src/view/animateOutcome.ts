import Phaser from 'phaser'
import type { TapOutcome } from '../rules/tap.ts'
import type { Color, Dir, GameState } from '../rules/types.ts'
import type { TapResult } from '../session/GameSession.ts'
import { touchDistance } from './BikeView.ts'
import type { BikeView } from './BikeView.ts'
import { forward } from './BoardView.ts'
import type { BoardView } from './BoardView.ts'
import type { Feedback, SoundName } from './Feedback.ts'
import type { HudView } from './HudView.ts'
import { hopCurve, slotCenter, turningPoint } from './layout.ts'
import type { Layout } from './layout.ts'
import {
  convoyTimeline, FALL_MS, HOP_MS, RAM_MS, RIDE_OFF_MS, SLIDE_MS, STAND_MS, toppleTimeline,
} from './timeline.ts'

const DRIVE_MS = 220
/** How high a customer jumps, if there is room above. */
const HOP_RISE = 12
const BOUNCE_BACK_MS = 150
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
    case 'exit': return playExit(stage, outcome, result.convoyAt)
    case 'topple': return playTopple(stage, outcome)
    case 'shake': return playShake(stage, outcome)
  }
}

function playExit(stage: Stage, outcome: Outcome<'exit'>, convoyAt: number | null): void {
  const { scene, hud, feedback, before, layout } = stage
  const { carId, path, slot } = outcome
  const { car, view } = findCar(stage, carId)
  // Half out of the yard: any further and it would leave a narrow screen for a moment.
  const out = forward(car.dir, (path.length + 0.5) * layout.cell)
  const edge = turningPoint(layout, view, out)
  const parked = slotCenter(layout, slot, before.slots.length)
  const toEdge = Phaser.Math.Distance.BetweenPoints(view, edge)
  const toSlot = Phaser.Math.Distance.BetweenPoints(edge, parked)
  const edgeMs = DRIVE_MS * (toEdge / (toEdge + toSlot))

  view.setGround(null).setToTop()
  scene.tweens.add({
    targets: view, ...edge, duration: edgeMs, ease: 'Linear',
    onStart: () => feedback.play('start'),
    onComplete: () => {
      view.setDir('^')
      scene.tweens.add({
        targets: view, ...parked, duration: DRIVE_MS - edgeMs, ease: 'Linear',
        onStart: () => feedback.play('drive'),
        onComplete: () => {
          view.setDir('>')
          hud.park(view, slot)
          playDepartures(stage, outcome, convoyAt)
        },
      })
    },
  })
}

/** One after another. Every bike that leaves waits in its slot by now. */
function playDepartures(stage: Stage, { departures }: Outcome<'exit'>, convoyAt: number | null): void {
  const { hud, before, finish } = stage
  // Customers still in the queue with their drawn places, so that each `queueIndex` finds the right one.
  const queue = before.queue.map((color, place) => ({ color, place }))

  const depart = (index: number) => {
    const departure = departures[index]
    if (!departure) return finish()
    const bike = hud.slotCar(departure.slot)!
    const [{ color, place }] = queue.splice(departure.queueIndex, 1)
    const customer = hud.liftCustomer(place)
    const rideOff = () => {
      hud.countCustomers(queue.length)
      bike.seat(color).setGround(null)
      const next = () => depart(index + 1)
      if (index === convoyAt) playConvoy(stage, bike, color, next)
      else playRideOff(stage, bike, next)
    }
    bike.setToTop()
    // Too far back to be drawn, so there is nobody to see jump.
    if (!customer) return rideOff()
    playHop(stage, customer, bike, () => {
      customer.destroy()
      rideOff()
    })
  }
  depart(0)
}

/** Over the fence and onto the seat, where the head is then exactly that of the sitting picture. */
function playHop(
  { scene, layout }: Stage, customer: Phaser.GameObjects.Image, bike: BikeView, onComplete: () => void,
): void {
  const { x, y } = bike.riderTop
  const { height } = customer
  // Those behind the fence stand close to the top bar.
  const rise = Math.min(HOP_RISE, customer.y - height - layout.queue.y)
  // It may still bob.
  scene.tweens.killTweensOf(customer)
  customer.clearTint().setToTop()
  scene.tweens.add({
    // Plain arrays: Phaser gets NaN from one inside a property config. Two points make a straight line.
    targets: customer, x: [customer.x, x], y: hopCurve(customer.y, y + height, rise), interpolation: 'bezier',
    duration: HOP_MS, ease: 'Linear', onComplete,
  })
}

function playRideOff({ scene, feedback, layout }: Stage, bike: BikeView, onComplete: () => void): void {
  scene.tweens.add({
    targets: bike, x: scene.scale.width + layout.cell, duration: RIDE_OFF_MS, ease: 'Quad.easeIn',
    onStart: () => feedback.play('drive'), onComplete,
  })
}

/** Two more bikes of the colour drive up behind the third, and all leave in one line. They are only for show (L-10). */
function playConvoy(stage: Stage, leader: BikeView, color: Color, onComplete: () => void): void {
  const { scene, hud, feedback } = stage
  const { from, to, startAt, honkAt, total } = convoyTimeline(scene.scale.width, leader.x)
  const bikes = [leader, ...from.slice(1).map((x) => hud.addRider(color, x, leader.y))]

  /** Plays a sound later on, unless the bike is gone by then. It stays at its height: only the start matters. */
  const playAt = (bike: BikeView, name: SoundName, delay: number) => scene.tweens.add({
    targets: bike, y: bike.y, delay, duration: 1, onStart: () => feedback.play(name),
  })
  playAt(leader, 'drive', startAt[0])
  for (const [index, bike] of bikes.entries()) playAt(bike, 'horn', honkAt[index])

  for (const [index, bike] of bikes.entries()) {
    const wait = startAt[index] / total
    scene.tweens.add({
      targets: bike, x: to[index], duration: total,
      // A `delay` would end up to two frames late and spoil the gap.
      ease: (progress: number) => Math.max(0, (progress - wait) / (1 - wait)),
      onComplete: index === bikes.length - 1 ? onComplete : undefined,
    })
  }
}

function playTopple(stage: Stage, { carId, path, toppled }: Outcome<'topple'>): void {
  const { scene, board, hud, layout } = stage
  const { car, view } = findCar(stage, carId)
  const home = { x: view.x, y: view.y }
  const contact = forward(car.dir, (path.length + 1) * layout.cell - touchDistance(car.dir))

  // Like the car in `playExit`: `carAt` gives a tap to the lower car, here the one it hits.
  view.setGround(null).setToTop()
  scene.tweens.add({
    targets: view, x: home.x + contact.x, y: home.y + contact.y, duration: RAM_MS, ease: 'Quad.easeIn',
    onComplete: () => {
      hud.spendTopple()
      scene.tweens.add({
        targets: view, ...home, duration: BOUNCE_BACK_MS, ease: 'Quad.easeOut',
        onComplete: () => view.setGround('yard'),
      })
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
          ...landing, lean: { value: 2, duration: FALL_MS },
          delay: fallAt[index], duration: SLIDE_MS, ease: 'Linear',
          onStart: () => {
            feedback.play('fall', Math.min(index * FALL_DETUNE, MAX_FALL_DETUNE))
            feedback.vibrate(FALL_VIBRATION_MS)
          },
        },
        {
          lean: 0, delay: standAt[index] - fallAt[index] - SLIDE_MS, duration: STAND_MS, ease: 'Linear',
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
