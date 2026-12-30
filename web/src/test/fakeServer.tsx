import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import type { AlertSchedule } from '../api/alertSchedule'
import type { SeatRecord } from '../api/seatHistory'
import type { Course } from '../types/course'

type FakeServerOptions = {
  courses: Course[]
  favorites?: number[]
  history?: SeatRecord[] // 모든 과목이 같은 자리 기록을 돌려준다
  schedule?: AlertSchedule
  failing?: string[] // 여기 적은 요청은 500으로 답한다. 예: 'GET /api/courses'
}

// 진짜 서버 대신 답하는 가짜 서버. 찜 목록을 기억한다.
export function startFakeServer({
  courses,
  favorites = [],
  history = [],
  schedule,
  failing = [],
}: FakeServerOptions) {
  const server = { favorites: [...favorites], failing: new Set(failing), requests: [] as string[] }

  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const request = `${init?.method ?? 'GET'} ${path.split('?')[0]}`
    server.requests.push(request)
    if (server.failing.has(request)) return new Response(null, { status: 500 })
    if (request === 'GET /api/courses') return Response.json(courses)
    if (request === 'GET /api/seats') {
      return Response.json(
        courses
          .filter((course) => course.seatsCheckedAt)
          .map(({ id, seatsLeft, seatsCheckedAt, seatsUnknown }) => ({
            courseId: id,
            seatsLeft,
            checkedAt: seatsCheckedAt,
            unknown: seatsUnknown,
            watched: true,
          })),
      )
    }
    if (request === 'GET /api/alert-schedule' && schedule) return Response.json(schedule)
    if (request === 'GET /api/favorites') return Response.json(server.favorites)
    if (/^GET \/api\/courses\/\d+\/seat-history$/.test(request)) return Response.json(history)

    const favorite = request.match(/^(PUT|DELETE|GET) \/api\/favorites\/(\d+)(\/count)?$/)
    if (favorite) {
      const id = Number(favorite[2])
      if (favorite[3]) return Response.json(server.favorites.filter((other) => other === id).length)
      server.favorites = server.favorites.filter((other) => other !== id)
      if (favorite[1] === 'PUT') server.favorites.push(id)
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: 404 })
  })
  return server
}

export function renderPage(page: ReactNode) {
  // 실패를 바로 볼 수 있게 다시 시도하지 않는다.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(page, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  })
}
