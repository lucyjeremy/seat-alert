import { formatCheckedAt } from '../lib/formatCheckedAt'
import { getSeatStatus } from '../lib/seatStatus'
import type { SeatStatus } from '../lib/seatStatus'
import type { Course } from '../types/course'

const STATUS_VIEW: Record<SeatStatus, { label: string; labelClass: string; numberClass: string }> = {
  unknown: { label: '지금 확인 안 됨', labelClass: 'text-warn', numberClass: 'text-faint' },
  unchecked: { label: '찜하면 여석을 확인해요', labelClass: 'text-sub', numberClass: 'text-faint' },
  full: { label: '자리 없음', labelClass: 'text-sub', numberClass: 'text-faint' },
  few: { label: '얼마 안 남음', labelClass: 'text-warn', numberClass: 'text-ink' },
  open: { label: '자리 있음', labelClass: 'text-good', numberClass: 'text-ink' },
}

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
          {status === 'unchecked' && isWatched ? '1분 안에 확인해요' : view.label}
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
