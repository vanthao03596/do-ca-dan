import type { LossReason } from '../rules/status.ts'
import type { RulesConfig } from '../rules/types.ts'

/** Every text on the screen, besides `lossMessage`. */
export const TEXT = {
  restart: 'Chơi lại',
  exportLog: 'Xuất log',
  undo: 'Lùi lại',
  next: 'Màn tiếp',
  fromFirst: 'Chơi lại từ màn 1',
  toppleLabel: 'Đổ',
  lost: 'Thua rồi',
  lastWon: 'Hết màn rồi!',
  loadError: 'Không tải được hình. Kiểm tra mạng rồi tải lại trang.',
  won: (levelId: number) => `Qua màn ${levelId}`,
  level: (levelId: number, count: number) => `Màn ${levelId}/${count}`,
  customers: (left: number) => `Khách: ${left}`,
}

/** Says in one sentence why the game was lost. */
export function lossMessage(reason: LossReason, { slots, pickable }: RulesConfig): string {
  switch (reason) {
    case 'slots_full': return `Hết chỗ chờ: ${slots} xe đang chờ không khớp màu ${pickable} khách đầu hàng.`
    case 'stuck': return 'Kẹt cứng: không xe nào ra được và không còn cú đổ nào.'
  }
}
