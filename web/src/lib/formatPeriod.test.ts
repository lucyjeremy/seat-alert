import { expect, test } from 'vitest'
import { formatPeriod } from './formatPeriod'

test('하루면 날짜를 한 번만, 여러 날이면 끝나는 날짜도 적는다', () => {
  expect(formatPeriod('2026-08-18T09:00:00', '2026-08-18T17:00:00')).toBe('8월 18일 (화) 09:00 ~ 17:00')
  expect(formatPeriod('2026-09-01T08:00:00', '2026-09-07T17:00:00')).toBe(
    '9월 1일 (화) 08:00 ~ 9월 7일 (월) 17:00',
  )
})
