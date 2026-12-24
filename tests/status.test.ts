import { expect, test } from 'vitest'
import { getStatus, starsFor } from '../src/rules/status.ts'
import { applyTap } from '../src/rules/tap.ts'
import type { GameState } from '../src/rules/types.ts'
import { make } from './helpers.ts'

const five = ['A> .', 'A> .', 'A> .', 'B> .', 'B> .']
const after = (s: GameState, ids: number[]) => getStatus(ids.reduce((x, id) => applyTap(x, id)!.state, s))

test('wins when every car has left', () => {
  expect(after(make(['A> .'], 'A'), [0])).toEqual({ kind: 'won' })
})
test('loses when three waiting cars match nobody (K-01)', () => {
  expect(after(make(five, 'BBAAA'), [0, 1, 2])).toEqual({ kind: 'lost', reason: 'slots_full' })
})
test('filling the last slot is fine when that car matches (K-04)', () => {
  expect(after(make(five, 'BBAAA'), [0, 1, 3])).toEqual({ kind: 'playing' })
})
test('loses when no car can leave or topple (K-02)', () => {
  expect(getStatus(make(['A> B<'], 'AB'))).toEqual({ kind: 'lost', reason: 'stuck' })
})
test('is stuck only once the topples run out (K-02)', () => {
  const map = ['A> Bv .', '. A^ .']
  expect(getStatus(make(map, 'ABA'))).toEqual({ kind: 'playing' })
  expect(getStatus(make(map, 'ABA', { maxTopples: 0 }))).toEqual({ kind: 'lost', reason: 'stuck' })
})
test.each([[0, 0, 3], [1, 0, 2], [2, 0, 1], [3, 0, 1], [2, 2, 3], [3, 2, 2]])(
  '%i topples against par %i gives %i stars', (n, par, stars) => {
    expect(starsFor(n, par)).toBe(stars)
  })
