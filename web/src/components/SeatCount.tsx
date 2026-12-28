import { formatCheckedAt } from '../lib/formatCheckedAt'
import { getSeatStatus } from '../lib/seatStatus'
import type { SeatStatus } from '../lib/seatStatus'
import type { Course } from '../types/course'

const STATUS_VIEW: Record<SeatStatus, { label: string; labelClass: string; numberClass: string }> = {
  unknown: { label: '지금 확인 안 됨', labelClass: 'text-[#b64400]', numberClass: 'text-[#86868b]' },
  full: { label: '자리 없음', labelClass: 'text-[#6e6e73]', numberClass: 'text-[#86868b]' },
  few: { label: '얼마 안 남음', labelClass: 'text-[#b64400]', numberClass: 'text-[#1d1d1f]' },
  open: { label: '자리 있음', labelClass: 'text-[#007a33]', numberClass: 'text-[#1d1d1f]' },
}

// 여석 상태, 확인한 시각, 남은 자리 수
export function SeatCount({ course }: { course: Course }) {
  const status = STATUS_VIEW[getSeatStatus(course)]

  return (
    <div className="flex items-end justify-between">
      <div className="text-sm">
        <p className={`font-medium ${status.labelClass}`}>{status.label}</p>
        {course.seatsCheckedAt && (
          <p className="text-[#6e6e73]">
            {course.seatsUnknown ? '마지막 확인 ' : '확인 '}
            <time dateTime={course.seatsCheckedAt}>{formatCheckedAt(course.seatsCheckedAt)}</time>
          </p>
        )}
      </div>
      <p className="text-sm text-[#6e6e73]">
        여석{' '}
        <span className={`text-3xl font-semibold tabular-nums ${status.numberClass}`}>{course.seatsLeft}</span> /{' '}
        {course.capacity}
      </p>
    </div>
  )
}
