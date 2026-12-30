import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { addLatest, findOpenings, formatDuration, getSeatTicks, toSeatPoints } from './seatHistory'

function at(time: string) {
  return Date.parse(`2026-08-20T${time}:00+09:00`)
}

function record(time: string, before: number, after: number) {
  return { changedAt: new Date(at(time)).toISOString(), before, after }
}

const records = [record('09:00', 0, 2), record('09:12', 2, 1), record('09:30', 1, 0), record('11:00', 0, 1)]

test('앞의 기록을 알면 그때 여석으로 왼쪽 끝부터 그린다', () => {
  expect(toSeatPoints(records, at('09:20'))).toEqual([
    { time: at('09:20'), seats: 1 },
    { time: at('09:30'), seats: 0 },
    { time: at('11:00'), seats: 1 },
  ])
})

test('앞의 기록이 없으면 모르는 때를 지어내지 않고 첫 기록부터 그린다', () => {
  expect(toSeatPoints(records, at('08:00'))[0]).toEqual({ time: at('09:00'), seats: 2 })
  expect(toSeatPoints([], at('08:00'))).toEqual([])
})

test('0에서 늘어난 때와, 몇 분 만에 다시 찼는지를 찾는다', () => {
  expect(findOpenings(records, at('08:00'))).toEqual([
    { time: at('11:00'), seats: 1, lastedMinutes: null },
    { time: at('09:00'), seats: 2, lastedMinutes: 30 },
  ])
  expect(findOpenings(records, at('10:00'))).toHaveLength(1)
})

test.each([
  [0, [0, 1]],
  [3, [0, 1, 2, 3]],
  [7, [0, 2, 4, 6, 8]],
  [38, [0, 10, 20, 30, 40]],
])('여석이 많아야 %i개면 눈금은 %j', (max, ticks) => {
  expect(getSeatTicks(max)).toEqual(ticks)
})

test('걸린 시간을 읽기 쉽게 적는다', () => {
  expect([0, 12, 60, 95, 1500].map(formatDuration)).toEqual(['1분', '12분', '1시간', '1시간 35분', '1일'])
})

test('기록보다 먼저 온 여석을 끝에 붙여서, 다 찬 자리를 아직 있다고 하지 않는다', () => {
  const checkedAt = new Date(at('11:05')).toISOString()
  const full = makeCourse({ seatsLeft: 0, seatsCheckedAt: checkedAt })
  expect(addLatest(records, full).at(-1)).toEqual({ changedAt: checkedAt, before: 1, after: 0 })
  expect(findOpenings(addLatest(records, full), at('10:00'))[0].lastedMinutes).toBe(5)

  // 여석이 그대로인 채 다시 확인하면 처음 본 시각을 그대로 쓰고, 여석이나 기록이 또 바뀌면 새로 붙인다.
  const added = addLatest(records, full).at(-1)!
  const later = { ...full, seatsCheckedAt: new Date(at('11:40')).toISOString() }
  expect(addLatest(records, later, added).at(-1)).toBe(added)
  expect(addLatest(records, { ...later, seatsLeft: 3 }, added).at(-1)).toMatchObject({ after: 3, changedAt: later.seatsCheckedAt })
  const refetched = [...records, record('11:10', 1, 0), record('11:20', 0, 1)]
  expect(addLatest(refetched, later, added).at(-1)).toMatchObject({ after: 0, changedAt: later.seatsCheckedAt })

  // 기록과 같거나, 기록이 더 새것이거나, 확인한 적이 없으면 그대로 둔다.
  expect(addLatest(records, { ...full, seatsLeft: 1 })).toBe(records)
  expect(addLatest(records, { ...full, seatsCheckedAt: new Date(at('10:59')).toISOString() })).toBe(records)
  expect(addLatest(records, { ...full, seatsCheckedAt: null })).toBe(records)
  expect(addLatest([], full)).toEqual([])
})
