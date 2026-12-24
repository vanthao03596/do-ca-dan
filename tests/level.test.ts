import { expect, test } from 'vitest'
import { createState, parseLevels } from '../src/rules/level.ts'
import { game } from './helpers.ts'

const valid = () => ({
  config: { slots: 3, pickable: 2, maxTopples: 3 },
  levels: [{ id: 7, par: 0, queue: 'AB', map: ['A> .', '# Bv'] }],
})

test('ships the five trial levels first', () => {
  expect(game.config).toEqual({ slots: 3, pickable: 2, maxTopples: 3 })
  expect(game.levels.slice(0, 5).map((l) => l.id)).toEqual([1, 2, 3, 4, 5])
  expect(game.levels.slice(0, 5).map((l) => createState(l, game.config).cars.length)).toEqual([8, 10, 12, 14, 16])
  expect(game.levels[1].guide).toEqual({ row: 1, col: 5 })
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
  ['guide points at an empty cell', { guide: { row: 0, col: 1 } }],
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
  ['null', null, /config/],
  ['no config', { levels: [] }, /config/],
  ['a config value that is not a number', { config: { slots: '3', pickable: 2, maxTopples: 3 }, levels: [] }, /config\.slots/],
  ['no levels list', { config: valid().config }, /levels/],
  ['a level without an id', { config: valid().config, levels: [{}] }, /id/],
])('rejects a file with %s', (_name, data, message) => {
  expect(() => parseLevels(data)).toThrow(message)
})
