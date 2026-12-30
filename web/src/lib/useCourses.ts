import { useQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { fetchCourses } from '../api/courses'
import type { Seat } from '../api/seats'
import type { Course, CourseInfo } from '../types/course'
import { SEATS_KEY, useLiveSeats } from './liveSeats'

// 과목은 거의 안 바뀌니 한 시간에 한 번만 다시 받는다.
// 여석은 바뀔 때마다 서버가 바로 보내준다(liveSeats.ts). 그 연결이 안 될 때만 1분마다 다시 받는다.
// 더 자주 받으면 Vercel 무료 한도를 금방 다 쓴다.
const COURSES_REFRESH_MS = 60 * 60_000
const SEATS_REFRESH_MS = 60_000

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
  const courses = useQuery({
    queryKey: ['courses'],
    queryFn: fetchCourses,
    staleTime: COURSES_REFRESH_MS,
    refetchInterval: COURSES_REFRESH_MS,
  })
  const { isLive, fetchSeats } = useLiveSeats()
  const seats = useQuery({
    queryKey: SEATS_KEY,
    queryFn: fetchSeats,
    refetchInterval: isLive ? false : SEATS_REFRESH_MS,
    refetchOnWindowFocus: !isLive,
  })

  // 여석이 올 때까지 잠깐 기다린다. 못 받았으면 빈 것으로 보고 과목부터 보여준다.
  const seatList = seats.data ?? (seats.isError ? NO_SEATS : undefined)
  const data = useMemo(
    () => (courses.data && seatList ? mergeSeats(courses.data, seatList) : undefined),
    [courses.data, seatList],
  )

  const { refetch: refetchCourses, isError: isCoursesError } = courses
  const { refetch: refetchSeats } = seats
  const refetch = useCallback(() => {
    if (isCoursesError) refetchCourses()
    refetchSeats()
  }, [isCoursesError, refetchCourses, refetchSeats])

  return {
    data,
    isError: courses.isError || seats.isError,
    isFetching: courses.isFetching || seats.isFetching,
    refetch,
  }
}

const NO_SEATS: Seat[] = []
