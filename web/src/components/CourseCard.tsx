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

type CourseCardProps = {
  course: Course
  isFavorite: boolean
  canFavorite: boolean // 찜 목록을 아직 못 받았으면 누를 수 없다
  otherSectionCount: number // 같은 과목에서 아직 찜하지 않은 다른 분반 수
  onToggleFavorite: () => void
  onFavoriteOtherSections: () => void
}

export function CourseCard({
  course,
  isFavorite,
  canFavorite,
  otherSectionCount,
  onToggleFavorite,
  onFavoriteOtherSections,
}: CourseCardProps) {
  const status = STATUS_VIEW[getSeatStatus(course)]

  return (
    <article className="relative flex h-full flex-col rounded-2xl bg-white p-6">
      <p className="text-sm text-[#6e6e73]">
        {course.category} · {course.credits}학점
      </p>
      <h2 className="mt-1 pr-10 text-xl font-semibold tracking-tight">{course.name}</h2>
      <p className="mt-3 text-sm">
        {course.professor} · {course.section}분반
      </p>
      <p className="mt-1 text-sm text-[#6e6e73]">{course.schedule}</p>
      <div className="mt-1 flex items-center justify-between text-sm">
        <p className="text-[#6e6e73]">{course.code}</p>
        {isFavorite && otherSectionCount > 0 && (
          <button
            type="button"
            onClick={onFavoriteOtherSections}
            className="-my-3 cursor-pointer py-3 font-medium underline underline-offset-4"
          >
            다른 분반 {otherSectionCount}개도 찜하기
          </button>
        )}
      </div>

      <div className="mt-auto flex items-end justify-between pt-6">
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
          <span className={`text-3xl font-semibold tabular-nums ${status.numberClass}`}>
            {course.seatsLeft}
          </span>{' '}
          / {course.capacity}
        </p>
      </div>

      <button
        type="button"
        aria-pressed={isFavorite}
        aria-label={`${course.name} ${course.section}분반 찜`}
        disabled={!canFavorite}
        onClick={onToggleFavorite}
        className={`absolute top-3 right-3 grid size-11 cursor-pointer place-items-center rounded-full outline-none hover:bg-[#f5f5f7] focus-visible:ring-2 focus-visible:ring-[#1d1d1f] disabled:cursor-default disabled:opacity-40 ${
          isFavorite ? 'text-[#e30000]' : 'text-[#6e6e73]'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-6"
          fill={isFavorite ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        >
          <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 6.7a4.5 4.5 0 0 1 8 2.8c0 6.1-8 11-8 11Z" />
        </svg>
      </button>
    </article>
  )
}
