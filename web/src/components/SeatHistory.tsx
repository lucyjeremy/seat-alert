import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchSeatHistory } from '../api/seatHistory'
import type { SeatRecord } from '../api/seatHistory'
import { DevHistoryButton } from '../dev/DevHistoryButton'
import { addLatest, findOpenings, formatDuration, toSeatPoints } from '../lib/seatHistory'
import type { Opening } from '../lib/seatHistory'
import type { Course } from '../types/course'
import { RetryMessage } from './RetryMessage'
import { SeatChart } from './SeatChart'

const REFRESH_MS = 60_000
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
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['seat-history', course.id],
    queryFn: () => fetchSeatHistory(course.id),
    refetchInterval: REFRESH_MS,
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
      {isError && (
        <RetryMessage message="자리 기록을 받지 못했어요." isFetching={isFetching} onRetry={() => refetch()} />
      )}
      {records && <HistoryCard key={days} course={course} records={records} days={days} />}
      {import.meta.env.DEV && <DevHistoryButton courseId={course.id} />}
    </section>
  )
}

type HistoryCardProps = {
  course: Course
  records: Awaited<ReturnType<typeof fetchSeatHistory>>
  days: number
}

function HistoryCard({ course, records, days }: HistoryCardProps) {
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
        {openings.length > 0 ? `${period} 동안 자리가 ${openings.length}번 났어요.` : `${period} 동안 새로 난 자리가 없어요.`}
      </p>
      <div className="mt-4">
        <SeatChart points={toSeatPoints(records, from)} openings={openings} from={from} to={to} />
      </div>
      {openings.length > 0 && <Openings openings={openings} />}
      <p className="mt-4 text-sm text-sub">누군가 찜해서 여석을 확인하던 동안의 기록이에요.</p>
    </div>
  )
}

function Openings({ openings }: { openings: Opening[] }) {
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
            <span className="tabular-nums">{OPENED_AT.format(opening.time)}</span>
            <span className="shrink-0 text-sub">
              {opening.seats}자리 ·{' '}
              {opening.lastedMinutes === null ? '아직 있어요' : `${formatDuration(opening.lastedMinutes)} 만에 참`}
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
