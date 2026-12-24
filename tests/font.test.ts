import { expect, test } from 'vitest'
import boldFont from '../src/assets/ui-bold.xml?raw'
import font from '../src/assets/ui.xml?raw'
import { HINT_KEYS } from '../src/rules/types.ts'
import { helpPages, hintMessage, lossMessage, TEXT } from '../src/view/messages.ts'
import { game } from './helpers.ts'

const DIGITS = Array.from({ length: 10 }, (_, n) => n)

const shown = [
  ...Object.values(TEXT).flatMap((text) => (typeof text === 'function' ? DIGITS.map(text) : text)),
  ...(['slots_full', 'stuck'] as const).map((reason) => lossMessage(reason, game.config)),
  ...HINT_KEYS.map((say) => hintMessage(say, game.config)),
  ...helpPages(game.config),
]

function charsOf(xml: string): Set<number> {
  return new Set([...xml.matchAll(/<char id="(\d+)"/g)].map(([, id]) => Number(id)))
}

test('both fonts have every character the game shows', () => {
  for (const chars of [charsOf(font), charsOf(boldFont)]) {
    expect([...new Set(shown.join(''))].filter((c) => !chars.has(c.codePointAt(0)!))).toEqual([])
  }
  expect(shown.join('')).toBe(shown.join('').normalize('NFC'))
})
