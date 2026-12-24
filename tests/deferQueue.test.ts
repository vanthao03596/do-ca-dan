import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createDeferQueue } from '../src/session/deferQueue.ts'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('runs each function in order, a full delay after it was added', () => {
  const ran: string[] = []
  const queue = createDeferQueue(250)
  queue.defer(() => ran.push('a'))
  vi.advanceTimersByTime(100)
  queue.defer(() => ran.push('b'))
  queue.defer(() => ran.push('c'))

  vi.advanceTimersByTime(149)
  expect(ran).toEqual([])
  vi.advanceTimersByTime(1)
  expect(ran).toEqual(['a'])
  vi.advanceTimersByTime(100)
  expect(ran).toEqual(['a', 'b', 'c'])
})

test('flush runs what is pending at once, and nothing runs twice', () => {
  const ran: string[] = []
  const queue = createDeferQueue(250)
  queue.defer(() => ran.push('a'))
  vi.advanceTimersByTime(250)
  queue.defer(() => ran.push('b'))
  queue.defer(() => ran.push('c'))

  queue.flush()
  expect(ran).toEqual(['a', 'b', 'c'])
  queue.flush()
  vi.runAllTimers()
  expect(ran).toEqual(['a', 'b', 'c'])
})

test('a function added after a flush still waits its full delay', () => {
  const ran: string[] = []
  const queue = createDeferQueue(250)
  queue.defer(() => ran.push('a'))
  vi.advanceTimersByTime(100)
  queue.flush()
  queue.defer(() => ran.push('b'))
  vi.advanceTimersByTime(249)
  expect(ran).toEqual(['a'])
  vi.advanceTimersByTime(1)
  expect(ran).toEqual(['a', 'b'])
})
