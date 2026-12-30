import type { Course } from '../types/course'

// 이보다 오래전에 확인한 여석은 '지금' 것이라고 말할 수 없다.
const MAX_AGE_MS = 5 * 60_000

// 여석을 방금 확인했는지. 아무도 찜하지 않은 과목은 서버가 확인하지 않는다.
export function isCheckedNow(course: Course, now = Date.now()): boolean {
  if (course.seatsUnknown || !course.seatsCheckedAt) return false
  return now - Date.parse(course.seatsCheckedAt) <= MAX_AGE_MS
}

export function isOpenNow(course: Course, now: number): boolean {
  return isCheckedNow(course, now) && course.seatsLeft > 0
}
