import type { Course } from '../types/course'
import { FavoriteButton } from './FavoriteButton'
import { SeatCount } from './SeatCount'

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
  const { department, classType, teachingMethod, language, passFail } = course.details
  // 모든 칸은 과목 화면과 표에 있다. 카드에는 고를 때 자주 보는 것만 적는다.
  const facts = [department, classType, teachingMethod, language, passFail].filter(Boolean).join(' · ')

  return (
    <article className="relative flex h-full flex-col rounded-2xl bg-white p-6">
      <p className="text-sm text-sub">
        {course.category} · {course.credits}학점
      </p>
      <h2 className="mt-1 pr-10 text-xl font-semibold tracking-tight">
        <a href={`/courses/${course.id}`} className="underline-offset-4 hover:underline">
          {course.name}
          <span aria-hidden="true" className="ml-1.5 font-normal text-faint">
            ›
          </span>
        </a>
      </h2>
      <p className="mt-3 text-sm">
        {course.professor} · {course.section}분반
      </p>
      <p className="mt-1 text-sm text-sub">{course.schedule}</p>
      {facts && <p className="mt-1 text-sm text-sub">{facts}</p>}
      <div className="mt-1 flex items-center justify-between text-sm">
        <p className="text-sub">{course.code}</p>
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

      <div className="mt-auto pt-6">
        <SeatCount course={course} isWatched={isFavorite} />
      </div>

      <div className="absolute top-3 right-3">
        <FavoriteButton course={course} isFavorite={isFavorite} disabled={!canFavorite} onToggle={onToggleFavorite} />
      </div>
    </article>
  )
}
