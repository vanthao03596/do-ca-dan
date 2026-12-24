import { expect, test } from 'vitest'
import { HINT_KEYS } from '../src/rules/types.ts'
import { helpPages, hintMessage, lossMessage, TEXT } from '../src/view/messages.ts'
import { game } from './helpers.ts'

test('explains each loss in one sentence (K-03)', () => {
  const config = { slots: 3, pickable: 2, maxTopples: 3 }
  expect(lossMessage('slots_full', config)).toBe('Hết chỗ chờ: 3 xe đang chờ không khớp màu 2 khách đầu hàng.')
  expect(lossMessage('stuck', config)).toBe('Kẹt cứng: không xe nào ra được và không còn cú đổ nào.')
})

test('puts the numbers into the texts', () => {
  expect([TEXT.won(3), TEXT.level(3, 5), TEXT.customers(10)]).toEqual(['Qua màn 3', 'Màn 3/5', 'Khách: 10'])
})

test('names the level picker and counts the levels won', () => {
  expect([TEXT.levels, TEXT.passed(17, 50)]).toEqual(['Chọn màn', 'Đã qua 17/50 màn'])
})

test.each([
  ['tap', 'Chạm vào xe này để xe chạy ra đón khách.'],
  ['match', 'Khách lên xe cùng màu mũ. Chỉ 2 người trước rào được đón.'],
  ['slots', 'Xe chưa có khách thì chờ ở đây. Đủ 3 xe mà không ai khớp là thua.'],
  ['hold', 'Xe này bị chặn. Nhấn giữ để xem trước nó sẽ húc đổ những xe nào.'],
  ['topple', 'Giờ chạm để húc: cả hàng đổ sang một ô. Mỗi màn được đổ 3 lần.'],
] as const)('the guide has words for %s', (say, words) => {
  expect(hintMessage(say, { slots: 3, pickable: 2, maxTopples: 3 })).toBe(words)
})

test('the words of the guide take their numbers from the config (T-03)', () => {
  const config = { slots: 4, pickable: 5, maxTopples: 6 }
  expect(hintMessage('match', config)).toContain('Chỉ 5 người')
  expect(hintMessage('slots', config)).toContain('Đủ 4 xe')
  expect(hintMessage('topple', config)).toContain('đổ 6 lần')
})

test('the help panel explains the rules in four pages', () => {
  expect([TEXT.help, TEXT.nextPage, TEXT.close, TEXT.play]).toEqual(['Cách chơi', 'Tiếp', 'Đóng', 'Chơi thôi'])
  expect(helpPages({ slots: 3, pickable: 2, maxTopples: 3 })).toEqual([
    'Chạm xe để xe chạy thẳng ra. Khách trước rào lên xe cùng màu mũ.',
    'Xe chưa có khách thì vào chỗ chờ. Đủ 3 xe mà không ai khớp là thua.',
    'Húc ngang thì cả hàng xe đổ sang một ô, nếu phía sau còn trống. Mỗi màn đổ được 3 lần.',
    'Nhấn giữ một xe để xem trước nó chạy tới đâu, hay sẽ làm đổ xe nào.',
  ])
})

test('the help panel takes its numbers from the config (T-03)', () => {
  const pages = helpPages({ slots: 4, pickable: 5, maxTopples: 6 })
  expect(pages[1]).toContain('Đủ 4 xe')
  expect(pages[2]).toContain('đổ được 6 lần')
})

/** How many lines a text takes when every letter is 8 pixels wide. */
const lines = (text: string, width: number) => text.split(' ').reduce(({ count, used }, word) => {
  const next = used === 0 ? word.length : used + 1 + word.length
  return next * 8 <= width ? { count, used: next } : { count: count + 1, used: word.length }
}, { count: 1, used: 0 }).count

test.each(HINT_KEYS)('the words for %s fit the strip', (say) => {
  expect(lines(hintMessage(say, game.config), 286)).toBeLessThanOrEqual(2)
})

test.each(helpPages(game.config))('fits its page of the help panel: %s', (words) => {
  expect(lines(words, 300)).toBeLessThanOrEqual(3)
})
