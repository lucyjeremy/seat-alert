import type { QueryClient } from '@tanstack/react-query'
import { useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import type { Seat } from '../api/seats'
import { fetchSeats } from '../api/seats'

// 바뀐 여석을 서버에서 바로 받는다(EventSource: 연결을 하나 열어두고 서버가 보낼 때마다 받는 브라우저 기능).
// 설계와 이렇게 한 까닭은 docs/live-seats.md에 있다.

export const SEATS_KEY = ['seats']

// 화면이 우리 서버에 바로 연결하는 주소. vercel.json의 rewrites와 CSP에도 같은 주소가 있다.
export const LIVE_SERVER = 'https://seat-alert-7k3m.eastasia.cloudapp.azure.com'
const STREAM_PATH = '/api/seats/stream'

// 서버가 이보다 오래 확인을 못 끝냈으면 연결돼 있어도 '바로 받는 중'으로 보지 않는다.
const FRESH_MS = 2 * 60_000
// 서버는 바뀐 것이 없어도 20초마다 신호를 보낸다. 이만큼 조용하면 끊긴 것이다.
const SILENCE_MS = 45_000

// 되던 연결이 거절당하면 서버를 다시 켜는 중일 수 있어서 처음 2분은 자주, 그 뒤로는 점점 뜸하게 다시 건다.
const QUICK_RETRY_PERIOD_MS = 2 * 60_000
const QUICK_RETRY_MS = [10_000, 15_000] as const
const SLOW_RETRY_MS = 30_000
const MAX_RETRY_MS = 5 * 60_000

type Update = { checkedAt: string | null; seats: Seat[] }

export type LiveState = {
  isLive: boolean // 바뀐 여석을 바로 받고 있어서 1분마다 받지 않아도 되는지
  received: number // 받을 때마다 오른다. 여석이 그대로여도 화면이 지난 시간을 다시 계산하게 한다
}

// 이 화면이 연결할 주소. 연결하지 않을 곳이면 null
// 모르는 곳에서 /api로 연결하면 Vercel을 거쳐서 무료 한도를 쓰게 된다.
export function getStreamUrl(hostname: string): string | null {
  if (hostname === 'yeoseok.vercel.app') return LIVE_SERVER + STREAM_PATH
  if (hostname === 'localhost' || hostname === '127.0.0.1') return STREAM_PATH
  return null
}

function laterOf(a: string, b: string): string {
  return Date.parse(a) >= Date.parse(b) ? a : b
}

// 바뀐 과목만 새것으로 바꾼다. 확인한 시각은 뒤로 가지 않게 한다.
export function mergeChanges(current: Seat[], changes: Seat[]): Seat[] {
  const byId = new Map(current.map((seat) => [seat.courseId, seat]))
  for (const seat of changes) {
    const old = byId.get(seat.courseId)
    byId.set(seat.courseId, old ? { ...seat, checkedAt: laterOf(old.checkedAt, seat.checkedAt) } : seat)
  }
  return [...byId.values()]
}

// 서버가 checkedAt에 확인하는 과목을 모두 확인했다. 여석이 그대로인 과목도 그때 확인한 것이다.
export function markChecked(seats: Seat[], checkedAt: string): Seat[] {
  return seats.map((seat) =>
    seat.watched && !seat.unknown ? { ...seat, checkedAt: laterOf(seat.checkedAt, checkedAt) } : seat,
  )
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

// 연결 하나를 맡는다. 여석을 쓰는 화면이 여럿이어도 연결은 하나만 연다.
class LiveSeats {
  private readonly queryClient: QueryClient
  private readonly listeners = new Set<() => void>()
  private state: LiveState = { isLive: false, received: 0 }

  private source: EventSource | null = null
  private isConnected = false
  private checkedAt: string | null = null
  private silenceTimer: ReturnType<typeof setTimeout> | undefined
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private lostAt: number | null = null // 되던 연결이 끊긴 때. 한 번도 안 됐으면 null
  private slowRetryMs = SLOW_RETRY_MS

  constructor(queryClient: QueryClient) {
    this.queryClient = queryClient
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    if (this.listeners.size === 1) {
      document.addEventListener('visibilitychange', this.followVisibility)
      this.followVisibility()
    }
    return () => {
      this.listeners.delete(listener)
      if (this.listeners.size > 0) return
      document.removeEventListener('visibilitychange', this.followVisibility)
      this.disconnect()
    }
  }

  readonly getState = () => this.state

  isLive(): boolean {
    return this.isConnected && this.checkedAt !== null && Date.now() - Date.parse(this.checkedAt) <= FRESH_MS
  }

  // 1분마다 받는 요청이 부른다. 바로 받는 중이면 서버에 묻지 않고 갖고 있는 여석을 돌려준다.
  readonly fetchSeats = async (): Promise<Seat[]> => {
    const current = this.getLiveSeats()
    if (current) return current
    try {
      const seats = await fetchSeats()
      return this.getLiveSeats() ?? this.keepNewer(seats) // 받는 사이에 연결됐으면 연결로 받은 것이 더 새것이다
    } catch (error) {
      const seats = this.getLiveSeats()
      if (seats) return seats
      throw error
    }
  }

  private getLiveSeats(): Seat[] | undefined {
    return this.isLive() ? this.queryClient.getQueryData<Seat[]>(SEATS_KEY) : undefined
  }

  // 연결돼 있으면 live가 아니어도 바뀐 것은 이미 받았다. 요청의 답은 Vercel이 5초까지 갖고 있던 옛것일 수 있어서
  // 더 나중에 확인한 과목만 쓴다. 두 시각 모두 서버가 적은 것이라 이 기기의 시계가 틀려도 된다.
  private keepNewer(seats: Seat[]): Seat[] {
    const current = this.isConnected ? this.queryClient.getQueryData<Seat[]>(SEATS_KEY) : undefined
    if (!current) return seats
    const checkedAt = new Map(current.map((seat) => [seat.courseId, Date.parse(seat.checkedAt)]))
    return mergeChanges(
      current,
      seats.filter((seat) => Date.parse(seat.checkedAt) > (checkedAt.get(seat.courseId) ?? 0)),
    )
  }

  // 화면을 보고 있을 때만 연결한다.
  private readonly followVisibility = () => {
    if (document.hidden) this.disconnect()
    else if (!this.source) this.connect()
  }

  private connect() {
    clearTimeout(this.retryTimer)
    const url = getStreamUrl(window.location.hostname)
    if (!url || typeof EventSource === 'undefined') return

    const source = new EventSource(url)
    this.source = source
    source.addEventListener('seats', (event) => this.receive(JSON.parse(event.data), 'seats'))
    source.addEventListener('changes', (event) => this.receive(JSON.parse(event.data), 'changes'))
    source.addEventListener('ping', (event) => this.receive({ ...JSON.parse(event.data), seats: [] }, 'ping'))
    source.onerror = () => this.handleError(source)
    this.waitForSignal()
  }

  private disconnect() {
    clearTimeout(this.silenceTimer)
    clearTimeout(this.retryTimer)
    this.source?.close()
    this.source = null
    this.setConnected(false)
  }

  private receive({ checkedAt, seats }: Update, name: 'seats' | 'changes' | 'ping') {
    this.waitForSignal()
    this.lostAt = null
    this.slowRetryMs = SLOW_RETRY_MS

    const isNewer =
      checkedAt !== null && (this.checkedAt === null || Date.parse(checkedAt) > Date.parse(this.checkedAt))
    if (name === 'seats' || isNewer) this.checkedAt = checkedAt

    // 새 소식이 없으면 여석을 건드리지 않는다. 건드릴 때마다 1분 타이머가 처음부터 다시 돌아서,
    // 서버의 확인이 멈췄을 때 1분마다 받기로 돌아가지 못한다.
    if (name === 'seats') {
      this.queryClient.setQueryData<Seat[]>(SEATS_KEY, seats)
    } else if (seats.length > 0 || isNewer) {
      this.queryClient.setQueryData<Seat[]>(SEATS_KEY, (current = []) => {
        const merged = mergeChanges(current, seats)
        return checkedAt === null ? merged : markChecked(merged, checkedAt)
      })
    }
    this.setConnected(true)
  }

  private handleError(source: EventSource) {
    if (source !== this.source) return
    if (this.isConnected) this.lostAt = Date.now()
    if (source.readyState !== EventSource.CLOSED) {
      this.setConnected(false) // 브라우저가 스스로 다시 연결한다
      return
    }
    // 서버가 거절했다(502, 503, CORS). 이때는 브라우저가 다시 연결하지 않는다.
    this.disconnect()
    this.retryLater()
  }

  private retryLater() {
    let delay: number
    if (this.lostAt !== null && Date.now() - this.lostAt < QUICK_RETRY_PERIOD_MS) {
      delay = randomBetween(...QUICK_RETRY_MS)
    } else {
      delay = Math.min(randomBetween(this.slowRetryMs, this.slowRetryMs * 1.2), MAX_RETRY_MS)
      this.slowRetryMs = Math.min(this.slowRetryMs * 2, MAX_RETRY_MS)
    }
    this.retryTimer = setTimeout(() => this.connect(), delay)
  }

  // 신호가 올 때마다 다시 센다. 인터넷이 조용히 끊기면 브라우저도 한참 모른다.
  private waitForSignal() {
    clearTimeout(this.silenceTimer)
    this.silenceTimer = setTimeout(() => {
      const wasConnected = this.isConnected
      this.disconnect()
      if (!wasConnected) {
        this.retryLater()
        return
      }
      this.lostAt = Date.now()
      this.connect()
      this.queryClient.invalidateQueries({ queryKey: SEATS_KEY })
    }, SILENCE_MS)
  }

  private setConnected(isConnected: boolean) {
    if (!isConnected && !this.isConnected) return
    this.isConnected = isConnected
    this.state = { isLive: this.isLive(), received: this.state.received + 1 }
    this.listeners.forEach((listener) => listener())
  }
}

const liveSeatsOf = new WeakMap<QueryClient, LiveSeats>()

function getLiveSeats(queryClient: QueryClient): LiveSeats {
  let liveSeats = liveSeatsOf.get(queryClient)
  if (!liveSeats) {
    liveSeats = new LiveSeats(queryClient)
    liveSeatsOf.set(queryClient, liveSeats)
  }
  return liveSeats
}

export function useLiveSeats() {
  const liveSeats = getLiveSeats(useQueryClient())
  const { isLive } = useSyncExternalStore(liveSeats.subscribe, liveSeats.getState)
  return { isLive, fetchSeats: liveSeats.fetchSeats }
}
