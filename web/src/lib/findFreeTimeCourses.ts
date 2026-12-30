import type { Course } from '../types/course'
import { isCheckedNow, isOpenNow } from './isOpenNow'
import { overlaps, parseSchedule } from './schedule'
import type { TimeSlot } from './schedule'

type FreeTimeCourses = {
  open: Course[] // 빈 시간에 들어가고 지금 자리도 있는 과목
  full: Course[] // 빈 시간에 들어가지만 지금은 꽉 찬 과목
  unchecked: Course[] // 빈 시간에 들어가지만 아무도 찜하지 않아서 여석을 모르는 과목
  noTimeCount: number // 강의시간을 읽을 수 없어서 뺀 과목 수
}

// busy는 내 수업 시간. 과목의 모든 시간이 내 수업과 하나도 안 겹쳐야 빈 시간에 들어간다.
export function findFreeTimeCourses(courses: Course[], busy: TimeSlot[], now = Date.now()): FreeTimeCourses {
  const result: FreeTimeCourses = { open: [], full: [], unchecked: [], noTimeCount: 0 }

  for (const course of courses) {
    const slots = parseSchedule(course.schedule)
    if (!slots) {
      result.noTimeCount++
      continue
    }
    if (slots.some((slot) => busy.some((mine) => overlaps(slot, mine)))) continue

    if (isOpenNow(course, now)) result.open.push(course)
    else if (isCheckedNow(course, now)) result.full.push(course)
    else result.unchecked.push(course)
  }
  return result
}
