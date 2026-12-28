import type { Course } from '../types/course'

// 여석 상태. 이 넷 말고 다른 글자를 돌려주면 TypeScript가 막아 준다.
export type SeatStatus = 'unknown' | 'full' | 'few' | 'open'

// 과목 하나를 받아서 카드에 보여줄 여석 상태를 돌려준다.
export function getSeatStatus(course: Course): SeatStatus {
  if (course.seatsUnknown) return 'unknown'

  if (course.seatsLeft === 0) return 'full'

  if (course.seatsLeft <= 3) return 'few'

  return 'open'
}
