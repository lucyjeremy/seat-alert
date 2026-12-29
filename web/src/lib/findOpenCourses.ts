import type { Course } from '../types/course'
import { isOpenNow } from './isOpenNow'

const LIMIT = 6

// 지금 자리 있는 다른 과목. 같은 과목의 다른 분반, 같은 영역, 나머지 순서로 보여준다.
export function findOpenCourses(courses: Course[], current: Course, now = Date.now()): Course[] {
  function getOrder(course: Course): number {
    if (course.code === current.code) return 0
    return course.category === current.category ? 1 : 2
  }

  return courses
    .filter((course) => course.id !== current.id && isOpenNow(course, now))
    .sort((a, b) => getOrder(a) - getOrder(b))
    .slice(0, LIMIT)
}
