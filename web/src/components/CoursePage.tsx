import { fetchFavoriteCount } from '../api/favorites'
import { CHECK_INTERVAL } from '../lib/checkInterval'
import { COURSE_COLUMNS } from '../lib/courseColumns'
import { findOpenCourses } from '../lib/findOpenCourses'
import { REGISTRATION_PAGE_URL } from '../lib/registrationPage'
import { useCourses } from '../lib/useCourses'
import { useFavorites } from '../lib/useFavorites'
import { useRefreshingQuery } from '../lib/useRefreshingQuery'
import type { Course } from '../types/course'
import { CopyButton } from './CopyButton'
import { FavoriteButton } from './FavoriteButton'
import { FavoriteSaveError } from './FavoriteSaveError'
import { Footer } from './Footer'
import { Notice } from './Notice'
import { RetryMessage } from './RetryMessage'
import { SeatCount } from './SeatCount'
import { SeatHistory } from './SeatHistory'
import { BackLink } from './ui/BackLink'
import { buttonStyle } from './ui/buttonStyle'

function goToFavorites() {
  window.location.assign('/?favorite=1')
}

// 자리가 났다는 알림을 누르면 나오는 화면. 주소는 /courses/과목id
export function CoursePage({ courseId }: { courseId: number }) {
  const { data: courses, isError, refetch } = useCourses()
  const { data: favoriteCount } = useRefreshingQuery({
    queryKey: ['favorite-count', courseId],
    queryFn: () => fetchFavoriteCount(courseId),
  })
  const favorites = useFavorites()
  const isFavorite = favorites.favoriteIds?.includes(courseId) ?? false
  const course = courses?.find((other) => other.id === courseId)

  return (
    <div className="mx-auto max-w-md px-5 py-8">
      <header>
        <BackLink href="/?favorite=1">찜한 과목</BackLink>
      </header>

      <main>
        {!courses && !isError && (
          <div role="status" className="mt-2 h-96 animate-pulse rounded-2xl bg-white motion-reduce:animate-none">
            <span className="sr-only">과목을 불러오는 중이에요</span>
          </div>
        )}
        {!courses && isError && (
          <Notice
            title="과목을 불러오지 못했어요"
            description="인터넷 연결을 확인하고 다시 불러와 주세요."
            actionLabel="다시 불러오기"
            onAction={() => refetch()}
          />
        )}
        {courses && !course && (
          <Notice
            title="없는 과목이에요"
            description="과목이 바뀌었거나 주소가 잘못됐어요."
            actionLabel="찜한 과목 보기"
            onAction={goToFavorites}
          />
        )}

        {courses && course && (
          <>
            {isError && (
              <RetryMessage
                message="지금 여석을 확인하지 못했어요. 마지막으로 받은 숫자예요."
                onRetry={() => refetch()}
              />
            )}

            {favorites.isLoadFailed && (
              <RetryMessage message="이 과목을 찜했는지 확인하지 못했어요." onRetry={() => favorites.reload()} />
            )}

            <section className="relative mt-2 rounded-2xl bg-white p-6">
              <p className="text-sm text-sub">
                {course.category} · {course.credits}학점
              </p>
              <h1 className="mt-1 pr-10 text-2xl font-bold tracking-tight">{course.name}</h1>
              <div className="absolute top-3 right-3">
                <FavoriteButton
                  course={course}
                  isFavorite={isFavorite}
                  disabled={favorites.favoriteIds === undefined}
                  onToggle={() => favorites.change({ courseIds: [courseId], favorite: !isFavorite })}
                />
              </div>
              <p className="mt-3 text-sm">
                {course.professor} · {course.section}분반
              </p>
              <p className="mt-1 text-sm text-sub">{course.schedule}</p>

              <div className="mt-6">
                <SeatCount course={course} isWatched={isFavorite || (favoriteCount ?? 0) > 0} />
              </div>
              {favoriteCount !== undefined && favoriteCount > 0 && (
                <p className="mt-3 text-sm text-sub">
                  <span className="font-medium text-ink tabular-nums">{favoriteCount}명</span>이 이 분반을 찜했어요.
                </p>
              )}

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
                <div>
                  <p className="text-sm text-sub">과목번호</p>
                  <p className="font-semibold tabular-nums">{course.code}</p>
                </div>
                <CopyButton text={course.code} label="복사하기" />
              </div>

              <a
                href={REGISTRATION_PAGE_URL}
                target="_blank"
                rel="noreferrer"
                className={buttonStyle({ size: 'large', className: 'mt-4 flex items-center justify-center' })}
              >
                수강신청 페이지로 가기
              </a>
              <p className="mt-3 text-sm text-sub">
                신청은 학교 페이지에서 직접 해야 해요. 그사이에 자리가 찰 수 있어요.
              </p>
            </section>

            <CourseInfoList course={course} />

            <SeatHistory course={course} />

            <section className="mt-8">
              <h2 className="text-lg font-semibold">지금 자리 있는 다른 과목</h2>
              <OpenCourses courses={findOpenCourses(courses, course)} />
            </section>

            <FavoriteSaveError favorites={favorites} />
          </>
        )}
      </main>

      <Footer />
    </div>
  )
}

// 학교 조회 화면에 있는 나머지 칸. 안 적혀 있는 칸은 빼고 보여준다.
function CourseInfoList({ course }: { course: Course }) {
  const rows = COURSE_COLUMNS.filter((column) => !column.isBasic)
    .map(({ label, read }) => ({ label, text: read(course) }))
    .filter(({ text }) => text !== '')

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">과목 정보</h2>
      <dl className="mt-3 divide-y divide-line rounded-2xl bg-white px-6 text-sm">
        {rows.map(({ label, text }) => (
          <div key={label} className="flex justify-between gap-6 py-3">
            <dt className="shrink-0 text-sub">{label}</dt>
            <dd className="text-right">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function OpenCourses({ courses }: { courses: ReturnType<typeof findOpenCourses> }) {
  return (
    <>
      {courses.length > 0 ? (
        <ul className="mt-3 divide-y divide-line rounded-2xl bg-white px-6">
          {courses.map((course) => (
            <li key={course.id}>
              <a href={`/courses/${course.id}`} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-medium">
                    {course.name} <span className="font-normal text-sub">{course.section}분반</span>
                  </p>
                  <p className="mt-0.5 text-sm text-sub">{course.professor}</p>
                  <p className="text-sm text-sub">{course.schedule}</p>
                </div>
                <p className="shrink-0 text-sm text-sub">
                  여석 <span className="text-lg font-semibold text-ink tabular-nums">{course.seatsLeft}</span>
                </p>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl bg-white px-6 py-8 text-center text-sm">지금은 자리 있는 과목이 안 보여요.</p>
      )}
      <p className="mt-3 text-sm text-sub">누군가 찜한 과목만 {CHECK_INTERVAL}마다 확인해서, 여기 없는 과목에도 자리가 있을 수 있어요.</p>
    </>
  )
}
