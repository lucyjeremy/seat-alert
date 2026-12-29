import { expect, test } from 'vitest'
import { overlaps, parseSchedule } from './schedule'

test('요일, 시간, 강의실이 한 칸에 들어 있는 강의시간을 나눈다', () => {
  expect(parseSchedule('월수10:30-11:45(명신관418)')).toEqual([
    { day: '월', start: 630, end: 705 },
    { day: '수', start: 630, end: 705 },
  ])
})

test('요일마다 시간이 다르거나 하루만 있어도 나눈다', () => {
  expect(parseSchedule('화09:00-10:15(가상관101), 목13:30-14:45(가상관202)')).toEqual([
    { day: '화', start: 540, end: 615 },
    { day: '목', start: 810, end: 885 },
  ])
  expect(parseSchedule('금 9:00 ~ 11:50')).toEqual([{ day: '금', start: 540, end: 710 }])
})

test.each(['', '온라인', '시간 미정(가상관101)', '월10:30-11:45, 추후공지', '월11:45-10:30'])(
  '모르는 모양이면 짐작하지 않는다: %s',
  (schedule) => {
    expect(parseSchedule(schedule)).toBeNull()
  },
)

test('같은 요일에 시간이 겹칠 때만 겹친다. 끝나자마자 시작하는 것은 괜찮다', () => {
  const monday = { day: '월', start: 630, end: 705 }
  expect(overlaps(monday, { day: '월', start: 700, end: 760 })).toBe(true)
  expect(overlaps(monday, { day: '월', start: 640, end: 650 })).toBe(true)
  expect(overlaps(monday, { day: '월', start: 705, end: 780 })).toBe(false)
  expect(overlaps(monday, { day: '화', start: 630, end: 705 })).toBe(false)
})
