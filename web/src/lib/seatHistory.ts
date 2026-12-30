import type { SeatRecord } from '../api/seatHistory'
import type { Course } from '../types/course'

// 그래프의 점 하나. time부터 다음 점까지 여석이 seats였다는 뜻이다.
export type SeatPoint = { time: number; seats: number }

export type Opening = {
  time: number // 자리가 난 시각
  seats: number // 그때 난 자리 수
  lastedMinutes: number | null // 몇 분 만에 다시 꽉 찼는지. 아직 자리가 있거나 모르면 null
  isEndUnknown: boolean // 중간에 확인을 쉬어서 언제까지 자리가 있었는지 모르면 true
}

// 아무도 찜하지 않아서 확인을 쉬다가 다시 시작한 기록. 서버가 앞뒤를 같은 숫자로 적는다.
// 그사이에 언제 바뀌었는지는 모른다.
function isRestart(record: SeatRecord): boolean {
  return record.before === record.after
}

// 기록을 그래프의 점으로 바꾼다. from보다 앞의 기록이 있으면 그때 여석으로 왼쪽 끝부터 그리고,
// 없으면 그 전의 여석을 모르니까 첫 기록부터 그린다.
export function toSeatPoints(records: SeatRecord[], from: number): SeatPoint[] {
  const points: SeatPoint[] = []
  for (const record of records) {
    const time = Date.parse(record.changedAt)
    if (time <= from) points[0] = { time: from, seats: record.after }
    else points.push({ time, seats: record.after })
  }
  return points
}

// 여석은 바뀌자마자 오지만 기록은 1초마다 따로 받는다. 그사이에 바뀐 것을 끝에 붙인다.
// 안 붙이면 여석은 0인데 기록에는 '아직 있어요'라고 나오는 때가 있다.
// added는 지난번에 붙인 것이다. 확인한 시각은 여석이 그대로여도 계속 새것이 되니, 같은 변화면 처음 본 시각을 그대로 쓴다.
export function addLatest(records: SeatRecord[], course: Course, added?: SeatRecord): SeatRecord[] {
  const last = records.at(-1)
  if (!last || !course.seatsCheckedAt || last.after === course.seatsLeft) return records
  const lastAt = Date.parse(last.changedAt)
  if (Date.parse(course.seatsCheckedAt) <= lastAt) return records
  // 0에서 늘어난 자리는 방금 났는지, 확인을 쉬는 동안 났는지 아직 모른다. 서버의 기록이 올 때까지 '난 때'로 세지 않는다.
  const before = last.after === 0 ? course.seatsLeft : last.after
  const isSame = added && added.before === before && added.after === course.seatsLeft
  if (isSame && Date.parse(added.changedAt) > lastAt) return [...records, added]
  return [...records, { changedAt: course.seatsCheckedAt, before, after: course.seatsLeft }]
}

// 꽉 찬 것까지 보고 확인을 쉬었는데, 다시 보니 자리가 있었는지. 쉬는 동안 났으니 언제 났는지는 모른다.
export function hasOpenedWhileResting(records: SeatRecord[], from: number): boolean {
  return records.some(
    (record, index) =>
      isRestart(record) && record.after > 0 && records[index - 1]?.after === 0 && Date.parse(record.changedAt) >= from,
  )
}

// 0에서 늘어난 때만 찾는다. 새것부터 돌려준다.
export function findOpenings(records: SeatRecord[], from: number): Opening[] {
  const openings: Opening[] = []
  records.forEach((record, index) => {
    const time = Date.parse(record.changedAt)
    if (time < from || record.before !== 0 || record.after === 0) return
    const end = records.slice(index + 1).find((later) => later.after === 0 || isRestart(later))
    const isEndUnknown = end !== undefined && isRestart(end)
    const lastedMinutes = end && !isEndUnknown ? Math.round((Date.parse(end.changedAt) - time) / 60_000) : null
    openings.push({ time, seats: record.after, lastedMinutes, isEndUnknown })
  })
  return openings.reverse()
}

// 눈금 숫자. 여석은 사람 수라서 소수가 나오지 않게 한다.
export function getSeatTicks(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100].find((size) => max / size <= 4) ?? Math.ceil(max / 4)
  const top = Math.max(Math.ceil(max / step), 1)
  return Array.from({ length: top + 1 }, (_, index) => index * step)
}

export function formatDuration(minutes: number): string {
  if (minutes < 1) return '1분'
  if (minutes < 60) return `${minutes}분`
  const hours = Math.floor(minutes / 60)
  if (hours >= 24) return `${Math.floor(hours / 24)}일`
  return minutes % 60 === 0 ? `${hours}시간` : `${hours}시간 ${minutes % 60}분`
}
