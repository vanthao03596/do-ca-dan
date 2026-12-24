import { expect, test } from 'vitest'
import { loadSettings, saveSettings } from '../src/session/settings.ts'

const DEFAULTS = { sound: true, vibration: true }
const storing = (text: string | null) => ({ getItem: () => text })

test.each([
  ['nothing', null],
  ['broken text', '{oops'],
  ['null', 'null'],
  ['a number', '7'],
  ['a list', '[false, false]'],
  ['wrong types', '{"sound":"off","vibration":0}'],
  ['another object', '{"music":false}'],
])('both switches are on when %s is stored', (_name, text) => {
  expect(loadSettings(storing(text))).toEqual(DEFAULTS)
})

test('one unusable switch does not reset the other', () => {
  expect(loadSettings(storing('{"sound":false,"vibration":"off"}'))).toEqual({ sound: false, vibration: true })
})

test.each([
  { sound: false, vibration: true },
  { sound: true, vibration: false },
  { sound: false, vibration: false },
  { sound: true, vibration: true },
])('%o comes back as it was saved', (settings) => {
  const values = new Map<string, string>()
  saveSettings({ setItem: (key, value) => { values.set(key, value) } }, settings)
  expect([...values.keys()]).toEqual(['do-ca-dan:settings'])
  expect(loadSettings({ getItem: (key) => values.get(key) ?? null })).toEqual(settings)
})

test('blocked storage means both on, not an error', () => {
  const deny = () => { throw new Error('denied') }
  expect(loadSettings(null)).toEqual(DEFAULTS)
  expect(loadSettings({ getItem: deny })).toEqual(DEFAULTS)
  expect(() => saveSettings(null, DEFAULTS)).not.toThrow()
  expect(() => saveSettings({ setItem: deny }, DEFAULTS)).not.toThrow()
})
