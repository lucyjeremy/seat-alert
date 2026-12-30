import { useMemo, useState } from 'react'
import type { CourseView } from '../lib/useCourseView'
import type { Favorites } from '../lib/useFavorites'
import type { Course } from '../types/course'
import { CourseCard } from './CourseCard'
import { CourseTable } from './CourseTable'
import { Button } from './ui/Button'

// 한꺼번에 그리는 과목 수. 과목이 3,000개일 때 다 그리면 느린 폰에서 첫 화면이 뜨는 데 26초가 걸렸다.
const PAGE_SIZE = 60

type CourseGridProps = {
  courses: Course[] // 보여줄 과목
  allCourses: Course[] // 다른 분반을 찾을 전체 과목
  favorites: Favorites
  view?: CourseView
}

export function CourseGrid({ courses, allCourses, favorites, view = 'cards' }: CourseGridProps) {
  const [limit, setLimit] = useState(PAGE_SIZE)
  const favoriteIds = favorites.favoriteIds ?? []

  // 과목번호별로 묶은 분반의 id
  const sectionsByCode = useMemo(() => {
    const result = new Map<string, number[]>()
    for (const course of allCourses) {
      const sections = result.get(course.code)
      if (sections) sections.push(course.id)
      else result.set(course.code, [course.id])
    }
    return result
  }, [allCourses])

  // 같은 과목에서 아직 찜하지 않은 다른 분반
  function findOtherSections(course: Course): number[] {
    return (sectionsByCode.get(course.code) ?? []).filter((id) => id !== course.id && !favoriteIds.includes(id))
  }

  const hiddenCount = Math.max(courses.length - limit, 0)

  if (courses.length === 0) return null

  function toggle(course: Course) {
    favorites.change({ courseIds: [course.id], favorite: !favoriteIds.includes(course.id) })
  }

  const shown = courses.slice(0, limit)
  const canFavorite = favorites.favoriteIds !== undefined

  return (
    <>
      {view === 'table' && (
        <CourseTable courses={shown} favoriteIds={favoriteIds} canFavorite={canFavorite} onToggleFavorite={toggle} />
      )}
      {view === 'cards' && (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((course) => {
            const otherSections = findOtherSections(course)
            return (
              <li key={course.id}>
                <CourseCard
                  course={course}
                  isFavorite={favoriteIds.includes(course.id)}
                  canFavorite={canFavorite}
                  otherSectionCount={otherSections.length}
                  onToggleFavorite={() => toggle(course)}
                  onFavoriteOtherSections={() => favorites.change({ courseIds: otherSections, favorite: true })}
                />
              </li>
            )
          })}
        </ul>
      )}
      {hiddenCount > 0 && (
        <Button color="plain" size="large" wide onClick={() => setLimit(limit + PAGE_SIZE)} className="mt-4">
          더 보기 <span className="font-normal text-sub">남은 {hiddenCount.toLocaleString()}개</span>
        </Button>
      )}
    </>
  )
}
