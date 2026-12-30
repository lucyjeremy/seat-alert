import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Seat } from '../api/seats'
import vercel from '../../vercel.json'
import { makeCourse } from '../test/courses'
import { getStreamUrl, LIVE_SERVER } from './liveSeats'
import { getSeatStatus } from './seatStatus'
import { useCourses } from './useCourses'

// 브라우저의 EventSource 대신 시험이 마음대로 보내고 끊을 수 있는 가짜
class FakeEventSource extends EventTarget {
  static readonly CLOSED = 2
  static all: FakeEventSource[] = []
  static get last() {
    return FakeEventSource.all.at(-1)!
  }

  readyState = 0
  onerror: (() => void) | null = null
  url: string

  constructor(url: string) {
    super()
    this.url = url
    FakeEventSource.all.push(this)
  }

  close() {
    this.readyState = 2
  }

  send(name: 'seats' | 'changes' | 'ping', data: object) {
    this.readyState = 1
    act(() => {
      this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }))
    })
  }

  // 인터넷이 잠깐 끊겼다. 브라우저가 스스로 다시 연결한다.
  drop() {
    this.readyState = 0
    act(() => this.onerror?.())
  }

  // 서버가 502나 503으로 답했다. 브라우저는 다시 연결하지 않는다.
  refuse() {
    this.readyState = 2
    act(() => this.onerror?.())
  }
}

const SECOND = 1_000
const MINUTE = 60 * SECOND

let seatRequests = 0
let answer: () => Response | Promise<Response>
let queryClient: QueryClient

function at(msAgo: number): string {
  return new Date(Date.now() - msAgo).toISOString()
}

function seat(changes: Partial<Seat> = {}): Seat {
  return { courseId: 1, seatsLeft: 2, checkedAt: at(0), unknown: false, watched: true, ...changes }
}

function hide(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  })
}

function wait(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms))
}

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

function openPage(count = 1) {
  return Array.from({ length: count }, () => renderHook(() => useCourses(), { wrapper }))[0]
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  vi.stubGlobal('EventSource', FakeEventSource)
  FakeEventSource.all = []
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  seatRequests = 0
  answer = () => Response.json([seat({ seatsLeft: 9 })])
  vi.stubGlobal('fetch', async (path: string) => {
    if (path.startsWith('/api/courses')) return Response.json([makeCourse({ id: 1 }), makeCourse({ id: 2 })])
    seatRequests += 1
    return answer()
  })
})

afterEach(() => {
  hide(false)
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('바뀐 여석을 받자마자 보여주고, 그동안은 1초마다 받지 않는다', async () => {
  const { result } = openPage()
  await wait(0)
  expect(result.current.data?.[0].seatsLeft).toBe(9)

  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat(), seat({ courseId: 2, seatsLeft: 0 })] })
  FakeEventSource.last.send('changes', { checkedAt: at(0), seats: [seat({ courseId: 2, seatsLeft: 1 })] })
  await wait(0)
  expect(result.current.data?.map((course) => course.seatsLeft)).toEqual([2, 1])

  for (let i = 0; i < 15; i++) {
    await wait(20 * SECOND)
    FakeEventSource.last.send('ping', { checkedAt: at(0) })
  }
  await wait(0)
  expect(seatRequests).toBe(1)
  expect(result.current.data?.[0].seatsCheckedAt).toBe(at(0)) // 여석이 그대로여도 확인한 시각은 새것이다
})

test('여석을 쓰는 곳이 여럿이어도 연결은 하나다', async () => {
  openPage(3)
  await wait(0)
  expect(FakeEventSource.all).toHaveLength(1)
})

test('신호의 시각은 확인하고 있는 과목에만 적고, 뒤로 가지 않는다', async () => {
  answer = () => Response.json([])
  const { result } = openPage()
  await wait(0)
  const old = at(10 * MINUTE)
  FakeEventSource.last.send('seats', {
    checkedAt: at(MINUTE),
    seats: [seat({ checkedAt: at(MINUTE), unknown: true }), seat({ courseId: 2, checkedAt: old, watched: false })],
  })
  const unknownAt = at(MINUTE)
  FakeEventSource.last.send('ping', { checkedAt: at(0) })
  await wait(0)
  expect(result.current.data?.map((course) => course.seatsCheckedAt)).toEqual([unknownAt, old])

  const newest = at(0)
  FakeEventSource.last.send('seats', { checkedAt: newest, seats: [seat({ checkedAt: newest })] })
  FakeEventSource.last.send('changes', { checkedAt: newest, seats: [seat({ checkedAt: at(5 * SECOND), seatsLeft: 3 })] })
  await wait(0)
  expect(result.current.data?.[0]).toMatchObject({ seatsLeft: 3, seatsCheckedAt: newest })
})

test('연결돼 있어도 서버의 확인이 멈췄으면 1초마다 받기로 돌아간다', async () => {
  openPage()
  await wait(0)
  const stoppedAt = at(0)
  FakeEventSource.last.send('seats', { checkedAt: stoppedAt, seats: [seat()] })

  for (let i = 0; i < 7; i++) {
    expect(seatRequests).toBe(1) // 2분까지는 믿는다
    await wait(20 * SECOND)
    FakeEventSource.last.send('ping', { checkedAt: stoppedAt })
  }
  // 2분 20초의 신호에서 알아챘다. 새 소식이 없는 신호는 여석을 건드리지 않는다. 건드리면 다시 받을 때가 자꾸 미뤄진다.
  const { dataUpdatedAt } = queryClient.getQueryState(['seats'])!
  await wait(SECOND / 2)
  FakeEventSource.last.send('ping', { checkedAt: stoppedAt })
  expect(queryClient.getQueryState(['seats'])!.dataUpdatedAt).toBe(dataUpdatedAt)
  await wait(2.5 * SECOND)
  expect(seatRequests).toBe(4)
  expect(FakeEventSource.all).toHaveLength(1)
})

test('서버가 아직 확인을 끝낸 적이 없으면 바로 받는 중으로 보지 않는다', async () => {
  const { result } = openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: null, seats: [seat({ seatsLeft: 4 })] })
  await wait(0)
  expect(result.current.data?.[0].seatsLeft).toBe(4)
  FakeEventSource.last.send('ping', { checkedAt: null })
  await wait(3 * SECOND)
  expect(seatRequests).toBe(4)
})

test('먼저 보낸 요청이 연결보다 늦게 오거나 실패해도 새 여석을 덮지 않는다', async () => {
  let finish: (response: Response) => void = () => {}
  answer = () => new Promise((resolve) => (finish = resolve))
  const { result } = openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat({ seatsLeft: 5 })] })
  finish(Response.json([seat({ seatsLeft: 9 })]))
  await wait(0)
  expect(result.current.data?.[0].seatsLeft).toBe(5)

  await act(async () => void result.current.refetch())
  expect(seatRequests).toBe(1) // 바로 받는 중이면 다시 받으라고 해도 서버에 묻지 않는다

  FakeEventSource.last.drop()
  await act(async () => void result.current.refetch())
  expect(seatRequests).toBe(2)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat({ seatsLeft: 6 })] })
  finish(new Response(null, { status: 500 }))
  await wait(0)
  expect(result.current).toMatchObject({ isError: false })
  expect(result.current.data?.[0].seatsLeft).toBe(6)
})

test.each([
  ['기기의 시계가 3분 빨라도', 3 * MINUTE],
  ['서버가 3분째 일부를 못 읽어도', 0],
])('%s, 늦게 온 옛 답이 방금 받은 여석을 덮지 않는다', async (_, clockAhead) => {
  const server = (msAgo: number) => at(clockAhead + msAgo) // 서버의 시계로 잰 시각
  const allCheckedAt = server(clockAhead ? 0 : 3 * MINUTE)
  const { result } = openPage()
  await wait(0)
  const old = server(6 * SECOND)
  const seats = [seat({ checkedAt: old }), seat({ courseId: 2, checkedAt: old, watched: false })]
  FakeEventSource.last.send('seats', { checkedAt: allCheckedAt, seats })
  FakeEventSource.last.send('changes', { checkedAt: allCheckedAt, seats: [seat({ seatsLeft: 0, checkedAt: server(0) })] })

  // Vercel이 갖고 있던 옛 답. 1번 과목은 그 뒤에 꽉 찼고, 2번 과목은 이 답이 더 새것이다.
  const newer = server(5 * SECOND)
  answer = () =>
    Response.json([seat({ seatsLeft: 2, checkedAt: newer }), seat({ courseId: 2, seatsLeft: 7, checkedAt: newer })])
  await act(async () => result.current.refetch())
  await wait(0)
  expect(seatRequests).toBe(2)
  expect(result.current.data?.map((course) => course.seatsLeft)).toEqual([0, 7])
})

test('화면을 안 보는 동안은 닫고, 다시 보면 바로 연결한다', async () => {
  openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat()] })

  hide(true)
  expect(FakeEventSource.last.readyState).toBe(2)
  await wait(10 * MINUTE)
  expect(FakeEventSource.all).toHaveLength(1)

  hide(false)
  expect(FakeEventSource.all).toHaveLength(2)
})

test('안 보이는 채로 열리거나, 다시 걸기를 기다리다 숨으면 연결하지 않는다', async () => {
  hide(true)
  openPage()
  await wait(10 * MINUTE)
  expect(FakeEventSource.all).toHaveLength(0)

  hide(false)
  FakeEventSource.last.refuse()
  hide(true)
  await wait(10 * MINUTE)
  expect(FakeEventSource.all).toHaveLength(1)
})

test('45초 동안 조용하면 닫고 다시 연결하면서 여석을 한 번 받는다', async () => {
  openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat()] })

  await wait(44 * SECOND)
  expect(FakeEventSource.all).toHaveLength(1)
  await wait(SECOND)
  expect(FakeEventSource.all).toHaveLength(2)
  expect(FakeEventSource.all[0].readyState).toBe(2)
  expect(seatRequests).toBe(2)
})

test('처음부터 아무것도 안 오면 45초 뒤에 닫고, 바로 다시 걸지는 않는다', async () => {
  openPage()
  await wait(45 * SECOND)
  expect(FakeEventSource.all).toHaveLength(1)
  expect(FakeEventSource.last.readyState).toBe(2)
  await wait(29 * SECOND)
  expect(FakeEventSource.all).toHaveLength(1)
  await wait(SECOND)
  expect(FakeEventSource.all).toHaveLength(2)
})

test('다시 거는 때가 화면마다 다르다', async () => {
  vi.mocked(Math.random).mockReturnValue(0.99)
  openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat()] })
  FakeEventSource.last.refuse()
  await wait(14 * SECOND)
  expect(FakeEventSource.all).toHaveLength(1)
  for (let i = 0; i < 3; i++) {
    await wait(15 * SECOND)
    expect(FakeEventSource.all).toHaveLength(2 + i)
    FakeEventSource.last.refuse()
  }
})

test('되던 연결이 거절당하면 2분은 10초마다, 그 뒤는 점점 뜸하게 다시 건다', async () => {
  openPage()
  await wait(0)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat()] })
  FakeEventSource.last.refuse()

  for (let i = 1; i <= 12; i++) {
    await wait(10 * SECOND)
    expect(FakeEventSource.all).toHaveLength(1 + i)
    FakeEventSource.last.refuse()
  }
  const gaps = []
  for (let i = 0; i < 6; i++) {
    const count = FakeEventSource.all.length
    let seconds = 0
    while (FakeEventSource.all.length === count) {
      await wait(10 * SECOND)
      seconds += 10
    }
    gaps.push(seconds)
    FakeEventSource.last.refuse()
  }
  expect(gaps).toEqual([30, 60, 120, 240, 300, 300])

  await wait(5 * MINUTE)
  FakeEventSource.last.send('seats', { checkedAt: at(0), seats: [seat()] })
  FakeEventSource.last.refuse()
  const count = FakeEventSource.all.length
  await wait(10 * SECOND)
  expect(FakeEventSource.all).toHaveLength(count + 1) // 한 번 됐으면 처음부터 다시 센다
})

test('처음부터 연결이 안 되면 뜸하게 다시 걸고, 여석은 1초마다 받는다', async () => {
  const { result } = openPage()
  await wait(0)
  FakeEventSource.last.refuse()
  answer = () => Response.json([seat({ seatsLeft: 3 })])
  await wait(1.5 * SECOND)
  expect(result.current.data?.[0].seatsLeft).toBe(3)
  await wait(27.5 * SECOND)
  expect(FakeEventSource.all).toHaveLength(1)
  expect(seatRequests).toBe(30)
  await wait(SECOND)
  expect(FakeEventSource.all).toHaveLength(2)
})

test('받은 여석이 그대로여도 확인한 지 5분이 넘으면 지금 자리가 있다고 하지 않는다', async () => {
  vi.stubGlobal('EventSource', undefined)
  const stopped = [seat()] // 서버의 확인이 멈춰서 똑같은 답만 온다
  answer = () => Response.json(stopped)
  const { result } = renderHook(
    () => {
      const { data } = useCourses()
      return data && getSeatStatus(data[0])
    },
    { wrapper },
  )
  await wait(4 * MINUTE)
  expect(result.current).toBe('few')
  await wait(3 * MINUTE)
  expect(result.current).toBe('unchecked')
})

test('브라우저가 이 기능을 모르거나 화면을 떠나면 연결하지 않는다', async () => {
  const { unmount } = openPage()
  await wait(0)
  unmount()
  expect(FakeEventSource.last.readyState).toBe(2)

  vi.stubGlobal('EventSource', undefined)
  const { result } = openPage()
  await wait(MINUTE)
  expect(result.current.data?.[0].seatsLeft).toBe(9)
  expect(FakeEventSource.all).toHaveLength(1)
})

test('진짜 주소에서는 우리 서버로 바로 연결하고, 모르는 주소에서는 연결하지 않는다', () => {
  expect(getStreamUrl('yeoseok.vercel.app')).toBe(`${LIVE_SERVER}/api/seats/stream`)
  expect(getStreamUrl('localhost')).toBe('/api/seats/stream')
  expect(getStreamUrl('127.0.0.1')).toBe('/api/seats/stream')
  expect(getStreamUrl('seat-alert-git-abc.vercel.app')).toBeNull()
  expect(getStreamUrl('something.trycloudflare.com')).toBeNull()
})

test('연결하는 서버가 배포 설정과 같고, 브라우저가 막지 않는다', () => {
  expect(vercel.rewrites[0].destination).toBe(`${LIVE_SERVER}/api/:path*`)
  const csp = vercel.headers[0].headers.find(({ key }) => key === 'Content-Security-Policy')!.value
  const connectSrc = csp.split(';').find((rule) => rule.trim().startsWith('connect-src'))!
  expect(connectSrc.trim().split(' ')).toContain(LIVE_SERVER)
})
