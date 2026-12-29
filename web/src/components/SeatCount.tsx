import { formatCheckedAt } from '../lib/formatCheckedAt'
import { getSeatStatus } from '../lib/seatStatus'
import type { SeatStatus } from '../lib/seatStatus'
import type { Course } from '../types/course'

const STATUS_VIEW: Record<SeatStatus, { label: string; labelClass: string; numberClass: string }> = {
  unknown: { label: '지금 확인 안 됨', labelClass: 'text-[#b64400]', numberClass: 'text-[#86868b]' },
  unchecked: { label: '찜하면 여석을 확인해요', labelClass: 'text-[#6e6e73]', numberClass: 'text-[#86868b]' },
  full: { label: '자리 없음', labelClass: 'text-[#6e6e73]', numberClass: 'text-[#86868b]' },
  few: { label: '얼마 안 남음', labelClass: 'text-[#b64400]', numberClass: 'text-[#1d1d1f]' },
  open: { label: '자리 있음', labelClass: 'text-[#007a33]', numberClass: 'text-[#1d1d1f]' },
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
          <p className="text-[#6e6e73]">
            {isOld ? '마지막 확인 ' : '확인 '}
            <time dateTime={course.seatsCheckedAt}>{formatCheckedAt(course.seatsCheckedAt)}</time>
          </p>
        )}
      </div>
      <p className="shrink-0 text-sm text-[#6e6e73]">
        여석{' '}
        <span className={`text-3xl font-semibold tabular-nums ${view.numberClass}`}>
          {course.seatsCheckedAt ? course.seatsLeft : '–'}
        </span>{' '}
        / {course.capacity}
      </p>
    </div>
  )
}
