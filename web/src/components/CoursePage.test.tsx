import { screen } from '@testing-library/react'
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
