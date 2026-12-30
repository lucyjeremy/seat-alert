import { COURSE_COLUMNS } from '../lib/courseColumns'
import { getSeatStatus } from '../lib/seatStatus'
import type { Course } from '../types/course'
import { FavoriteButton } from './FavoriteButton'
import { STATUS_VIEW } from './seatStatusView'

type CourseTableProps = {
  courses: Course[]
  favoriteIds: number[]
  canFavorite: boolean // 찜 목록을 아직 못 받았으면 누를 수 없다
  onToggleFavorite: (course: Course) => void
}

const HEAD = 'sticky top-0 bg-white px-3 py-3 font-normal text-sub shadow-[inset_0_-1px_0_var(--color-line)]'

// 학교 조회 화면처럼 분반마다 한 줄씩, 모든 칸을 보여준다. 과목명과 찜은 옆으로 밀어도 그 자리에 있다.
export function CourseTable({ courses, favoriteIds, canFavorite, onToggleFavorite }: CourseTableProps) {
  return (
    // 키보드로도 옆으로 밀 수 있게 tabIndex를 둔다.
    <div
      role="region"
      aria-label="과목 표"
      tabIndex={0}
      className="mt-3 max-h-[80vh] overflow-auto rounded-2xl bg-white outline-none focus-visible:ring-2 focus-visible:ring-ink"
    >
      <table className="w-max min-w-full text-left text-sm whitespace-nowrap">
        <thead>
          <tr>
            <th scope="col" className={`${HEAD} left-0 z-20 pl-14`}>
              과목명
            </th>
            <th scope="col" className={`${HEAD} z-10`}>
              여석
            </th>
            {COURSE_COLUMNS.map(({ label }) => (
              <th key={label} scope="col" className={`${HEAD} z-10`}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {courses.map((course) => {
            const isFavorite = favoriteIds.includes(course.id)
            return (
              <tr key={course.id} className="border-b border-line last:border-0">
                <th scope="row" className="sticky left-0 z-10 bg-white py-1 pr-3 pl-1 font-medium">
                  <div className="flex w-40 items-center gap-1 whitespace-normal lg:w-56">
                    <div className="shrink-0">
                      <FavoriteButton
                        course={course}
                        isFavorite={isFavorite}
                        disabled={!canFavorite}
                        onToggle={() => onToggleFavorite(course)}
                      />
                    </div>
                    <a href={`/courses/${course.id}`} className="min-w-0 py-2 underline-offset-4 hover:underline">
                      {course.name} <span className="block text-xs font-normal text-sub">{course.section}분반</span>
                    </a>
                  </div>
                </th>
                <td className="px-3">
                  <Seats course={course} isWatched={isFavorite} />
                </td>
                {COURSE_COLUMNS.map(({ label, read, isLong }) => {
                  const text = read(course)
                  return (
                    <td key={label} className="px-3 tabular-nums">
                      {!text && <span className="text-faint">–</span>}
                      {text && isLong && <span className="line-clamp-2 w-56 whitespace-normal">{text}</span>}
                      {text && !isLong && text}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Seats({ course, isWatched }: { course: Course; isWatched: boolean }) {
  const status = getSeatStatus(course)
  const { label, labelClass, numberClass } = STATUS_VIEW[status]
  if (status === 'unchecked') return <span className="text-sub">{isWatched ? '곧 확인해요' : '찜하면 확인'}</span>

  return (
    <>
      <span className={`text-base font-semibold ${numberClass}`}>{course.seatsLeft}</span>{' '}
      <span className={labelClass}>{label}</span>
    </>
  )
}
