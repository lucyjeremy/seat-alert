import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { renderPage, startFakeServer } from '../test/fakeServer'
import { setScreenWidth } from '../test/screen'
import { CourseList } from './CourseList'

const courses = [
  makeCourse({ id: 1, code: 'A', section: '001', name: '달빛 글쓰기' }),
  makeCourse({ id: 2, code: 'A', section: '002', name: '달빛 글쓰기' }),
  makeCourse({ id: 3, code: 'B', section: '001', name: '바닷가 철학', category: '전공선택', details: { language: '영어', remarks: '첫 시간에 조를 나눠요' } }),
]

function heart(name: string) {
  return screen.findByRole('button', { name })
}

test('하트를 누르면 찜이 저장되고, 다른 분반도 한꺼번에 찜한다', async () => {
  const server = startFakeServer({ courses })
  renderPage(<CourseList />)

  await userEvent.click(await heart('달빛 글쓰기 001분반 찜'))
  expect(await heart('달빛 글쓰기 001분반 찜')).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(server.favorites).toEqual([1]))

  await userEvent.click(screen.getByRole('button', { name: '다른 분반 1개도 찜하기' }))
  await waitFor(() => expect(server.favorites).toEqual([1, 2]))
  expect(await heart('바닷가 철학 001분반 찜')).toHaveAttribute('aria-pressed', 'false')
})

test('서버가 꺼져 있을 때 열었어도, 돌아오면 과목과 찜이 스스로 나온다', async () => {
  const server = startFakeServer({ courses, favorites: [1], failing: ['GET /api/courses', 'GET /api/favorites'] })
  renderPage(<CourseList />)
  expect(await screen.findByText('과목을 불러오지 못했어요')).toBeInTheDocument()

  server.failing.delete('GET /api/courses')
  expect(await screen.findByText(/찜한 과목을 확인하지 못했어요/, undefined, { timeout: 3000 })).toBeInTheDocument()
  server.failing.delete('GET /api/favorites')
  await waitFor(async () => expect(await heart('달빛 글쓰기 001분반 찜')).toHaveAttribute('aria-pressed', 'true'), {
    timeout: 3000,
  })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  const before = server.requests.length
  await new Promise((resolve) => setTimeout(resolve, 1500))
  expect(server.requests.slice(before)).not.toContain('GET /api/courses') // 받은 다음에는 자주 묻지 않는다
  expect(server.requests.slice(before)).not.toContain('GET /api/favorites')
})

test('빠르게 눌렀다 풀면 누른 순서대로 보내고, 다른 과목은 기다리지 않는다', async () => {
  const server = startFakeServer({ courses })
  renderPage(<CourseList />)
  const first = await heart('달빛 글쓰기 001분반 찜')

  // 답을 기다리지 않고 연달아 누른다.
  fireEvent.click(first)
  fireEvent.click(await heart('바닷가 철학 001분반 찜'))
  fireEvent.click(first)

  await waitFor(() => expect(server.requests.filter((request) => !request.startsWith('GET'))).toHaveLength(3))
  expect(server.requests.filter((request) => request.endsWith('/1'))).toEqual([
    'PUT /api/favorites/1',
    'DELETE /api/favorites/1',
  ])
  await waitFor(() => expect(server.favorites).toEqual([3]))
  expect(first).toHaveAttribute('aria-pressed', 'false')
})

test('찜을 저장하지 못하면 하트를 되돌리고 알려준다', async () => {
  startFakeServer({ courses, failing: ['PUT /api/favorites/3'] })
  renderPage(<CourseList />)

  await userEvent.click(await heart('바닷가 철학 001분반 찜'))

  expect(await screen.findByText('찜을 바꾸지 못했어요. 다시 눌러주세요.')).toBeInTheDocument()
  expect(await heart('바닷가 철학 001분반 찜')).toHaveAttribute('aria-pressed', 'false')
})

test('찜한 과목만 보고, 고른 조건은 주소에 남는다', async () => {
  startFakeServer({ courses, favorites: [3] })
  renderPage(<CourseList />)

  await userEvent.click(await screen.findByRole('button', { name: '찜한 과목만 1' }))

  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(within(screen.getByRole('article')).getByRole('link', { name: '바닷가 철학' })).toHaveAttribute('href', '/courses/3')
  await waitFor(() => expect(window.location.search).toBe('?favorite=1'))
})

test('맞는 과목이 없으면 전체로 돌아갈 수 있다', async () => {
  startFakeServer({ courses })
  renderPage(<CourseList />)

  await userEvent.type(await screen.findByRole('searchbox'), '없는과목')
  expect(screen.getByText('맞는 과목이 없어요')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: '전체 과목 보기' }))
  expect(screen.getAllByRole('article')).toHaveLength(3)
})

test('과목을 못 받으면 알려주고, 다시 누르면 불러온다', async () => {
  const server = startFakeServer({ courses, failing: ['GET /api/courses'] })
  renderPage(<CourseList />)
  expect(await screen.findByText('과목을 불러오지 못했어요')).toBeInTheDocument()

  server.failing.clear()
  await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
  expect(await screen.findAllByRole('article')).toHaveLength(3)
})

test('과목이 많으면 60개씩 보여준다', async () => {
  const many = Array.from({ length: 130 }, (_, index) => makeCourse({ id: index + 1, code: `C${index}`, name: `과목 ${index}` }))
  startFakeServer({ courses: many })
  renderPage(<CourseList />)

  expect(await screen.findAllByRole('article')).toHaveLength(60)
  expect(screen.getByText('예시 과목 130개')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: '더 보기 남은 70개' }))
  await userEvent.click(screen.getByRole('button', { name: '더 보기 남은 10개' }))
  expect(screen.getAllByRole('article')).toHaveLength(130)
  expect(screen.queryByRole('button', { name: /더 보기/ })).not.toBeInTheDocument()
})

test('아무도 찜하지 않은 과목은 숫자 대신 확인 전이라고 하고, 찜하면 곧 확인한다고 한다', async () => {
  startFakeServer({ courses: [makeCourse({ id: 1, seatsLeft: 7, seatsCheckedAt: null })] })
  renderPage(<CourseList />)

  expect(await screen.findByText('찜하면 여석을 확인해요')).toBeInTheDocument()
  expect(screen.queryByText('7')).not.toBeInTheDocument()

  await userEvent.click(await heart('달빛 글쓰기 001분반 찜'))
  expect(await screen.findByText('곧 확인해요')).toBeInTheDocument()
})

test('여석만 못 받으면 과목은 보여주고 알려준다', async () => {
  const server = startFakeServer({ courses, failing: ['GET /api/seats'] })
  renderPage(<CourseList />)

  expect(await screen.findAllByRole('article')).toHaveLength(3)
  expect(screen.getByText(/지금 여석을 확인하지 못했어요/)).toBeInTheDocument()

  server.failing.clear()
  await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
  expect(await screen.findAllByText('얼마 안 남음')).toHaveLength(3)
})

test('교과구분과 상세 조건으로 거르고, 한 번에 지운다', async () => {
  startFakeServer({ courses })
  renderPage(<CourseList />)

  await userEvent.click(await screen.findByRole('button', { name: '전공' }))
  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByLabelText('학과/전공')).toHaveValue('')

  await userEvent.click(screen.getByRole('button', { name: '조건 지우기' }))
  expect(screen.getAllByRole('article')).toHaveLength(3)
  expect(screen.queryByRole('button', { name: '조건 지우기' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: '상세 조건 펼치기' }))
  await userEvent.selectOptions(screen.getByLabelText('강의언어'), '영어')
  expect(screen.getByRole('button', { name: '상세 조건 1 접기' })).toBeInTheDocument()
  expect(screen.getAllByRole('article')).toHaveLength(1)
  await waitFor(() => expect(decodeURIComponent(window.location.search)).toBe('?language=영어'))
})

test('표로 바꾸면 학교 화면의 칸이 모두 나오고, 표에서도 찜할 수 있고, 고른 것을 기억한다', async () => {
  const server = startFakeServer({ courses })
  const { unmount } = renderPage(<CourseList />)
  await userEvent.click(await screen.findByRole('button', { name: '표' }))

  const headers = screen.getAllByRole('columnheader').map((header) => header.textContent)
  expect(headers).toHaveLength(24)
  expect(headers).toEqual(expect.arrayContaining(['과목명', '여석', '강의형태', '이수단계', '수강유의사항', '특성화영역3']))

  const row = screen.getByRole('row', { name: /바닷가 철학/ })
  expect(within(row).getByText('3/3.0/0.0')).toBeInTheDocument()
  expect(within(row).getByText('첫 시간에 조를 나눠요')).toBeInTheDocument()
  expect(within(row).getByText('28')).toBeInTheDocument() // 신청 = 정원 30 - 여석 2

  await userEvent.click(within(row).getByRole('button', { name: '바닷가 철학 001분반 찜' }))
  await waitFor(() => expect(server.favorites).toEqual([3]))

  unmount()
  renderPage(<CourseList />)
  expect(await screen.findByRole('table')).toBeInTheDocument()
})

test('넓은 화면에서는 처음부터 표로 보여준다', async () => {
  setScreenWidth(1440)
  startFakeServer({ courses })
  renderPage(<CourseList />)

  expect(await screen.findByRole('table')).toBeInTheDocument()
  expect(screen.queryByRole('article')).not.toBeInTheDocument()
})
