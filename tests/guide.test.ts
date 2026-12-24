import { expect, test } from 'vitest'
import type { GuideStep } from '../src/rules/types.ts'
import { currentStep, stepsDone } from '../src/session/guide.ts'

const lesson: GuideStep[] = [{ say: 'tap', car: { row: 0, col: 0 } }, { say: 'match' }, { say: 'slots' }]

test.each([[0, 'tap'], [1, 'match'], [2, 'slots'], [3, undefined]])('after %i exits it says %s', (exits, say) => {
  expect(currentStep(lesson, { exits, topples: 0, previews: 0 })?.say).toBe(say)
})

test('previews and topples do not end the steps that wait for an exit', () => {
  expect(currentStep(lesson, { exits: 0, topples: 2, previews: 2 })?.say).toBe('tap')
})

test('knocking the row over at once also ends the lesson on holding', () => {
  const steps: GuideStep[] = [{ say: 'hold', car: { row: 0, col: 0 } }, { say: 'topple', car: { row: 0, col: 0 } }]
  expect(currentStep(steps, { exits: 5, topples: 0, previews: 0 })?.say).toBe('hold')
  expect(currentStep(steps, { exits: 0, topples: 0, previews: 1 })?.say).toBe('topple')
  expect(currentStep(steps, { exits: 0, topples: 1, previews: 0 })).toBeNull()
})

test('a step on holding in between does not count as an exit', () => {
  const steps: GuideStep[] = [{ say: 'match' }, { say: 'hold', car: { row: 0, col: 0 } }, { say: 'slots' }]
  expect(currentStep(steps, { exits: 1, topples: 0, previews: 1 })?.say).toBe('slots')
  expect(currentStep(steps, { exits: 2, topples: 0, previews: 1 })).toBeNull()
})

test('no steps, nothing to say', () => {
  expect(currentStep([], { exits: 0, topples: 0, previews: 0 })).toBeNull()
})

test('counts the steps from the start that are done', () => {
  const count = (exits: number) => stepsDone(lesson, { exits, topples: 0, previews: 0 })
  expect([0, 1, 2, 3, 4].map(count)).toEqual([0, 1, 2, 3, 3])
  const steps: GuideStep[] = [{ say: 'hold', car: { row: 0, col: 0 } }, { say: 'topple', car: { row: 0, col: 0 } }]
  expect(stepsDone(steps, { exits: 5, topples: 0, previews: 0 })).toBe(0)
  expect(stepsDone(steps, { exits: 0, topples: 0, previews: 1 })).toBe(1)
  expect(stepsDone(steps, { exits: 0, topples: 1, previews: 0 })).toBe(2)
  expect(stepsDone([], { exits: 1, topples: 1, previews: 1 })).toBe(0)
})

test('a step that is done does not count while one before it is not', () => {
  expect(stepsDone([{ say: 'match' }, { say: 'topple', car: { row: 0, col: 0 } }], { exits: 0, topples: 1, previews: 0 }))
    .toBe(0)
})
