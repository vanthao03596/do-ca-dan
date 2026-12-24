import type { LossReason } from '../rules/status.ts'
import type { RulesConfig } from '../rules/types.ts'

export const TEXT = {
  loadError: 'Không tải được hình. Kiểm tra mạng rồi tải lại trang.',
  undo: 'Lùi lại',
}

/** Says in one sentence why the game was lost. */
export function lossMessage(reason: LossReason, { slots, pickable }: RulesConfig): string {
  switch (reason) {
    case 'slots_full': return `Hết chỗ chờ: ${slots} xe đang chờ không khớp màu ${pickable} khách đầu hàng.`
    case 'stuck': return 'Kẹt cứng: không xe nào ra được và không còn cú đổ nào.'
  }
}
