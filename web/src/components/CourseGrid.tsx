import type { Favorites } from '../lib/useFavorites'
import type { Course } from '../types/course'
import { CourseCard } from './CourseCard'

type CourseGridProps = {
  courses: Course[] // 카드로 보여줄 과목
  allCourses: Course[] // 다른 분반을 찾을 전체 과목
  favorites: Favorites
}

export function CourseGrid({ courses, allCourses, favorites }: CourseGridProps) {
  const favoriteIds = favorites.favoriteIds ?? []

  // 같은 과목(과목번호가 같은 것)에서 아직 찜하지 않은 다른 분반
  function findOtherSections(course: Course): number[] {
    return allCourses
      .filter((other) => other.code === course.code && other.id !== course.id && !favoriteIds.includes(other.id))
      .map((other) => other.id)
  }

  if (courses.length === 0) return null

  return (
    <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((course) => {
        const isFavorite = favoriteIds.includes(course.id)
        const otherSections = findOtherSections(course)
        return (
          <li key={course.id}>
            <CourseCard
              course={course}
              isFavorite={isFavorite}
              canFavorite={favorites.favoriteIds !== undefined}
              otherSectionCount={otherSections.length}
              onToggleFavorite={() => favorites.change({ courseIds: [course.id], favorite: !isFavorite })}
              onFavoriteOtherSections={() => favorites.change({ courseIds: otherSections, favorite: true })}
            />
          </li>
        )
      })}
    </ul>
  )
}
