import { useState } from 'react'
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

// 내 시간표를 넣으면 빈 시간에 들어가면서 지금 자리 있는 과목만 보여준다.
export function FreeTimePage() {
  const { classes, add, remove } = useTimetable()

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <a href="/" className="-ml-1 inline-flex h-11 items-center px-1 text-sm font-medium">
        ‹ 전체 과목
      </a>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">빈 시간 찾기</h1>
      <p className="mt-2 text-[#6e6e73]">듣는 수업을 넣으면, 안 겹치면서 지금 자리 있는 과목만 보여줘요.</p>

      <main>
        <section aria-label="내 시간표" className="mt-6 grid gap-8 rounded-2xl bg-white p-6 md:grid-cols-2">
          <div>
            <TimetableForm classes={classes} onAdd={add} />
            <MyClasses classes={classes} onRemove={remove} />
            <p className="mt-4 text-sm text-[#6e6e73]">시간표는 이 기기에만 저장되고, 서버로 보내지 않아요.</p>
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
    <ul className="mt-4 divide-y divide-[#e8e8ed]">
      {classes.map((myClass) => {
        const label = `${myClass.days} ${formatTime(myClass.start)}~${formatTime(myClass.end)}`
        return (
          <li key={label} className="flex items-center justify-between py-1 text-sm">
            <span className="font-medium tabular-nums">{label}</span>
            <button
              type="button"
              aria-label={`${label} 빼기`}
              onClick={() => onRemove(myClass)}
              className="h-11 cursor-pointer px-3 text-[#6e6e73] underline underline-offset-4"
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
  const { data: allCourses, isError, isFetching, refetch } = useCourses()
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
        onAction={() => {
          refetch()
          favorites.reload()
        }}
      />
    )
  }

  const { open, unchecked, noTimeCount } = findFreeTimeCourses(allCourses, toSlots(classes))

  return (
    <section className="mt-8">
      <h2 role="status" className="text-lg font-semibold">
        빈 시간에 지금 자리 있는 과목 {open.length}개
      </h2>
      {isError && (
        <RetryMessage
          message="지금 여석을 확인하지 못했어요. 마지막으로 받은 목록이에요."
          isFetching={isFetching}
          onRetry={() => refetch()}
        />
      )}
      {open.length === 0 && (
        <p className="mt-3 rounded-2xl bg-white px-6 py-12 text-center">지금은 맞는 과목이 없어요.</p>
      )}
      <CourseGrid courses={open} allCourses={allCourses} favorites={favorites} />

      {unchecked.length > 0 && (
        <div className="mt-8">
          <p className="text-sm text-[#6e6e73]">
            누군가 찜한 과목만 1분마다 여석을 확인해요. 시간은 맞지만 여석을 모르는 과목이 {unchecked.length}개 있어요.
          </p>
          <button
            type="button"
            aria-expanded={showUnchecked}
            onClick={() => setShowUnchecked(!showUnchecked)}
            className="mt-3 h-11 cursor-pointer rounded-full bg-white px-5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
          >
            {showUnchecked ? '여석 모르는 과목 접기' : '여석 모르는 과목도 보기'}
          </button>
          {showUnchecked && <UncheckedCourses courses={unchecked} favorites={favorites} />}
        </div>
      )}

      {noTimeCount > 0 && (
        <p className="mt-6 text-sm text-[#6e6e73]">강의시간을 읽을 수 없는 과목 {noTimeCount}개는 뺐어요.</p>
      )}
      <FavoriteSaveError favorites={favorites} />
    </section>
  )
}

// 여석을 모르니까 숫자는 보여주지 않고, 찜해서 확인하게 한다.
function UncheckedCourses({ courses, favorites }: { courses: Course[]; favorites: Favorites }) {
  return (
    <>
      <p className="mt-4 text-sm">하트를 누르면 1분쯤 뒤에 확인하고, 자리가 있으면 위에 나와요.</p>
      <ul className="mt-3 divide-y divide-[#e8e8ed] rounded-2xl bg-white pr-3 pl-6">
        {courses.map((course) => {
          const isFavorite = favorites.favoriteIds?.includes(course.id) ?? false
          return (
            <li key={course.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">
                  {course.name} <span className="font-normal text-[#6e6e73]">{course.section}분반</span>
                </p>
                <p className="text-sm text-[#6e6e73]">
                  {course.category} · {course.professor}
                </p>
                <p className="text-sm text-[#6e6e73]">{course.schedule}</p>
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
    </>
  )
}
