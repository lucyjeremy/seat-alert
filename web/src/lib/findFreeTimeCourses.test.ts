import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { findFreeTimeCourses } from './findFreeTimeCourses'
import { parseSchedule } from './schedule'

const now = Date.parse('2026-08-20T10:00:00+09:00')
const justNow = '2026-08-20T09:59:00+09:00'
const busy = parseSchedule('월수10:30-11:45')!

function find(...others: Parameters<typeof makeCourse>[0][]) {
  const courses = others.map((other, index) => makeCourse({ id: index + 1, seatsCheckedAt: justNow, ...other }))
  const { open, full, unchecked, noTimeCount } = findFreeTimeCourses(courses, busy, now)
  return {
    open: open.map((c) => c.id),
    full: full.map((c) => c.id),
    unchecked: unchecked.map((c) => c.id),
    noTimeCount,
  }
}

test('내 수업과 하루라도 겹치면 뺀다', () => {
  expect(
    find({ schedule: '월수10:30-11:45(가상관1)' }, { schedule: '수금11:00-12:15(가상관1)' }, { schedule: '화목10:30-11:45(가상관1)' }),
  ).toEqual({ open: [3], full: [], unchecked: [], noTimeCount: 0 })
})

test('꽉 찬 과목과 여석을 모르는 과목은 자리 있는 과목과 섞지 않고 따로 돌려준다', () => {
  const schedule = '화목10:30-11:45(가상관1)'
  expect(
    find(
      { schedule, seatsLeft: 0 },
      { schedule, seatsLeft: 3 },
      { schedule, seatsLeft: 9, seatsCheckedAt: null },
      { schedule, seatsLeft: 9, seatsUnknown: true },
    ),
  ).toEqual({ open: [2], full: [1], unchecked: [3, 4], noTimeCount: 0 })
})

test('시간을 알 수 없는 과목은 몇 개인지만 센다', () => {
  expect(find({ schedule: '온라인' }, { schedule: '화09:00-10:15' })).toEqual({
    open: [2],
    full: [],
    unchecked: [],
    noTimeCount: 1,
  })
})
