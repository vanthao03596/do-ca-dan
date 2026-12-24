import type { LossReason } from '../rules/status.ts'
import type { HintKey, RulesConfig } from '../rules/types.ts'

/** Every text on the screen, besides `lossMessage`, `hintMessage` and `helpPages`. */
export const TEXT = {
  restart: 'Chơi lại',
  exportLog: 'Xuất log',
  undo: 'Lùi lại',
  next: 'Màn tiếp',
  toppleLabel: 'Đổ',
  praise: 'Đúng rồi!',
  help: 'Cách chơi',
  levels: 'Chọn màn',
  nextPage: 'Tiếp',
  close: 'Đóng',
  play: 'Chơi thôi',
  lost: 'Thua rồi',
  lastWon: 'Hết màn rồi!',
  loadError: 'Không tải được hình. Kiểm tra mạng rồi tải lại trang.',
  won: (levelId: number) => `Qua màn ${levelId}`,
  level: (levelId: number, count: number) => `Màn ${levelId}/${count}`,
  passed: (won: number, count: number) => `Đã qua ${won}/${count} màn`,
  customers: (left: number) => `Khách: ${left}`,
}

/** Says in one sentence why the game was lost. */
export function lossMessage(reason: LossReason, { slots, pickable }: RulesConfig): string {
  switch (reason) {
    case 'slots_full': return `Hết chỗ chờ: ${slots} xe đang chờ không khớp màu ${pickable} khách đầu hàng.`
    case 'stuck': return 'Kẹt cứng: không xe nào ra được và không còn cú đổ nào.'
  }
}

/** What the parking guard says at each step. */
export function hintMessage(say: HintKey, { slots, pickable, maxTopples }: RulesConfig): string {
  switch (say) {
    case 'tap': return 'Chạm vào xe này để xe chạy ra đón khách.'
    case 'match': return `Khách lên xe cùng màu mũ. Chỉ ${pickable} người trước rào được đón.`
    case 'slots': return `Xe chưa có khách thì chờ ở đây. Đủ ${slots} xe mà không ai khớp là thua.`
    case 'hold': return 'Xe này bị chặn. Nhấn giữ để xem trước nó sẽ húc đổ những xe nào.'
    case 'topple': return `Giờ chạm để húc: cả hàng đổ sang một ô. Mỗi màn được đổ ${maxTopples} lần.`
  }
}

/** The words on the pages of the help panel. */
export function helpPages({ slots, maxTopples }: RulesConfig): [string, string, string, string] {
  return [
    'Chạm xe để xe chạy thẳng ra. Khách trước rào lên xe cùng màu mũ.',
    `Xe chưa có khách thì vào chỗ chờ. Đủ ${slots} xe mà không ai khớp là thua.`,
    `Húc ngang thì cả hàng xe đổ sang một ô, nếu phía sau còn trống. Mỗi màn đổ được ${maxTopples} lần.`,
    'Nhấn giữ một xe để xem trước nó chạy tới đâu, hay sẽ làm đổ xe nào.',
  ]
}
