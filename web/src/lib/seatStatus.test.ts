import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { getSeatStatus } from './seatStatus'

test.each([
  [0, 'full'],
  [1, 'few'],
  [3, 'few'],
  [4, 'open'],
])('여석이 %i이면 %s', (seatsLeft, expected) => {
  expect(getSeatStatus(makeCourse({ seatsLeft }))).toBe(expected)
})

test('확인한 적이 없거나 오래전에 확인한 여석은 지금 여석이라고 하지 않는다', () => {
  const now = Date.parse('2026-12-30T10:00:00Z')
  const checkedAt = (seatsCheckedAt: string | null) => getSeatStatus(makeCourse({ seatsLeft: 5, seatsCheckedAt }), now)

  expect(checkedAt(null)).toBe('unchecked')
  expect(checkedAt('2026-12-30T09:54:00Z')).toBe('unchecked')
  expect(checkedAt('2026-12-30T09:56:00Z')).toBe('open')
})

test('여석을 계속 못 읽고 있으면 숫자가 있어도 믿지 않는다', () => {
  expect(getSeatStatus(makeCourse({ seatsLeft: 5, seatsUnknown: true }))).toBe('unknown')
})
