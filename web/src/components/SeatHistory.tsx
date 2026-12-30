import { useState } from 'react'
import { fetchSeatHistory } from '../api/seatHistory'
import type { SeatRecord } from '../api/seatHistory'
import { DevHistoryButton } from '../dev/DevHistoryButton'
import { isCheckedNow } from '../lib/isOpenNow'
import { addLatest, findOpenings, formatDuration, hasOpenedWhileResting, toSeatPoints } from '../lib/seatHistory'
import type { Opening } from '../lib/seatHistory'
import { useRefreshingQuery } from '../lib/useRefreshingQuery'
import type { Course } from '../types/course'
import { RetryMessage } from './RetryMessage'
import { SeatChart } from './SeatChart'

const DAY_MS = 24 * 60 * 60_000
const RANGES = [
  { label: '하루', days: 1 },
  { label: '일주일', days: 7 },
]
const OPENINGS_SHOWN = 5

const OPENED_AT = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// 이 과목에 언제 자리가 났는지 보여준다.
export function SeatHistory({ course }: { course: Course }) {
  const [days, setDays] = useState(1)
  const [added, setAdded] = useState<SeatRecord>() // 아직 기록에 없어서 끝에 붙인 변화
  const { data, isError, refetch } = useRefreshingQuery({
    queryKey: ['seat-history', course.id],
    queryFn: () => fetchSeatHistory(course.id),
  })
  const records = data && addLatest(data, course, added)
  const latest = records === data ? undefined : records?.at(-1)
  if (latest !== added) setAdded(latest)

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">자리 기록</h2>
        <div role="group" aria-label="기간" className="flex gap-1 rounded-xl bg-line p-1">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              aria-pressed={days === range.days}
              onClick={() => setDays(range.days)}
              className={`h-9 cursor-pointer rounded-lg px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                days === range.days ? 'bg-white' : 'text-[#5f5f64]'
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {!records && !isError && <div aria-hidden="true" className="mt-3 h-72 rounded-2xl bg-white" />}
      {isError && <RetryMessage message="자리 기록을 받지 못했어요." onRetry={() => refetch()} />}
      {records && <HistoryCard key={days} course={course} saved={data} records={records} days={days} />}
      {import.meta.env.DEV && <DevHistoryButton courseId={course.id} />}
    </section>
  )
}

type HistoryCardProps = {
  course: Course
  saved: SeatRecord[] // 서버에 적힌 기록
  records: SeatRecord[] // 아직 안 적힌 지금 여석까지 붙인 기록
  days: number
}

function describeOpenings(count: number, openedWhileResting: boolean, period: string): string {
  if (count > 0) {
    const more = openedWhileResting ? ' 확인을 쉬는 동안에도 자리가 났어요.' : ''
    return `${period} 동안 자리가 ${count}번 났어요.${more}`
  }
  if (openedWhileResting) return '확인을 쉬는 동안 자리가 났어요. 언제 났는지는 몰라요.'
  return `${period} 동안 새로 난 자리를 못 봤어요.` // 아무도 안 보는 동안 났다가 찬 것은 모른다
}

function HistoryCard({ course, saved, records, days }: HistoryCardProps) {
  // 마지막으로 확인한 때까지만 그린다. 그 뒤의 여석은 모른다.
  const lastRecordAt = records.length > 0 ? Date.parse(records[records.length - 1].changedAt) : 0
  const to = Math.max(lastRecordAt, course.seatsCheckedAt ? Date.parse(course.seatsCheckedAt) : 0)
  const from = to - days * DAY_MS

  if (records.length === 0) {
    return (
      <p className="mt-3 rounded-2xl bg-white px-6 py-10 text-center text-sm">
        아직 여석이 바뀐 기록이 없어요.
        <br />
        누군가 찜하면 그때부터 바뀔 때마다 기록해요.
      </p>
    )
  }

  const openings = findOpenings(records, from)
  const period = days === 1 ? '하루' : '일주일'

  return (
    <div className="mt-3 rounded-2xl bg-white p-6">
      <p className="font-medium">
        {describeOpenings(openings.length, hasOpenedWhileResting(saved, from), period)}
      </p>
      <div className="mt-4">
        <SeatChart points={toSeatPoints(records, from)} openings={openings} from={from} to={to} />
      </div>
      {openings.length > 0 && <Openings openings={openings} isWatched={isCheckedNow(course)} />}
      <p className="mt-4 text-sm text-sub">누군가 찜해서 여석을 확인하던 동안의 기록이에요.</p>
    </div>
  )
}

function describeEnd({ lastedMinutes, isEndUnknown }: Opening, isWatched: boolean): string {
  if (lastedMinutes !== null) return `${formatDuration(lastedMinutes)} 만에 참`
  return isEndUnknown || !isWatched ? '언제까지 있었는지 몰라요' : '아직 있어요'
}

// isWatched는 지금도 여석을 확인하고 있는지. 확인을 쉬는 과목은 자리가 아직 있는지 모른다.
function Openings({ openings, isWatched }: { openings: Opening[]; isWatched: boolean }) {
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? openings : openings.slice(0, OPENINGS_SHOWN)

  return (
    <>
      <h3 className="mt-4 flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-good" />
        자리가 난 때
      </h3>
      <ul className="mt-1 divide-y divide-line text-sm">
        {shown.map((opening) => (
          <li key={opening.time} className="flex items-baseline justify-between gap-3 py-2.5">
            <span className="whitespace-nowrap tabular-nums">{OPENED_AT.format(opening.time)}</span>
            <span className="text-right text-sub">
              {opening.seats}자리 · {describeEnd(opening, isWatched)}
            </span>
          </li>
        ))}
      </ul>
      {openings.length > shown.length && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="h-11 cursor-pointer text-sm font-medium underline underline-offset-4"
        >
          {openings.length}번 모두 보기
        </button>
      )}
    </>
  )
}
