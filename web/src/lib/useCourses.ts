import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { fetchCourses } from '../api/courses'
import type { Seat } from '../api/seats'
import type { Course, CourseInfo } from '../types/course'
import { SEATS_KEY, useLiveSeats } from './liveSeats'
import { REFRESH_MS, useRefreshingQuery } from './useRefreshingQuery'

// 과목은 거의 안 바뀌니 한 시간에 한 번만 다시 받는다. 아직 못 받았으면 받을 때까지 1초마다 해본다.
// 여석은 바뀔 때마다 서버가 바로 보내준다(liveSeats.ts). 그 연결이 안 될 때만 1초마다 다시 받는다.
const COURSES_REFRESH_MS = 60 * 60_000
const REDRAW_MS = 60_000

export function mergeSeats(courses: CourseInfo[], seats: Seat[]): Course[] {
  const byId = new Map(seats.map((seat) => [seat.courseId, seat]))
  return courses.map((course) => {
    const seat = byId.get(course.id)
    return {
      ...course,
      seatsLeft: seat?.seatsLeft ?? 0,
      seatsCheckedAt: seat?.checkedAt ?? null,
      seatsUnknown: seat?.unknown ?? false,
    }
  })
}

// 과목과 여석을 따로 받아서 하나로 합쳐 준다. 여석을 못 받아도 과목은 보여줄 수 있다.
export function useCourses() {
  const courses = useRefreshingQuery({
    queryKey: ['courses'],
    queryFn: fetchCourses,
    staleTime: COURSES_REFRESH_MS,
    refetchInterval: (query) => (query.state.data ? COURSES_REFRESH_MS : REFRESH_MS),
  })
  const { isLive, fetchSeats } = useLiveSeats()
  const seats = useRefreshingQuery({
    queryKey: SEATS_KEY,
    queryFn: fetchSeats,
    refetchInterval: isLive ? false : REFRESH_MS,
    refetchOnWindowFocus: !isLive,
  })

  // 받은 여석이 그대로면 화면을 다시 그리지 않는다. 그래도 확인한 지 5분이 넘은 여석은 알아채야 해서 가끔 다시 그린다.
  const [, redraw] = useReducer((count: number) => count + 1, 0)
  useEffect(() => {
    const timer = setInterval(redraw, REDRAW_MS)
    return () => clearInterval(timer)
  }, [])

  // 여석이 올 때까지 잠깐 기다린다. 못 받았으면 빈 것으로 보고 과목부터 보여준다.
  const seatList = seats.data ?? (seats.isError ? NO_SEATS : undefined)
  const data = useMemo(
    () => (courses.data && seatList ? mergeSeats(courses.data, seatList) : undefined),
    [courses.data, seatList],
  )

  const { refetch: refetchCourses, isError: isCoursesError } = courses
  const { refetch: refetchSeats } = seats
  const refetch = useCallback(
    () => Promise.all([isCoursesError && refetchCourses(), refetchSeats()]),
    [isCoursesError, refetchCourses, refetchSeats],
  )

  return {
    data,
    isError: courses.isError || seats.isError,
    refetch,
  }
}

const NO_SEATS: Seat[] = []
