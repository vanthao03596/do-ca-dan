import { expect, test } from 'vitest'
import { lossMessage, TEXT } from '../src/view/messages.ts'

test('explains each loss in one sentence (K-03)', () => {
  const config = { slots: 3, pickable: 2, maxTopples: 3 }
  expect(lossMessage('slots_full', config)).toBe('Hết chỗ chờ: 3 xe đang chờ không khớp màu 2 khách đầu hàng.')
  expect(lossMessage('stuck', config)).toBe('Kẹt cứng: không xe nào ra được và không còn cú đổ nào.')
})

test('puts the numbers into the texts', () => {
  expect([TEXT.won(3), TEXT.level(3, 5), TEXT.customers(10)]).toEqual(['Qua màn 3', 'Màn 3/5', 'Khách: 10'])
})
