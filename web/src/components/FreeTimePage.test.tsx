import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { renderPage, startFakeServer } from '../test/fakeServer'
import { FreeTimePage } from './FreeTimePage'

const courses = [
  makeCourse({ id: 1, name: '겹치는 과목', schedule: '월수10:30-11:45(가상관1)' }),
  makeCourse({ id: 2, name: '맞는 과목', schedule: '화목10:30-11:45(가상관1)' }),
  makeCourse({ id: 3, name: '꽉 찬 과목', schedule: '화목13:30-14:45(가상관1)', seatsLeft: 0 }),
  makeCourse({ id: 4, name: '모르는 과목', schedule: '금09:00-10:15(가상관1)', seatsCheckedAt: null }),
]

async function addClass(days: string[], start: string, end: string) {
  for (const day of days) await userEvent.click(screen.getByRole('button', { name: day }))
  fireEvent.change(screen.getByLabelText('시작'), { target: { value: start } })
  fireEvent.change(screen.getByLabelText('끝'), { target: { value: end } })
  await userEvent.click(screen.getByRole('button', { name: '수업 넣기' }))
}

function shownCourses() {
  return screen.queryAllByRole('article').map((card) => card.querySelector('h2 a')?.firstChild?.textContent)
}

test('수업을 넣으면 안 겹치고 지금 자리 있는 과목만 보여준다', async () => {
  startFakeServer({ courses })
  renderPage(<FreeTimePage />)
  expect(screen.getByText('듣는 수업을 하나 넣어보세요.')).toBeInTheDocument()

  await addClass(['월', '수'], '11:00', '12:15')

  expect(await screen.findByText('빈 시간에 지금 자리 있는 과목 1개')).toBeInTheDocument()
  expect(shownCourses()).toEqual(['맞는 과목'])

  await userEvent.click(screen.getByRole('button', { name: '월수 11:00~12:15 빼기' }))
  expect(shownCourses()).toEqual([])
})

test('여석을 모르는 과목은 따로 보여주고, 거기서 바로 찜할 수 있다', async () => {
  const server = startFakeServer({ courses })
  renderPage(<FreeTimePage />)
  await addClass(['월'], '09:00', '10:15')

  await userEvent.click(await screen.findByRole('button', { name: '여석 모르는 과목도 보기' }))
  await userEvent.click(screen.getByRole('button', { name: '모르는 과목 001분반 찜' }))

  await waitFor(() => expect(server.favorites).toEqual([4]))
})

test('시간표는 기기에 남고 서버로는 보내지 않는다', async () => {
  const server = startFakeServer({ courses })
  const { unmount } = renderPage(<FreeTimePage />)
  await addClass(['화', '목'], '10:30', '11:45')
  unmount()

  renderPage(<FreeTimePage />)
  expect(screen.getByText('화목 10:30~11:45')).toBeInTheDocument()
  expect(server.requests.every((request) => request.startsWith('GET '))).toBe(true)
})

test('잘못 넣으면 이유를 알려준다', async () => {
  startFakeServer({ courses })
  renderPage(<FreeTimePage />)

  await userEvent.click(screen.getByRole('button', { name: '수업 넣기' }))
  expect(screen.getByRole('alert')).toHaveTextContent('요일을 골라주세요.')

  await addClass(['월'], '10:30', '10:00')
  expect(screen.getByRole('alert')).toHaveTextContent('끝나는 시간이 시작하는 시간보다 늦어야 해요.')

  fireEvent.change(screen.getByLabelText('끝'), { target: { value: '11:45' } })
  await userEvent.click(screen.getByRole('button', { name: '수업 넣기' }))
  await addClass(['월'], '11:00', '12:00')
  expect(screen.getByRole('alert')).toHaveTextContent('이미 넣은 수업과 시간이 겹쳐요.')
})
