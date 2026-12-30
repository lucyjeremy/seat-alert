import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { renderPage, startFakeServer } from '../test/fakeServer'
import { CoursePage } from './CoursePage'

const courses = [
  makeCourse({ id: 1, code: 'DEMO101', section: '001', name: '달빛 글쓰기', seatsLeft: 2 }),
  makeCourse({ id: 2, code: 'DEMO101', section: '002', name: '달빛 글쓰기', seatsLeft: 4 }),
  makeCourse({ id: 3, code: 'DEMO102', name: '바닷가 철학', seatsLeft: 0 }),
]

test('여석, 찜한 사람 수, 자리 있는 다른 과목을 보여준다', async () => {
  startFakeServer({ courses, favorites: [1] })
  renderPage(<CoursePage courseId={1} />)

  expect(await screen.findByRole('heading', { level: 1, name: '달빛 글쓰기' })).toBeInTheDocument()
  expect(await screen.findByText('1명')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /002분반/ })).toHaveAttribute('href', '/courses/2')
  expect(screen.queryByText('바닷가 철학')).not.toBeInTheDocument()
})

test('과목 화면에서 바로 찜하고 풀 수 있다', async () => {
  const server = startFakeServer({ courses })
  renderPage(<CoursePage courseId={3} />)
  const heart = await screen.findByRole('button', { name: '바닷가 철학 001분반 찜' })
  await waitFor(() => expect(heart).toBeEnabled())
  expect(heart).toHaveAttribute('aria-pressed', 'false')

  await userEvent.click(heart)
  expect(heart).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(server.favorites).toEqual([3]))

  await userEvent.click(heart)
  await waitFor(() => expect(server.favorites).toEqual([]))
  expect(heart).toHaveAttribute('aria-pressed', 'false')
})

test('확인한 적 없는 과목을 찜하면 바로 곧 확인한다고 나온다', async () => {
  startFakeServer({ courses: [makeCourse({ id: 4, name: '모르는 과목', seatsCheckedAt: null })] })
  renderPage(<CoursePage courseId={4} />)
  const heart = await screen.findByRole('button', { name: '모르는 과목 001분반 찜' })
  await waitFor(() => expect(heart).toBeEnabled())
  expect(screen.getByText('찜하면 여석을 확인해요')).toBeInTheDocument()

  await userEvent.click(heart)
  expect(screen.queryByText('찜하면 여석을 확인해요')).not.toBeInTheDocument()
})

test('찜 목록을 못 받으면 하트를 누를 수 없는 까닭을 알려주고, 다시 받으면 누를 수 있다', async () => {
  const server = startFakeServer({ courses, favorites: [3], failing: ['GET /api/favorites'] })
  renderPage(<CoursePage courseId={3} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('이 과목을 찜했는지 확인하지 못했어요.')
  const heart = screen.getByRole('button', { name: '바닷가 철학 001분반 찜' })
  expect(heart).toBeDisabled()

  server.failing.clear()
  await waitFor(() => expect(heart).toBeEnabled(), { timeout: 4000 })
  expect(heart).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('과목 화면에서 찜을 저장하지 못하면 하트를 되돌리고 알려준다', async () => {
  startFakeServer({ courses, failing: ['PUT /api/favorites/3'] })
  renderPage(<CoursePage courseId={3} />)
  const heart = await screen.findByRole('button', { name: '바닷가 철학 001분반 찜' })
  await waitFor(() => expect(heart).toBeEnabled())

  await userEvent.click(heart)
  expect(await screen.findByRole('alert')).toHaveTextContent('찜을 바꾸지 못했어요.')
  expect(heart).toHaveAttribute('aria-pressed', 'false')
})

test('과목번호를 복사한다', async () => {
  const user = userEvent.setup() // 가짜 클립보드도 같이 만들어 준다
  startFakeServer({ courses })
  renderPage(<CoursePage courseId={1} />)

  await user.click(await screen.findByRole('button', { name: '복사하기' }))

  expect(await screen.findByRole('button', { name: '복사했어요' })).toBeInTheDocument()
  expect(await navigator.clipboard.readText()).toBe('DEMO101')
})

test('없는 과목이면 없다고 알려준다', async () => {
  startFakeServer({ courses })
  renderPage(<CoursePage courseId={99} />)

  expect(await screen.findByText('없는 과목이에요')).toBeInTheDocument()
})
