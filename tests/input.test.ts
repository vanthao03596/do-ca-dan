import { expect, test } from 'vitest'
import { parseStartParams } from '../src/view/input.ts'

test.each([
  ['', 0, false], ['?level=3', 2, false], ['?level=5&log=1', 4, true],
  ['?level=0', 0, false], ['?level=99', 0, false], ['?level=abc', 0, false],
])('start params %s', (search, levelIndex, showLog) => {
  expect(parseStartParams(search, 5)).toEqual({ levelIndex, showLog })
})
