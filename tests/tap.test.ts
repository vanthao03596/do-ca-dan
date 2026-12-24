import { expect, test } from 'vitest'
import { applyTap } from '../src/rules/tap.ts'
import type { GameState } from '../src/rules/types.ts'
import { make } from './helpers.ts'

const tapAll = (state: GameState, ids: number[]) =>
  ids.reduce((s, id) => applyTap(s, id)!.state, state)

test('a clear car takes the first slot and leaves with its customer (L-02, L-05)', () => {
  const { state, outcome } = applyTap(make(['A> . .'], 'A'), 0)!
  expect(outcome).toEqual({
    kind: 'exit', carId: 0, slot: 0,
    path: [{ row: 0, col: 1 }, { row: 0, col: 2 }],
    departures: [{ carId: 0, slot: 0, queueIndex: 0 }],
  })
  expect(state).toMatchObject({ cars: [], slots: [null, null, null], queue: [], topplesLeft: 3 })
})

test('a customer outside the first two is not picked up (L-04), then matching chains (L-05)', () => {
  const start = make(['A> .', 'B> .', 'C> .'], 'BCA')
  const first = applyTap(start, 0)!
  expect(first.outcome).toMatchObject({ slot: 0, departures: [] })
  const second = applyTap(first.state, 1)!
  expect(second.outcome).toMatchObject({
    slot: 1,
    departures: [{ carId: 1, slot: 1, queueIndex: 0 }, { carId: 0, slot: 0, queueIndex: 1 }],
  })
  expect(second.state.queue).toEqual(['C'])
})

test('reuses the first free slot', () => {
  const s = tapAll(make(['A> .', 'B> .', 'C> .', 'D> .', 'C> .'], 'DCACB'), [0, 1, 2])
  expect(s.slots.map((c) => c?.id ?? null)).toEqual([null, 1, null])
  expect(applyTap(s, 3)!.outcome).toMatchObject({ slot: 0 })
})

test('ignores a car that already left', () => {
  const s = tapAll(make(['A> .', 'B> .'], 'AB'), [0])
  expect(applyTap(s, 0)).toBeNull()
})

const at = (s: GameState, id: number) => { const c = s.cars.find((x) => x.id === id)!; return [c.row, c.col] }

test('topples the whole row and opens the way below (Đ-01 to Đ-05)', () => {
  const start = make(['. . . . . .', 'A> . B^ B^ B^ .', '. . C^ . . .'], 'ABBBC')
  const { state, outcome } = applyTap(start, 0)!
  expect(outcome).toEqual({ kind: 'topple', carId: 0, path: [{ row: 1, col: 1 }], toppled: [1, 2, 3] })
  expect([0, 1, 2, 3].map((id) => at(state, id))).toEqual([[1, 0], [1, 3], [1, 4], [1, 5]])
  expect(state.cars.find((c) => c.id === 1)).toMatchObject({ color: 'B', dir: '^' })
  expect(state.topplesLeft).toBe(2)
  expect(applyTap(state, 4)!.outcome.kind).toBe('exit')
})

test.each([
  ['down', ['Av', 'B>', '.'], 0, 1, [2, 0]],
  ['left', ['. B^ A<'], 1, 0, [0, 0]],
  ['up', ['.', 'B<', 'A^'], 1, 0, [0, 0]],
])('topples when ramming %s', (_n, map, rammer, moved, cell) => {
  expect(at(applyTap(make(map, 'AB'), rammer)!.state, moved)).toEqual(cell)
})

test('only the group before a gap moves (edge case)', () => {
  const { state } = applyTap(make(['A> B^ . C^ .'], 'ABC'), 0)!
  expect([at(state, 1), at(state, 2)]).toEqual([[0, 2], [0, 3]])
})

test('ramming from afar equals ramming up close (edge case)', () => {
  const { state } = applyTap(make(['A> . . B^ .'], 'AB'), 0)!
  expect([at(state, 0), at(state, 1)]).toEqual([[0, 0], [0, 4]])
})

test.each([
  ['head-on', 'A> B< .', 'AB', 1],
  ['head-on from afar', 'A> . . B<', 'AB', 3],
  ['tail', 'A> B> .', 'AB', 1],
  ['obstacle first', 'A> # .', 'A', 1],
  // The cell behind the row, not the car that was hit: the row itself would topple.
  ['lot edge behind the row', 'A> . B^', 'AB', 3],
  ['obstacle behind the row', 'A> B^ #', 'AB', 2],
  ['same-axis car behind the row', 'A> B^ C> .', 'ABC', 2],
])('shakes, changes nothing and names the blocker: %s (Đ-06)', (_n, row, queue, col) => {
  const start = make([row], queue)
  const result = applyTap(start, 0)!
  expect(result.outcome).toMatchObject({ kind: 'shake', reason: 'blocked', blocker: { row: 0, col } })
  expect(result.state).toBe(start)
})

test('tells running out of topples apart from being blocked', () => {
  const none = { maxTopples: 0 }
  expect(applyTap(make(['A> B^ .'], 'AB', none), 0)!.outcome).toMatchObject({ kind: 'shake', reason: 'no_topples' })
  expect(applyTap(make(['A> . B^'], 'AB', none), 0)!.outcome).toMatchObject({ kind: 'shake', reason: 'blocked' })
})

test('ignores a tap when every slot is taken', () => {
  const full = tapAll(make(['A> .', 'A> .', 'A> .', 'B> .'], 'CCB'), [0, 1, 2])
  expect(full.slots.map((c) => c?.id)).toEqual([0, 1, 2])
  expect(applyTap(full, 3)).toBeNull()
})

test('the front customer goes first when both match', () => {
  expect(applyTap(make(['A> .', 'A> .'], 'AA'), 0)!.outcome).toMatchObject({
    departures: [{ carId: 0, slot: 0, queueIndex: 0 }],
  })
})

test('the lowest slot goes first when several cars match', () => {
  const waiting = tapAll(make(['A> .', 'A> .', 'B> .'], 'BCAA', { pickable: 1 }), [0, 1])
  const { outcome } = applyTap({ ...waiting, queue: ['B', 'A', 'A'], pickable: 2 }, 2)!
  expect(outcome).toMatchObject({
    departures: [
      { carId: 0, slot: 0, queueIndex: 1 },
      { carId: 1, slot: 1, queueIndex: 1 },
      { carId: 2, slot: 2, queueIndex: 0 },
    ],
  })
})

test.each([
  ['exit', ['A> .'], 'A'],
  ['topple', ['A> B^ .'], 'AB'],
])('does not modify its input: %s', (kind, map, queue) => {
  const start = make(map, queue)
  const before = structuredClone(start)
  expect(applyTap(start, 0)!.outcome.kind).toBe(kind)
  expect(start).toEqual(before)
})
