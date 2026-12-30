import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { AdminDay, AdminInquiry, AdminStatus } from '../api/admin'
import { renderPage } from '../test/fakeServer'
import { makeGate } from '../test/gate'
import { AdminPage } from './AdminPage'

const KEY = 'right-key'

const days: AdminDay[] = ['2026-12-30', '2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24'].map(
  (date) => ({ date, checks: 0, failedChecks: 0, alertsSent: 0, alertsFailed: 0 }),
)
days[0] = { date: '2026-12-30', checks: 1234, failedChecks: 2, alertsSent: 17, alertsFailed: 1 }

const status: AdminStatus = { lastCheckedAt: '2026-12-30T01:02:03Z', watchedCourses: 3, unknownCourses: 0, late: false, days }

let serverCount = 0

// 진짜 서버처럼 출입증과 쿠키를 따로 본다. cookie가 true면 브라우저에 로그인이 남아 있다는 뜻이다.
function startAdminServer({ cookie = false, failing = [] as string[] } = {}) {
  serverCount += 1
  const server = {
    cookie,
    failing: new Set(failing),
    token: `token-${serverCount}-1`, // 지금 통하는 출입증
    stopped: false,
    inquiries: [] as AdminInquiry[],
    requests: [] as string[],
    lateArrivals: {} as Record<string, Promise<void>>, // 이 요청은 여기 적은 것이 끝나야 서버에 닿는다
    lateAnswers: {} as Record<string, Promise<void>>, // 이 요청의 답은 여기 적은 것이 끝나야 화면에 닿는다
    expireToken: () => {
      server.token = `${server.token}+`
    },
  }

  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const request = `${init?.method ?? 'GET'} ${path.replace('/api/admin', '')}`
    server.requests.push(request)
    await server.lateArrivals[request]
    const response = answer(request, init)
    await server.lateAnswers[request]
    return response
  })

  function answer(request: string, init?: RequestInit): Response {
    if (server.failing.has(request)) return new Response(null, { status: 500 })

    if (request === 'POST /session') {
      if (JSON.parse(String(init?.body)).key !== KEY) return new Response(null, { status: 401 })
      server.cookie = true
      return Response.json({ accessToken: server.token })
    }
    if (request === 'POST /session/refresh') {
      return server.cookie ? Response.json({ accessToken: server.token }) : new Response(null, { status: 401 })
    }
    if (request === 'DELETE /session') {
      server.cookie = false
      return new Response(null, { status: 204 })
    }

    const { Authorization } = (init?.headers ?? {}) as Record<string, string>
    if (Authorization !== `Bearer ${server.token}`) return new Response(null, { status: 401 })
    if (request === 'GET /status') return Response.json(status)
    if (request === 'GET /notices') return Response.json([])
    if (request === 'GET /inquiries') {
      const waiting = server.inquiries.filter((inquiry) => !inquiry.answer).length
      return Response.json({ waiting, alertsMe: false, inquiries: server.inquiries })
    }
    if (request === 'PUT /inquiries/7/answer') {
      server.inquiries = server.inquiries.map((inquiry) => ({ ...inquiry, answer: JSON.parse(String(init?.body)).answer }))
      return Response.json({ notified: true })
    }
    if (request === 'PUT /alerts') server.stopped = JSON.parse(String(init?.body)).stopped
    return Response.json({ stopped: server.stopped, changedAt: '2026-12-30T01:00:00Z' })
  }
  return server
}

function countRequests(server: { requests: string[] }, request: string): number {
  return server.requests.filter((other) => other === request).length
}

test('열쇠가 틀리면 알려주고, 맞으면 관리자 화면이 나온다', async () => {
  startAdminServer()
  renderPage(<AdminPage />)

  await userEvent.type(await screen.findByLabelText('관리자 열쇠'), 'wrong')
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
  expect(await screen.findByText('열쇠가 맞지 않아요.')).toBeInTheDocument()

  await userEvent.clear(screen.getByLabelText('관리자 열쇠'))
  await userEvent.type(screen.getByLabelText('관리자 열쇠'), KEY)
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))

  expect(await screen.findByText('여석을 잘 확인하고 있어요')).toBeInTheDocument()
  expect(screen.queryByLabelText('관리자 열쇠')).not.toBeInTheDocument()
})

test('로그인하고 답을 기다리는 동안 연결하지 못했다고 하지 않는다', async () => {
  const server = startAdminServer()
  renderPage(<AdminPage />)
  await userEvent.type(await screen.findByLabelText('관리자 열쇠'), KEY)
  const answer = makeGate()
  server.lateAnswers['GET /alerts'] = answer.opened
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))

  expect(await screen.findByRole('status', { name: '불러오는 중이에요' })).toBeInTheDocument()
  expect(screen.queryByText('서버에 연결하지 못했어요')).not.toBeInTheDocument()
  answer.open()
  expect(await screen.findByText('여석을 잘 확인하고 있어요')).toBeInTheDocument()
})

test('로그인이 남아 있으면 열쇠를 묻지 않고, 출입증은 한 번만 받는다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)

  expect(await screen.findByText('여석을 잘 확인하고 있어요')).toBeInTheDocument()
  expect(server.requests.filter((request) => request === 'POST /session/refresh')).toHaveLength(1)
})

test('마지막 확인 시각, 오늘 실패한 횟수, 오늘 보낸 알림 수를 보여준다', async () => {
  startAdminServer({ cookie: true })
  renderPage(<AdminPage />)

  const figure = async (label: string) => (await screen.findByText(label)).nextElementSibling
  expect(await figure('마지막 확인')).toHaveTextContent(/\d\d:\d\d/)
  expect(await figure('오늘 실패')).toHaveTextContent('2번')
  expect(await figure('오늘 알림')).toHaveTextContent('17개')

  const today = screen.getByRole('row', { name: /^오늘/ })
  expect(within(today).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1,234', '2', '17', '1'])
  expect(screen.getAllByRole('row')).toHaveLength(8)
})

test('출입증이 끝났으면 알아서 새로 받아서 멈춘다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)
  const stop = await screen.findByRole('button', { name: '모든 알림 멈추기' })

  server.expireToken()
  await userEvent.click(stop)

  expect(await screen.findByText('모든 알림을 멈췄어요')).toBeInTheDocument()
  expect(server.stopped).toBe(true)
})

test('확인 기록을 못 불러와도 멈춤 스위치는 쓸 수 있다', async () => {
  const server = startAdminServer({ cookie: true, failing: ['GET /status'] })
  renderPage(<AdminPage />)

  await userEvent.click(await screen.findByRole('button', { name: '모든 알림 멈추기' }))
  await waitFor(() => expect(server.stopped).toBe(true))
  expect(await screen.findByText(/확인 기록을 불러오지 못했어요/, undefined, { timeout: 3000 })).toBeInTheDocument()
})

test('멈추는 사이에 부른 옛 답이 늦게 와도 멈춘 상태를 덮지 않는다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)
  const stop = await screen.findByRole('button', { name: '모든 알림 멈추기' })
  const arrive = makeGate()
  const answer = makeGate()
  server.lateArrivals['PUT /alerts'] = arrive.opened
  await userEvent.click(stop)
  server.lateAnswers['GET /alerts'] = answer.opened
  const before = countRequests(server, 'GET /alerts')
  await waitFor(() => expect(countRequests(server, 'GET /alerts')).toBeGreaterThan(before), { timeout: 3000 })

  arrive.open()
  expect(await screen.findByText('모든 알림을 멈췄어요')).toBeInTheDocument()
  answer.open()
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(screen.getByText('모든 알림을 멈췄어요')).toBeInTheDocument()
})

test('멈추지 못했으면 멈췄다고 하지 않는다', async () => {
  startAdminServer({ cookie: true, failing: ['PUT /alerts'] })
  renderPage(<AdminPage />)

  await userEvent.click(await screen.findByRole('button', { name: '모든 알림 멈추기' }))

  expect(await screen.findByText(/서버에 전하지 못했어요/)).toBeInTheDocument()
  expect(screen.getByText('알림을 보내고 있어요')).toBeInTheDocument()
})

test('쓰는 도중에 로그인이 풀리면 로그인 화면으로 돌아간다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)
  const stop = await screen.findByRole('button', { name: '모든 알림 멈추기' })

  server.expireToken()
  server.cookie = false
  await userEvent.click(stop)

  expect(await screen.findByLabelText('관리자 열쇠')).toBeInTheDocument()
  expect(server.stopped).toBe(false)
})

test('로그아웃하면 로그인 화면으로 돌아간다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)

  await userEvent.click(await screen.findByRole('button', { name: '로그아웃' }))

  expect(await screen.findByLabelText('관리자 열쇠')).toBeInTheDocument()
  expect(server.cookie).toBe(false)
})

test('로그아웃하는 사이에 출입증을 새로 받았어도 로그인 화면으로 돌아간다', async () => {
  const server = startAdminServer({ cookie: true })
  renderPage(<AdminPage />)
  const logout = await screen.findByRole('button', { name: '로그아웃' })
  const arrive = makeGate()
  const answer = makeGate()
  server.lateArrivals['DELETE /session'] = arrive.opened
  server.lateAnswers['POST /session/refresh'] = answer.opened
  await userEvent.click(logout)
  const before = countRequests(server, 'POST /session/refresh')
  // 1초마다 받는 요청이 새 출입증을 찾는다.
  await waitFor(() => expect(countRequests(server, 'POST /session/refresh')).toBeGreaterThan(before), { timeout: 3000 })

  arrive.open()
  await waitFor(() => expect(server.cookie).toBe(false))
  answer.open()
  expect(await screen.findByLabelText('관리자 열쇠')).toBeInTheDocument()
})

test('문의에 답변하면 기다리는 수가 줄고 알림을 보냈다고 알려준다', async () => {
  const server = startAdminServer({ cookie: true })
  server.inquiries = [
    {
      id: 7,
      kind: 'NO_ALERT',
      content: '알림이 안 왔어요. 철학 001분반이에요.',
      hasPhoto: false,
      createdAt: '2026-12-30T01:00:00Z',
      answer: null,
      answeredAt: null,
      browser: '시험 브라우저',
      alertsOn: true,
      grade: 3,
      favorites: 4,
    },
  ]
  renderPage(<AdminPage />)

  expect(await screen.findByText('답변 기다림 1')).toBeInTheDocument()
  expect(screen.getByText(/알림 켜짐, 3학년, 찜 4개/)).toBeInTheDocument()

  await userEvent.type(screen.getByLabelText('답변'), '확인했어요')
  await userEvent.click(screen.getByRole('button', { name: '답변 보내기' }))

  expect(await screen.findByText('답변했고 알림도 보냈어요.')).toBeInTheDocument()
  expect(screen.queryByText(/답변 기다림/)).not.toBeInTheDocument()
  expect(server.inquiries[0].answer).toBe('확인했어요')
})

test('쓰는 도중에 로그인이 풀려도, 다시 로그인하면 쓰던 답변이 남아 있다', async () => {
  const server = startAdminServer({ cookie: true })
  server.inquiries = [
    {
      id: 7,
      kind: 'OTHER',
      content: '질문',
      hasPhoto: false,
      createdAt: '2026-12-30T01:00:00Z',
      answer: null,
      answeredAt: null,
      browser: null,
      alertsOn: false,
      grade: null,
      favorites: 0,
    },
  ]
  renderPage(<AdminPage />)
  await userEvent.type(await screen.findByLabelText('답변'), '길게 쓰던 답변')

  server.expireToken()
  server.cookie = false
  await userEvent.click(screen.getByRole('button', { name: '모든 알림 멈추기' }))
  await userEvent.type(await screen.findByLabelText('관리자 열쇠'), KEY)
  const answer = makeGate()
  server.lateAnswers['GET /alerts'] = answer.opened
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
  await waitFor(() => expect(server.requests.at(-1)).toMatch(/^GET/))
  answer.open()

  await waitFor(() => expect(screen.queryByLabelText('관리자 열쇠')).not.toBeInTheDocument())
  expect(screen.getByLabelText('답변')).toHaveValue('길게 쓰던 답변')
  expect(screen.getByLabelText('답변')).toBeVisible()
})
