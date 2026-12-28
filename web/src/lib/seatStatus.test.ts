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

test('여석을 계속 못 읽고 있으면 숫자가 있어도 믿지 않는다', () => {
  expect(getSeatStatus(makeCourse({ seatsLeft: 5, seatsUnknown: true }))).toBe('unknown')
})
