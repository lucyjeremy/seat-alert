import type { Course } from '../types/course'

// 이보다 오래전에 확인한 여석은 '지금' 있다고 말할 수 없다.
const MAX_AGE_MS = 5 * 60_000
const LIMIT = 6

// 지금 자리 있는 다른 과목. 같은 과목의 다른 분반, 같은 영역, 나머지 순서로 보여준다.
export function findOpenCourses(courses: Course[], current: Course, now = Date.now()): Course[] {
  function isOpenNow(course: Course): boolean {
    if (course.seatsUnknown || course.seatsLeft === 0 || !course.seatsCheckedAt) return false
    return now - Date.parse(course.seatsCheckedAt) <= MAX_AGE_MS
  }

  function getOrder(course: Course): number {
    if (course.code === current.code) return 0
    return course.category === current.category ? 1 : 2
  }

  return courses
    .filter((course) => course.id !== current.id && isOpenNow(course))
    .sort((a, b) => getOrder(a) - getOrder(b))
    .slice(0, LIMIT)
}
