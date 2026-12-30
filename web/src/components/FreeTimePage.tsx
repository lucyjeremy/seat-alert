import { useState } from 'react'
import { CHECK_INTERVAL } from '../lib/checkInterval'
import { findFreeTimeCourses } from '../lib/findFreeTimeCourses'
import { formatTime } from '../lib/schedule'
import { useCourses } from '../lib/useCourses'
import { useFavorites } from '../lib/useFavorites'
import type { Favorites } from '../lib/useFavorites'
import { toSlots, useTimetable } from '../lib/useTimetable'
import type { MyClass } from '../lib/useTimetable'
import type { Course } from '../types/course'
import { CourseGrid } from './CourseGrid'
import { CourseListSkeleton } from './CourseListSkeleton'
import { FavoriteButton } from './FavoriteButton'
import { FavoriteSaveError } from './FavoriteSaveError'
import { Footer } from './Footer'
import { Notice } from './Notice'
import { RetryMessage } from './RetryMessage'
import { TimetableForm } from './TimetableForm'
import { TimetableGrid } from './TimetableGrid'
import { BackLink } from './ui/BackLink'
import { Button } from './ui/Button'

// 자리가 없거나 모르는 과목은 많을 수 있어서 한꺼번에 그리지 않는다. 느린 폰에서 화면이 멈춘다.
const PAGE_SIZE = 30

// 내 시간표를 넣으면 빈 시간에 들어가는 과목을 보여준다. 지금 자리 있는 과목이 먼저다.
export function FreeTimePage() {
  const { classes, add, remove } = useTimetable()

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <header>
        <BackLink href="/">전체 과목</BackLink>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">빈 시간 찾기</h1>
        <p className="mt-2 text-sub">듣는 수업을 넣으면 안 겹치는 과목을 찾아요. 지금 자리 있는 과목부터 보여줘요.</p>
      </header>

      <main>
        <section aria-label="내 시간표" className="mt-6 grid gap-8 rounded-2xl bg-white p-6 md:grid-cols-2">
          <div>
            <TimetableForm classes={classes} onAdd={add} />
            <MyClasses classes={classes} onRemove={remove} />
            <p className="mt-4 text-sm text-sub">시간표는 이 기기에만 저장되고, 서버로 보내지 않아요.</p>
          </div>
          <TimetableGrid classes={classes} />
        </section>

        <FreeTimeResult classes={classes} />
      </main>

      <Footer />
    </div>
  )
}

function MyClasses({ classes, onRemove }: { classes: MyClass[]; onRemove: (myClass: MyClass) => void }) {
  if (classes.length === 0) return null

  return (
    <ul className="mt-4 divide-y divide-line">
      {classes.map((myClass) => {
        const label = `${myClass.days} ${formatTime(myClass.start)}~${formatTime(myClass.end)}`
        return (
          <li key={label} className="flex items-center justify-between py-1 text-sm">
            <span className="font-medium tabular-nums">{label}</span>
            <button
              type="button"
              aria-label={`${label} 빼기`}
              onClick={() => onRemove(myClass)}
              className="h-11 cursor-pointer px-3 text-sub underline underline-offset-4"
            >
              빼기
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function FreeTimeResult({ classes }: { classes: MyClass[] }) {
  const { data: allCourses, isError, refetch } = useCourses()
  const favorites = useFavorites()
  const [showUnchecked, setShowUnchecked] = useState(false)

  if (classes.length === 0) {
    return <p className="mt-6 rounded-2xl bg-white px-6 py-12 text-center">듣는 수업을 하나 넣어보세요.</p>
  }
  if (!allCourses) {
    if (!isError) return <CourseListSkeleton />
    return (
      <Notice
        title="과목을 불러오지 못했어요"
        description="인터넷 연결을 확인하고 다시 불러와 주세요."
        actionLabel="다시 불러오기"
        onAction={() => Promise.all([refetch(), favorites.reload()])}
      />
    )
  }

  const { open, full, unchecked, noTimeCount } = findFreeTimeCourses(allCourses, toSlots(classes))
  // 여석을 아는 과목이 없을 뿐인데 '없다'고 하면 헷갈린다. 시간이 맞는 과목을 바로 보여준다.
  const onlyUnchecked = open.length === 0 && full.length === 0 && unchecked.length > 0
  const hasNone = open.length === 0 && full.length === 0 && unchecked.length === 0
  // 누가 찜해서 여석을 아는 과목이 생겨도, 보고 있던 목록이 갑자기 접히지 않게 펼친 것으로 해둔다.
  if (onlyUnchecked && !showUnchecked) setShowUnchecked(true)

  return (
    <section className="mt-8">
      <h2 role="status" className="text-lg font-semibold">
        {onlyUnchecked
          ? `빈 시간에 맞는 과목 ${unchecked.length.toLocaleString()}개`
          : `빈 시간에 지금 자리 있는 과목 ${open.length.toLocaleString()}개`}
      </h2>
      {isError && (
        <RetryMessage
          message="지금 여석을 확인하지 못했어요. 마지막으로 받은 목록이에요."
          onRetry={() => refetch()}
        />
      )}
      {hasNone && (
        <p className="mt-3 rounded-2xl bg-white px-6 py-12 text-center">빈 시간에 맞는 과목이 없어요.</p>
      )}
      <CourseGrid courses={open} allCourses={allCourses} favorites={favorites} />

      {full.length > 0 && (
        <div className="mt-8">
          <h2 className="font-semibold">시간은 맞지만 지금은 꽉 찬 과목 {full.length.toLocaleString()}개</h2>
          <p className="mt-1 text-sm text-sub">찜하고 알림을 켜두면, 자리가 났을 때 내가 신청할 수 있는 날에만 알려드려요.</p>
          <CourseRows courses={full} favorites={favorites} />
        </div>
      )}

      {onlyUnchecked && (
        <p className="mt-1 text-sm text-sub">여석은 아직 몰라요. 하트를 누르면 곧 확인하고, 자리가 있으면 맨 위에 나와요.</p>
      )}
      {!onlyUnchecked && unchecked.length > 0 && (
        <div className="mt-8">
          <p className="text-sm text-sub">
            누군가 찜한 과목만 {CHECK_INTERVAL}마다 여석을 확인해요. 시간은 맞지만 여석을 모르는 과목이{' '}
            {unchecked.length.toLocaleString()}개 있어요. 하트를 누르면 곧 확인해요.
          </p>
          <Button
            color="plain"
            size="small"
            aria-expanded={showUnchecked}
            onClick={() => setShowUnchecked(!showUnchecked)}
            className="mt-3"
          >
            {showUnchecked ? '여석 모르는 과목 접기' : '여석 모르는 과목도 보기'}
          </Button>
        </div>
      )}
      {showUnchecked && <CourseRows courses={unchecked} favorites={favorites} />}

      {noTimeCount > 0 && (
        <p className="mt-6 text-sm text-sub">강의시간을 읽을 수 없는 과목 {noTimeCount}개는 뺐어요.</p>
      )}
      <FavoriteSaveError favorites={favorites} />
    </section>
  )
}

type CourseRowsProps = {
  courses: Course[]
  favorites: Favorites
}

// 꽉 찼거나 여석을 모르는 과목. 여석 숫자는 보여줄 것이 없어서 빼고, 찜할 수 있게 한다.
function CourseRows({ courses, favorites }: CourseRowsProps) {
  const [limit, setLimit] = useState(PAGE_SIZE)
  const hiddenCount = Math.max(courses.length - limit, 0)
  if (courses.length === 0) return null

  return (
    <>
      <ul className="mt-3 divide-y divide-line rounded-2xl bg-white pr-3 pl-6">
        {courses.slice(0, limit).map((course) => {
          const isFavorite = favorites.favoriteIds?.includes(course.id) ?? false
          return (
            <li key={course.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">
                  <a href={`/courses/${course.id}`} className="underline-offset-4 hover:underline">
                    {course.name} <span className="font-normal text-sub">{course.section}분반</span>
                  </a>
                </p>
                <p className="text-sm text-sub">
                  {course.category} · {course.professor}
                </p>
                <p className="text-sm text-sub">{course.schedule}</p>
              </div>
              <FavoriteButton
                course={course}
                isFavorite={isFavorite}
                disabled={favorites.favoriteIds === undefined}
                onToggle={() => favorites.change({ courseIds: [course.id], favorite: !isFavorite })}
              />
            </li>
          )
        })}
      </ul>
      {hiddenCount > 0 && (
        <Button color="plain" size="large" wide onClick={() => setLimit(limit + PAGE_SIZE)} className="mt-4">
          더 보기 <span className="font-normal text-sub">남은 {hiddenCount.toLocaleString()}개</span>
        </Button>
      )}
    </>
  )
}
