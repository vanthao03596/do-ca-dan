import { expect, test } from 'vitest'
import { createState, parseLevels } from '../src/rules/level.ts'
import { KEPT } from '../tools/levels/curve.ts'
import { game } from './helpers.ts'

const valid = () => ({
  config: { slots: 3, pickable: 2, maxTopples: 3 },
  levels: [{ id: 7, par: 0, queue: 'AB', map: ['A> .', '# Bv'] }],
})

test('ships fifty levels, with the handmade ones in their places', () => {
  expect(game.config).toEqual({ slots: 3, pickable: 2, maxTopples: 3 })
  expect(game.levels.map((l) => l.id)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1))
  const handmade = game.levels.filter((l) => KEPT.includes(l.id))
  expect(handmade.map((l) => createState(l, game.config).cars.length)).toEqual([8, 10, 12, 14, 16])
})

test('only the first two levels have a guide (M-04)', () => {
  expect(game.levels.map((l) => l.guide)).toEqual([
    [{ say: 'tap', car: { row: 0, col: 5 } }, { say: 'match' }, { say: 'slots' }],
    [{ say: 'hold', car: { row: 1, col: 5 } }, { say: 'topple', car: { row: 1, col: 5 } }],
    ...game.levels.slice(2).map(() => undefined),
  ])
})

test('creates the starting state', () => {
  const { config, levels } = parseLevels(valid())
  expect(createState(levels[0], config)).toEqual({
    rows: 2, cols: 2, pickable: 2, topplesLeft: 3,
    obstacles: [{ row: 1, col: 0 }],
    cars: [
      { id: 0, color: 'A', dir: '>', row: 0, col: 0 },
      { id: 1, color: 'B', dir: 'v', row: 1, col: 1 },
    ],
    slots: [null, null, null],
    queue: ['A', 'B'],
  })
})

test.each([
  ['ragged rows', { map: ['A> .', 'Bv'] }],
  ['unknown token', { map: ['A> x', '# Bv'] }],
  ['unknown colour', { map: ['E> .', '# Bv'] }],
  ['cars and customers do not match (L-06)', { queue: 'AA' }],
])('rejects %s and names the level', (_name, patch) => {
  const data = valid()
  Object.assign(data.levels[0], patch)
  expect(() => parseLevels(data)).toThrow(/level 7/i)
})

test.each([
  ['a missing par', { par: undefined }],
  ['a missing queue', { queue: undefined }],
  ['a map that is not a list of rows', { map: 'A> Bv' }],
  ['an empty map', { map: [], queue: '' }],
])('rejects %s and names the level', (_name, patch) => {
  const data = valid()
  Object.assign(data.levels[0], patch)
  expect(() => parseLevels(data)).toThrow(/^Level 7: /)
})

test.each([
  ['that is not a list', { say: 'tap', row: 0, col: 0 }],
  ['without steps', []],
  ['with a step that is not an object', ['tap']],
  ['with a step that says nothing', [{ row: 0, col: 0 }]],
  ['with an unknown step', [{ say: 'wave' }]],
  ['with a step named like a built-in property', [{ say: 'toString' }]],
  ['with a tap without a car', [{ say: 'tap' }]],
  ['with a hold without a car', [{ say: 'match' }, { say: 'hold', row: 0 }]],
  ['with a topple without a car', [{ say: 'topple' }]],
  ['with a tap on an empty cell', [{ say: 'tap', row: 0, col: 1 }]],
  ['with a hold on an obstacle', [{ say: 'hold', row: 1, col: 0 }]],
  ['with a topple outside the yard', [{ say: 'topple', row: 5, col: 5 }]],
  ['with a match that has a car', [{ say: 'match', row: 0, col: 0 }]],
  ['with a slots step that has a column', [{ say: 'slots', col: 0 }]],
])('rejects a guide %s and names the level', (_name, guide) => {
  const data = valid()
  Object.assign(data.levels[0], { guide })
  expect(() => parseLevels(data)).toThrow(/^Level 7: "?guide/)
})

test.each([
  ['null', null, /config/],
  ['no config', { levels: [] }, /config/],
  ['a config value that is not a number', { config: { slots: '3', pickable: 2, maxTopples: 3 }, levels: [] }, /config\.slots/],
  ['no levels list', { config: valid().config }, /levels/],
  ['a level without an id', { config: valid().config, levels: [{}] }, /id/],
])('rejects a file with %s', (_name, data, message) => {
  expect(() => parseLevels(data)).toThrow(message)
})
