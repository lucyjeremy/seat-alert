import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { MyInquiry } from '../api/inquiries'
import { renderPage } from '../test/fakeServer'
import { InquiryPage } from './InquiryPage'
import { PrivacyPage } from './PrivacyPage'

function startInquiryServer({ inquiries = [] as MyInquiry[], sendStatus = 201 } = {}) {
  const server = { inquiries, requests: [] as string[] }
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const request = `${init?.method ?? 'GET'} ${path}`
    server.requests.push(request)
    if (request === 'GET /api/inquiries') return Response.json(server.inquiries)
    if (request === 'POST /api/inquiries') {
      if (sendStatus !== 201) return new Response(null, { status: sendStatus })
      const body = init?.body as FormData
      server.inquiries = [
        {
          id: 1,
          kind: body.get('kind') as MyInquiry['kind'],
          content: String(body.get('content')),
          hasPhoto: body.has('photo'),
          createdAt: '2026-12-30T01:00:00Z',
          answer: null,
          answeredAt: null,
        },
        ...server.inquiries,
      ]
      return new Response(null, { status: 201 })
    }
    return new Response(null, { status: 204 })
  })
  return server
}

test('문의를 보내면 목록에 나오고 답변을 기다린다고 알려준다', async () => {
  const server = startInquiryServer()
  renderPage(<InquiryPage />)
  expect(screen.getByRole('button', { name: '보내기' })).toBeDisabled()

  await userEvent.click(screen.getByRole('radio', { name: '알림이 잘못 왔어요' }))
  await userEvent.type(screen.getByLabelText('내용'), '  자리가 없었어요  ')
  await userEvent.click(screen.getByRole('button', { name: '보내기' }))

  expect(await screen.findByText(/^보냈어요/)).toBeInTheDocument()
  expect(await screen.findByText('답변을 기다리고 있어요')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '알림이 잘못 왔어요' })).toBeInTheDocument()
  expect(server.inquiries[0]).toMatchObject({ kind: 'WRONG_ALERT', content: '자리가 없었어요', hasPhoto: false })
  expect(screen.getByLabelText('내용')).toHaveValue('')
})

test('답변이 온 문의는 답변을 보여준다', async () => {
  startInquiryServer({
    inquiries: [
      {
        id: 3,
        kind: 'NO_ALERT',
        content: '알림이 안 왔어요',
        hasPhoto: false,
        createdAt: '2026-12-30T01:00:00Z',
        answer: '고쳤어요',
        answeredAt: '2026-12-30T02:00:00Z',
      },
    ],
  })
  renderPage(<InquiryPage />)

  expect(await screen.findByText('고쳤어요')).toBeInTheDocument()
  expect(screen.queryByText('답변을 기다리고 있어요')).not.toBeInTheDocument()
})

test.each([
  [429, '오늘은 더 보낼 수 없어요. 내일 다시 보내주세요.'],
  [500, '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.'],
])('서버가 %i로 답하면 알려주고 쓴 글을 지우지 않는다', async (sendStatus, message) => {
  startInquiryServer({ sendStatus })
  renderPage(<InquiryPage />)

  await userEvent.type(screen.getByLabelText('내용'), '긴 글')
  await userEvent.click(screen.getByRole('button', { name: '보내기' }))

  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(screen.getByLabelText('내용')).toHaveValue('긴 글')
})

test('내 정보는 한 번 더 물어보고 지운다', async () => {
  const server = startInquiryServer()
  localStorage.setItem('timetable', '[]')
  renderPage(<PrivacyPage />)

  await userEvent.click(screen.getByRole('button', { name: '내 정보 모두 지우기' }))
  await userEvent.click(screen.getByRole('button', { name: '그만두기' }))
  expect(server.requests).toEqual([])

  await userEvent.click(screen.getByRole('button', { name: '내 정보 모두 지우기' }))
  await userEvent.click(screen.getByRole('button', { name: '지우기' }))
  expect(await screen.findByText('모두 지웠어요.')).toBeInTheDocument()
  expect(server.requests).toContain('DELETE /api/device')
  expect(localStorage.getItem('timetable')).toBeNull()
})
