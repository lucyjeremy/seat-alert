import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { findOpenCourses } from './findOpenCourses'

const now = Date.parse('2026-08-20T10:00:00+09:00')
const justNow = '2026-08-20T09:59:00+09:00'
const current = makeCourse({ id: 1, code: 'A', category: '교양', seatsCheckedAt: justNow })

function find(...others: Parameters<typeof makeCourse>[0][]) {
  const courses = others.map((other) => makeCourse({ code: 'B', seatsCheckedAt: justNow, ...other }))
  return findOpenCourses([current, ...courses], current, now).map((course) => course.id)
}

test('같은 과목의 다른 분반, 같은 영역, 나머지 순서로 보여준다', () => {
  expect(find({ id: 2, category: '전공' }, { id: 3, category: '교양' }, { id: 4, code: 'A' })).toEqual([4, 3, 2])
})

test('자리가 없거나, 지금 확인이 안 되거나, 오래전에 확인한 과목은 뺀다', () => {
  expect(
    find(
      { id: 2, seatsLeft: 0 },
      { id: 3, seatsUnknown: true },
      { id: 4, seatsCheckedAt: null },
      { id: 5, seatsCheckedAt: '2026-08-20T09:54:00+09:00' },
      { id: 6, seatsCheckedAt: '2026-08-20T09:56:00+09:00' },
    ),
  ).toEqual([6])
})

test('여섯 개까지만 보여준다', () => {
  expect(find(...Array.from({ length: 10 }, (_, index) => ({ id: index + 2 })))).toHaveLength(6)
})
