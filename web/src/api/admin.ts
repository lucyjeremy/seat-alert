import type { MyInquiry } from './inquiries'
import type { Announcement } from './notices'

export type AlertSwitch = {
  stopped: boolean // true면 아무에게도 알림을 보내지 않는다
  changedAt: string // 멈추거나 켠 시각
}

export type AdminDay = {
  date: string // 한국 날짜. 예: '2026-12-30'
  checks: number // 여석을 확인한 횟수
  failedChecks: number // 그중 한 과목이라도 못 읽은 횟수
  alertsSent: number
  alertsFailed: number
}

export type AdminStatus = {
  lastCheckedAt: string | null // 여석을 마지막으로 제대로 읽은 시각
  watchedCourses: number // 누가 찜해서 지금 확인하는 과목 수
  unknownCourses: number // 이어서 못 읽어 '지금 확인 안 됨'이 뜬 과목 수
  late: boolean // 확인이 제때 돌지 않고 있으면 true
  days: AdminDay[] // 오늘부터 거꾸로 7일
}

export class WrongKeyError extends Error {}
export class LoginRequiredError extends Error {}

// 관리자 기능을 쓸 때마다 보여주는 10분짜리 출입증. 화면을 닫으면 사라지게 변수에만 둔다.
let accessToken: string | null = null
let refreshing: Promise<void> | null = null

async function send(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`/api/admin${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    signal: AbortSignal.timeout(10_000),
  })
}

function checkOk(response: Response) {
  if (!response.ok) throw new Error(`관리자 요청이 실패했어요 (${response.status})`)
}

// 브라우저에 남아 있는 로그인 쿠키로 출입증을 새로 받는다. 쿠키는 브라우저가 알아서 같이 보낸다.
async function refresh() {
  accessToken = null
  const response = await send('/session/refresh', { method: 'POST' })
  if (response.status === 401) throw new LoginRequiredError()
  checkOk(response)
  accessToken = (await response.json()).accessToken
}

// 여러 요청이 한꺼번에 출입증을 찾으면 하나만 받아서 같이 쓴다.
function refreshOnce(): Promise<void> {
  refreshing ??= refresh().finally(() => {
    refreshing = null
  })
  return refreshing
}

// 출입증이 없거나 끝났으면 새로 받아서 한 번 더 보낸다.
async function request(path: string, init?: RequestInit): Promise<Response> {
  if (!accessToken) await refreshOnce()
  let response = await send(path, init)
  if (response.status === 401) {
    await refreshOnce()
    response = await send(path, init)
  }
  checkOk(response)
  return response
}

export async function login(key: string): Promise<void> {
  const response = await send('/session', { method: 'POST', body: JSON.stringify({ key }) })
  if (response.status === 401) throw new WrongKeyError()
  checkOk(response)
  accessToken = (await response.json()).accessToken
}

export async function logout(): Promise<void> {
  accessToken = null
  checkOk(await send('/session', { method: 'DELETE' }))
  // 1초마다 받는 요청이 로그아웃하는 사이에 출입증을 새로 받았을 수 있다. 그것까지 버려야 정말 나간다.
  await refreshing?.catch(() => {})
  accessToken = null
}

export async function fetchAlertSwitch(): Promise<AlertSwitch> {
  return (await request('/alerts')).json()
}

export async function changeAlertSwitch(stopped: boolean): Promise<AlertSwitch> {
  return (await request('/alerts', { method: 'PUT', body: JSON.stringify({ stopped }) })).json()
}

export async function fetchAdminStatus(): Promise<AdminStatus> {
  return (await request('/status')).json()
}

export type AdminInquiry = MyInquiry & {
  browser: string | null
  alertsOn: boolean // 문의한 기기가 지금 알림을 켜뒀는지
  grade: number | null
  favorites: number // 찜한 과목 수
}

export type AdminInquiryList = {
  waiting: number // 아직 답변하지 않은 문의 수
  alertsMe: boolean // 새 문의가 오면 이 기기로 알림이 오는지
  inquiries: AdminInquiry[]
}

export async function fetchInquiries(): Promise<AdminInquiryList> {
  return (await request('/inquiries')).json()
}

export async function fetchInquiryPhoto(id: number): Promise<Blob> {
  return (await request(`/inquiries/${id}/photo`)).blob()
}

// 학생에게 알림이 갔으면 notified가 true다.
export async function answerInquiry(id: number, answer: string): Promise<{ notified: boolean }> {
  return (await request(`/inquiries/${id}/answer`, { method: 'PUT', body: JSON.stringify({ answer }) })).json()
}

export async function setAlertsMe(on: boolean): Promise<void> {
  await request('/inquiries/alerts-me', { method: on ? 'PUT' : 'DELETE' })
}

export async function fetchAdminNotices(): Promise<Announcement[]> {
  return (await request('/notices')).json()
}

// id가 없으면 새로 쓰고, 있으면 고친다.
export async function saveNotice(id: number | null, title: string, content: string): Promise<void> {
  const body = JSON.stringify({ title, content })
  await (id === null ? request('/notices', { method: 'POST', body }) : request(`/notices/${id}`, { method: 'PUT', body }))
}

export async function removeNotice(id: number): Promise<void> {
  await request(`/notices/${id}`, { method: 'DELETE' })
}
