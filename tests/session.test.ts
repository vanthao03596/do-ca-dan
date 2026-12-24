import { expect, test } from 'vitest'
import type { Level } from '../src/rules/types.ts'
import { GameSession } from '../src/session/GameSession.ts'
import type { GameEvent } from '../src/session/GameSession.ts'
import { game } from './helpers.ts'

function start(level: Level, defer: (fn: () => void) => void = (fn) => fn()) {
  const events: GameEvent[] = []
  let time = 1000
  const session = new GameSession(level, game.config, 1, {
    emit: (e) => events.push(e), now: () => (time += 100), defer,
  })
  return { session, events }
}

function play(levelId: number, ids: number[], defer?: (fn: () => void) => void) {
  const { session, events } = start(game.levels.find((l) => l.id === levelId)!, defer)
  const results = ids.map((id) => session.tap(id))
  return { session, events, results }
}
const last = (events: GameEvent[]) => events.at(-1)

test('plays level 1 to a three-star win', () => {
  const { session, events } = play(1, [0, 1, 2, 3, 4, 5, 6, 7])
  expect(session.status).toEqual({ kind: 'won' })
  expect(session.stars).toBe(3)
  expect(events[0]).toEqual({ type: 'level_start', level: 1, attempt: 1 })
  expect(last(events)).toMatchObject({ type: 'win', topples: 0, stars: 3 })
})

test('the guided topple costs a topple but no star (M-03)', () => {
  const { session } = play(2, [])
  expect(session.guideCarId).toBe(4)
  const full = play(2, [4, 3, 9, 7, 0, 5, 8, 1, 2, 6, 4])
  expect(full.session.guideCarId).toBeNull()
  expect(full.session.state.topplesLeft).toBe(2)
  expect(last(full.events)).toMatchObject({ type: 'win', topples: 1, stars: 3 })
})

test('the same car toppling after the hand is gone does cost a star', () => {
  const level: Level = { id: 9, par: 0, queue: 'ABCD', map: ['A> B^ .', 'C> D^ .'], guide: { row: 1, col: 0 } }
  const { session, events } = start(level)
  expect(session.guideCarId).toBe(2)
  session.tap(0)
  expect(session.guideCarId).toBeNull()
  for (const id of [2, 1, 0, 3, 2]) session.tap(id)
  expect(last(events)).toMatchObject({ type: 'win', topples: 2, stars: 1 })
})

test.each([1, 3, 4, 5])('level %i shows no hand (M-04)', (id) => {
  expect(play(id, []).session.guideCarId).toBeNull()
})

test('names the move that lost the game (T-05)', () => {
  const { events } = play(3, [2, 0, 6, 7, 9])
  expect(events.find((e) => e.type === 'topple')).toMatchObject({ count: 3, topplesLeft: 2, winnable: false })
  expect(last(events)).toMatchObject({
    type: 'lose', reason: 'slots_full', carsLeft: 12,
    badMove: { move: 1, row: 3, col: 2, kind: 'topple' },
  })
  expect(last(play(3, [2, 3, 6, 6, 11]).events)).toMatchObject({ type: 'lose', reason: 'stuck', carsLeft: 10 })
})

test('counts moves without the shakes when naming the bad one', () => {
  const { events } = play(3, [9, 11, 9, 2, 1, 3, 6, 7])
  expect(events.slice(1, 3)).toEqual([
    { type: 'tap', level: 3, attempt: 1, row: 5, col: 1, result: 'shake' },
    { type: 'tap', level: 3, attempt: 1, row: 6, col: 4, result: 'exit' },
  ])
  expect(last(events)).toMatchObject({ type: 'lose', badMove: { move: 2, row: 3, col: 2, kind: 'topple' } })
})

test('blames no move when the level could never be won', () => {
  const { session, events } = start({ id: 9, par: 0, queue: 'ABB', map: ['A> .', 'B> B<'] })
  session.tap(0)
  expect(last(events)).toMatchObject({ type: 'lose', reason: 'stuck', carsLeft: 2, badMove: null })
})

test('ignores taps on a car that left and taps after the end', () => {
  const twice = play(1, [0, 0])
  expect(twice.results[1]).toBeNull()
  expect(twice.events.filter((e) => e.type === 'tap')).toHaveLength(1)
  expect(play(3, [2, 0, 6, 7, 9, 3]).results.at(-1)).toBeNull()
})

test('peek changes nothing (Đ-07)', () => {
  const { session, events } = play(2, [])
  const before = session.state
  expect(session.peek(4)).toMatchObject({ kind: 'topple', toppled: [3, 2, 1] })
  expect(session.state).toBe(before)
  expect(events).toHaveLength(1)
})

test('a preview is logged in order with the other events and changes nothing', () => {
  const queue: (() => void)[] = []
  const { session, events } = play(2, [], (fn) => queue.push(fn))
  const before = session.state
  expect(session.preview(4)).toEqual(session.peek(4))
  expect(session.state).toBe(before)
  session.tap(4)
  expect(session.preview(0)).toMatchObject({ kind: 'exit' })
  queue.forEach((fn) => fn())
  expect(events.map((e) => e.type)).toEqual(['level_start', 'preview', 'tap', 'topple', 'preview'])
  expect(events[1]).toEqual({ type: 'preview', level: 2, attempt: 1, row: 2, col: 6, result: 'topple' })
  expect(events[4]).toMatchObject({ row: 2, col: 1, result: 'exit' })
})

test('logs no preview of a car that left, or after the end', () => {
  const { session, events } = play(1, [0])
  expect(session.preview(0)).toBeNull()
  const lost = play(3, [2, 3, 6, 6, 11])
  expect(lost.session.preview(0)).toBeNull()
  expect([...events, ...lost.events].filter((e) => e.type === 'preview')).toEqual([])
})

test.each([
  [[], 'midgame'], [[2, 0, 6, 7, 9], 'after_loss'],
])('logs when the player restarted', (ids, when) => {
  const { session, events } = play(3, ids)
  session.logRestart()
  expect(last(events)).toMatchObject({ type: 'restart', when })
})

test('logs a restart after a win', () => {
  const { session, events } = play(1, [0, 1, 2, 3, 4, 5, 6, 7])
  session.logRestart()
  expect(last(events)).toEqual({ type: 'restart', level: 1, attempt: 1, when: 'after_win' })
})

test.each([
  ['a win with a topple', 2, [4, 0, 1, 3, 7, 5, 6, 8, 9, 2, 4]],
  ['a loss', 3, [2, 0, 6, 7, 9]],
])('events of %s do not depend on when the deferred work runs', (_name, levelId, ids) => {
  const queue: (() => void)[] = []
  const late = play(levelId, ids, (fn) => queue.push(fn))
  expect(late.events).toEqual([])
  queue.forEach((fn) => fn())
  expect(late.events).toEqual(play(levelId, ids).events)
})

test('a deferred restart reports the situation when it was logged', () => {
  const queue: (() => void)[] = []
  const { session, events } = play(3, [2, 0, 6, 7], (fn) => queue.push(fn))
  session.logRestart()
  session.tap(9)
  expect(session.status.kind).toBe('lost')
  queue.forEach((fn) => fn())
  expect(events.find((e) => e.type === 'restart')).toMatchObject({ when: 'midgame' })
})

test('measures the time to the winning tap, not to the deferred work', () => {
  const queue: (() => void)[] = []
  const events: GameEvent[] = []
  let time = 1000
  const session = new GameSession({ id: 9, par: 0, queue: 'A', map: ['A> .'] }, game.config, 1, {
    emit: (e) => events.push(e), now: () => time, defer: (fn) => queue.push(fn),
  })
  time = 1700
  session.tap(0)
  time = 9999
  queue.forEach((fn) => fn())
  expect(last(events)).toMatchObject({ type: 'win', durationMs: 700 })
})

/** Level 3 once car 11 has left: the second move is the bad one, the rest lead to a loss. */
const LOSS_AFTER_11 = [11, 2, 6, 6, 3]
const WIN_AFTER_11 = [0, 3, 4, 6, 7, 8, 2, 10, 0, 1, 5, 9]

test('goes back to just before the move that lost the game (K-06)', () => {
  const { session, events, results } = play(3, LOSS_AFTER_11)
  expect(session.status.kind).toBe('lost')
  expect(session.canRewind).toBe(true)
  expect(session.rewind()).toBe(true)
  expect(session.state).toEqual(results[1]?.before)
  expect(session.status).toEqual({ kind: 'playing' })
  expect(session.canRewind).toBe(false)
  expect(last(events)).toEqual({ type: 'rewind', level: 3, attempt: 1, move: 2 })
})

test('a win after going back counts only the topples that were kept', () => {
  const { session, events } = play(3, LOSS_AFTER_11)
  session.rewind()
  for (const id of WIN_AFTER_11) session.tap(id)
  expect(session.stars).toBe(3)
  expect(last(events)).toMatchObject({ type: 'win', topples: 1, stars: 3 })
})

test('can go back again after losing again', () => {
  const { session, events } = play(3, [2, 0, 6, 7, 9])
  session.rewind()
  const again = [1, 4, 8, 5, 2, 7].map((id) => session.tap(id))
  // The fifth move of what was kept, not of everything the player tapped.
  expect(last(events)).toMatchObject({ type: 'lose', badMove: { move: 5, kind: 'topple' } })
  expect(session.rewind()).toBe(true)
  expect(session.state).toEqual(again[4]?.before)
  expect(last(events)).toMatchObject({ type: 'rewind', move: 5 })
  for (const id of [0, 1, 3, 5, 2, 7, 10, 6, 11, 9, 0]) session.tap(id)
  expect(last(events)).toMatchObject({ type: 'win', topples: 3, stars: 1 })
})

test('the hand comes back when the guided topple is undone', () => {
  // Toppled, car 1 faces the obstacle and nothing can move any more.
  const level: Level = { id: 9, par: 0, queue: 'BA', map: ['. . #', 'A> B^ .'], guide: { row: 1, col: 0 } }
  const { session, events } = start(level)
  session.tap(0)
  expect(session.guideCarId).toBeNull()
  expect(session.status).toEqual({ kind: 'lost', reason: 'stuck' })
  expect(session.rewind()).toBe(true)
  expect(session.guideCarId).toBe(0)
  for (const id of [1, 0]) session.tap(id)
  expect(last(events)).toMatchObject({ type: 'win', topples: 0, stars: 3 })
})

test.each([
  ['playing, before any bad move', 3, [11]],
  ['playing, after a bad move', 3, [2, 0]],
  ['won', 1, [0, 1, 2, 3, 4, 5, 6, 7]],
])('cannot go back while %s', (_name, levelId, ids) => {
  const { session, events } = play(levelId, ids)
  const { state, status } = session
  const logged = events.length
  expect(session.canRewind).toBe(false)
  expect(session.rewind()).toBe(false)
  expect(session.state).toBe(state)
  expect(session.status).toBe(status)
  expect(events).toHaveLength(logged)
})

test('cannot go back when no move is to blame', () => {
  const { session } = start({ id: 9, par: 0, queue: 'ABB', map: ['A> .', 'B> B<'] })
  session.tap(0)
  expect(session.status.kind).toBe('lost')
  expect(session.canRewind).toBe(false)
  expect(session.rewind()).toBe(false)
})

test('going back waits for all deferred work, which then cannot spoil the new state', () => {
  const queue: (() => void)[] = []
  const { session, events } = play(3, LOSS_AFTER_11, (fn) => queue.push(fn))
  const lostState = session.state
  // The bad move is known well before the last piece of work, the one that logs the loss.
  while (queue.length > 0) {
    expect(session.canRewind).toBe(false)
    expect(session.rewind()).toBe(false)
    expect(session.state).toBe(lostState)
    queue.shift()!()
  }
  expect(session.rewind()).toBe(true)
  for (const id of WIN_AFTER_11) session.tap(id)
  queue.forEach((fn) => fn())

  const direct = play(3, LOSS_AFTER_11)
  direct.session.rewind()
  for (const id of WIN_AFTER_11) direct.session.tap(id)
  expect(events).toEqual(direct.events)
  expect(events.filter((e) => e.type === 'topple').at(-1)).toMatchObject({ winnable: true })
})

/** Every bike leaves upwards, in this order, each with the customer next in line. */
function tapAll(colours: string) {
  const { session } = start({ id: 9, par: 0, queue: colours, map: [[...colours].map((c) => `${c}^`).join(' ')] })
  return [...colours].map((_, id) => session.tap(id)?.convoyAt)
}

test('the third departure in a row of one colour forms a convoy, then the count starts again (L-10)', () => {
  expect(tapAll('AAAA')).toEqual([null, null, 0, null])
  expect(tapAll('AAAAAA')).toEqual([null, null, 0, null, null, 0])
})

test('another colour in between breaks the convoy', () => {
  expect(tapAll('AABA')).toEqual([null, null, null, null])
  expect(tapAll('AABBB')).toEqual([null, null, null, null, 0])
})

test('a convoy can form in the middle of a tap', () => {
  const level: Level = { id: 9, par: 0, queue: 'CDBBB', map: ['B^ B^ B^ C^ D^'] }
  const session = new GameSession(level, { ...game.config, slots: 4 }, 1, {
    emit: () => {}, now: () => 0, defer: () => {},
  })
  const results = [0, 1, 2, 3].map((id) => session.tap(id))
  expect(results.map((r) => r?.convoyAt)).toEqual([null, null, null, 3])
  expect(results[3]?.outcome).toMatchObject({ departures: [{ carId: 3 }, { carId: 0 }, { carId: 1 }, { carId: 2 }] })
})

test('a bike that waits, a topple and a shake do not break the row', () => {
  // Car 4 topples car 5, which then blocks it.
  const { session } = start({ id: 9, par: 0, queue: 'AAABCC', map: ['A^ A^ A^ C^', '. B> C^ .'] })
  const results = [0, 1, 3, 4, 4, 2].map((id) => session.tap(id))
  expect(results.map((r) => r?.outcome.kind)).toEqual(['exit', 'exit', 'exit', 'topple', 'shake', 'exit'])
  expect(results.map((r) => r?.convoyAt)).toEqual([null, null, null, null, null, 0])
})

test('going back starts the count again', () => {
  // Cars 2 and 3 leave in a row, then car 0 topples car 1 for good.
  const { session } = start({ id: 9, par: 0, queue: 'BBBA', map: ['. . #', 'A> B^ .', 'B< . B>'] })
  for (const id of [2, 3, 0]) session.tap(id)
  expect(session.rewind()).toBe(true)
  expect(session.tap(1)).toMatchObject({ outcome: { kind: 'exit', departures: [{ carId: 1 }] }, convoyAt: null })
})
