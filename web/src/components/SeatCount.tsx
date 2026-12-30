import { formatCheckedAt } from '../lib/formatCheckedAt'
import { getSeatStatus } from '../lib/seatStatus'
import type { Course } from '../types/course'
import { STATUS_VIEW } from './seatStatusView'

type SeatCountProps = {
  course: Course
  isWatched: boolean // 누가 찜해서 서버가 확인하고 있는 과목인지
}

// 여석 상태, 확인한 시각, 남은 자리 수
export function SeatCount({ course, isWatched }: SeatCountProps) {
  const status = getSeatStatus(course)
  const view = STATUS_VIEW[status]
  const isOld = status === 'unknown' || status === 'unchecked'

  return (
    <div className="flex items-end justify-between gap-3">
      <div className="text-sm">
        <p className={`font-medium ${view.labelClass}`}>
          {status === 'unchecked' && isWatched ? '곧 확인해요' : view.label}
        </p>
        {course.seatsCheckedAt && (
          <p className="text-sub">
            {isOld ? '마지막 확인 ' : '확인 '}
            <time dateTime={course.seatsCheckedAt}>{formatCheckedAt(course.seatsCheckedAt)}</time>
          </p>
        )}
      </div>
      <p className="shrink-0 text-sm text-sub">
        여석{' '}
        <span className={`text-3xl font-semibold tabular-nums ${view.numberClass}`}>
          {course.seatsCheckedAt ? course.seatsLeft : '–'}
        </span>{' '}
        / {course.capacity}
      </p>
    </div>
  )
}
