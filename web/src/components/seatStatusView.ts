import type { SeatStatus } from '../lib/seatStatus'

// 여석 상태마다 보여줄 글자와 색
export const STATUS_VIEW: Record<SeatStatus, { label: string; labelClass: string; numberClass: string }> = {
  unknown: { label: '지금 확인 안 됨', labelClass: 'text-warn', numberClass: 'text-faint' },
  unchecked: { label: '찜하면 여석을 확인해요', labelClass: 'text-sub', numberClass: 'text-faint' },
  full: { label: '자리 없음', labelClass: 'text-sub', numberClass: 'text-faint' },
  few: { label: '얼마 안 남음', labelClass: 'text-warn', numberClass: 'text-ink' },
  open: { label: '자리 있음', labelClass: 'text-good', numberClass: 'text-ink' },
}
