import type { Course } from '../types/course'
import { isCheckedNow } from './isOpenNow'

// 여석 상태. 이 다섯 말고 다른 글자를 돌려주면 TypeScript가 막아 준다.
export type SeatStatus =
  | 'unknown' // 서버가 읽으려고 했는데 계속 못 읽음
  | 'unchecked' // 아무도 찜하지 않아서 서버가 확인하지 않음
  | 'full'
  | 'few'
  | 'open'

// 과목 하나를 받아서 카드에 보여줄 여석 상태를 돌려준다.
export function getSeatStatus(course: Course, now = Date.now()): SeatStatus {
  if (course.seatsUnknown) return 'unknown'

  if (!isCheckedNow(course, now)) return 'unchecked'

  if (course.seatsLeft === 0) return 'full'

  if (course.seatsLeft <= 3) return 'few'

  return 'open'
}
