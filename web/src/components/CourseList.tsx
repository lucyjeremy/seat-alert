import { useEffect, useState } from 'react'
import { EMPTY_FILTER, filterCourses, readFilter, writeFilter } from '../lib/courseFilter'
import { useCourses } from '../lib/useCourses'
import { useFavorites } from '../lib/useFavorites'
import { CourseGrid } from './CourseGrid'
import { CourseListSkeleton } from './CourseListSkeleton'
import { CourseSearch } from './CourseSearch'
import { FavoriteSaveError } from './FavoriteSaveError'
import { Notice } from './Notice'
import { RetryMessage } from './RetryMessage'

export function CourseList() {
  const { data: allCourses, isError, isFetching, refetch } = useCourses()
  const favorites = useFavorites()
  const [filter, setFilter] = useState(() => readFilter(window.location.search))
  const search = writeFilter(filter)

  // 고른 조건을 주소에 남긴다. 아이폰 사파리는 주소를 너무 자주 바꾸면 오류를 내서,
  // 글자를 칠 때마다 바꾸지 않고 0.3초 멈췄을 때 한 번만 바꾼다.
  useEffect(() => {
    const timer = setTimeout(() => {
      window.history.replaceState(null, '', window.location.pathname + search)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  if (!allCourses) {
    if (!isError) return <CourseListSkeleton />
    return (
      <Notice
        title="과목을 불러오지 못했어요"
        description="인터넷 연결을 확인하고 다시 불러와 주세요."
        actionLabel="다시 불러오기"
        onAction={() => {
          refetch()
          favorites.reload()
        }}
      />
    )
  }

  if (allCourses.length === 0) {
    return (
      <Notice
        title="아직 과목이 없어요"
        description="과목이 올라오면 여기에 보여드려요."
        actionLabel="다시 불러오기"
        onAction={() => refetch()}
      />
    )
  }

  if (favorites.isPending) return <CourseListSkeleton />

  const favoriteIds = favorites.favoriteIds ?? []
  const categories = [...new Set(allCourses.map((course) => course.category))]
  // 주소에 없는 영역이 적혀 있으면 전체로 본다.
  const activeFilter = categories.includes(filter.category) ? filter : { ...filter, category: '' }
  const courses = filterCourses(allCourses, activeFilter, favoriteIds)
  const hasNoFavorites = activeFilter.favoritesOnly && favoriteIds.length === 0

  return (
    <>
      <CourseSearch filter={activeFilter} categories={categories} onChange={setFilter} />

      {/* 전에 받은 목록이 있는데 새로 받기에 실패한 경우. 옛날 여석을 지금 여석으로 착각하지 않게 알린다. */}
      {isError && (
        <RetryMessage
          message="지금 여석을 확인하지 못했어요. 마지막으로 받은 목록이에요."
          isFetching={isFetching}
          onRetry={() => refetch()}
        />
      )}
      {favorites.isLoadFailed && (
        <RetryMessage
          message="찜한 과목을 확인하지 못했어요."
          isFetching={favorites.isFetching}
          onRetry={() => favorites.reload()}
        />
      )}

      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <p role="status" className="text-[#6e6e73]">
          예시 과목 {courses.length.toLocaleString()}개
        </p>
        <button
          type="button"
          aria-pressed={activeFilter.favoritesOnly}
          onClick={() => setFilter({ ...activeFilter, favoritesOnly: !activeFilter.favoritesOnly })}
          className={`h-11 cursor-pointer rounded-full px-5 font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 ${
            activeFilter.favoritesOnly ? 'bg-[#1d1d1f] text-white' : 'bg-white text-[#1d1d1f]'
          }`}
        >
          찜한 과목만 <span className="tabular-nums">{favoriteIds.length}</span>
        </button>
      </div>

      <CourseGrid courses={courses} allCourses={allCourses} favorites={favorites} />

      {/* 찜 목록을 못 받았을 때는 '찜이 없다'고 말하지 않는다. 위에서 못 받았다고 알려준다. */}
      {courses.length === 0 && !(hasNoFavorites && favorites.isLoadFailed) && (
        <Notice
          title={hasNoFavorites ? '아직 찜한 과목이 없어요' : '맞는 과목이 없어요'}
          description={
            hasNoFavorites ? '과목 카드에서 하트를 누르면 여기에 모여요.' : '다른 글자로 찾거나 영역을 바꿔보세요.'
          }
          actionLabel="전체 과목 보기"
          onAction={() => setFilter(EMPTY_FILTER)}
        />
      )}

      <FavoriteSaveError favorites={favorites} />
    </>
  )
}
