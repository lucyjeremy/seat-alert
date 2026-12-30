import { useEffect, useMemo, useState } from 'react'
import { dropUnknown, EMPTY_FILTER, filterCourses, getFilterOptions, readFilter, writeFilter } from '../lib/courseFilter'
import { useCourses } from '../lib/useCourses'
import { useCourseView } from '../lib/useCourseView'
import { useFavorites } from '../lib/useFavorites'
import { CourseGrid } from './CourseGrid'
import { CourseListSkeleton } from './CourseListSkeleton'
import { CourseSearch } from './CourseSearch'
import { FavoriteSaveError } from './FavoriteSaveError'
import { Notice } from './Notice'
import { RetryMessage } from './RetryMessage'
import { Button } from './ui/Button'
import { Segmented } from './ui/Segmented'

const VIEWS = [
  { value: 'cards' as const, label: '카드' },
  { value: 'table' as const, label: '표' },
]

export function CourseList() {
  const { data: allCourses, isError, isFetching, refetch } = useCourses()
  const favorites = useFavorites()
  const [filter, setFilter] = useState(() => readFilter(window.location.search))
  const [view, setView] = useCourseView()
  const search = writeFilter(filter)
  const options = useMemo(() => getFilterOptions(allCourses ?? [], filter.group), [allCourses, filter.group])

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
  const activeFilter = dropUnknown(filter, options)
  const courses = filterCourses(allCourses, activeFilter, favoriteIds)
  const hasNoFavorites = activeFilter.favoritesOnly && favoriteIds.length === 0

  return (
    <>
      <CourseSearch filter={activeFilter} options={options} onChange={setFilter} />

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

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <p role="status" className="text-sub">
          예시 과목 {courses.length.toLocaleString()}개
        </p>
        {writeFilter(activeFilter) !== '' && (
          <button
            type="button"
            onClick={() => setFilter(EMPTY_FILTER)}
            className="h-11 cursor-pointer px-2 font-medium underline underline-offset-4"
          >
            조건 지우기
          </button>
        )}
        <Segmented label="보는 방법" options={VIEWS} value={view} onChange={setView} className="ml-auto" />
        <Button
          color={activeFilter.openOnly ? 'primary' : 'plain'}
          size="small"
          aria-pressed={activeFilter.openOnly}
          onClick={() => setFilter({ ...activeFilter, openOnly: !activeFilter.openOnly })}
        >
          자리 있는 과목만
        </Button>
        <Button
          color={activeFilter.favoritesOnly ? 'primary' : 'plain'}
          size="small"
          aria-pressed={activeFilter.favoritesOnly}
          onClick={() => setFilter({ ...activeFilter, favoritesOnly: !activeFilter.favoritesOnly })}
        >
          찜한 과목만 <span className="tabular-nums">{favoriteIds.length}</span>
        </Button>
      </div>

      <CourseGrid courses={courses} allCourses={allCourses} favorites={favorites} view={view} />

      {/* 찜 목록을 못 받았을 때는 '찜이 없다'고 말하지 않는다. 위에서 못 받았다고 알려준다. */}
      {courses.length === 0 && !(hasNoFavorites && favorites.isLoadFailed) && (
        <Notice
          title={hasNoFavorites ? '아직 찜한 과목이 없어요' : '맞는 과목이 없어요'}
          description={describeEmpty(hasNoFavorites, activeFilter.openOnly)}
          actionLabel="전체 과목 보기"
          onAction={() => setFilter(EMPTY_FILTER)}
        />
      )}

      <FavoriteSaveError favorites={favorites} />
    </>
  )
}

function describeEmpty(hasNoFavorites: boolean, openOnly: boolean): string {
  if (hasNoFavorites) return '과목의 하트를 누르면 여기에 모여요.'
  if (openOnly) return '누군가 찜한 과목만 여석을 확인해서, 자리가 있어도 안 나올 수 있어요.'
  return '다른 글자로 찾거나 조건을 바꿔보세요.'
}
