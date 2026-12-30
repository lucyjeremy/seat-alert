import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { renderPage, startFakeServer } from '../test/fakeServer'
import { SeatHistory } from './SeatHistory'

const MINUTE = 60_000
const now = Date.now()
const course = makeCourse({ seatsLeft: 0, seatsCheckedAt: new Date(now).toISOString() })

function ago(minutes: number, before: number, after: number) {
  return { changedAt: new Date(now - minutes * MINUTE).toISOString(), before, after }
}

const history = [ago(3 * 24 * 60, 0, 5), ago(3 * 24 * 60 - 10, 5, 0), ago(120, 0, 2), ago(90, 2, 0)]

test('고른 기간에 자리가 몇 번 났고 몇 분 만에 찼는지 보여준다', async () => {
  startFakeServer({ courses: [course], history })
  renderPage(<SeatHistory course={course} />)

  expect(await screen.findByText('하루 동안 자리가 1번 났어요.')).toBeInTheDocument()
  expect(screen.getByText('2자리 · 30분 만에 참')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: '일주일' }))
  expect(screen.getByText('일주일 동안 자리가 2번 났어요.')).toBeInTheDocument()
  expect(screen.getByText('5자리 · 10분 만에 참')).toBeInTheDocument()
})

test('방금 찬 자리는 기록이 오기 전에도 찼다고 하고, 다시 확인할 때마다 걸린 시간이 늘지 않는다', async () => {
  startFakeServer({ courses: [course], history: [ago(12, 0, 2)] })
  const { rerender } = renderPage(<SeatHistory course={{ ...course, seatsLeft: 2 }} />)
  expect(await screen.findByText('2자리 · 아직 있어요')).toBeInTheDocument()

  rerender(<SeatHistory course={course} />)
  expect(screen.getByText('2자리 · 12분 만에 참')).toBeInTheDocument()

  rerender(<SeatHistory course={{ ...course, seatsCheckedAt: new Date(now + 10 * MINUTE).toISOString() }} />)
  expect(screen.getByText('2자리 · 12분 만에 참')).toBeInTheDocument()
})

test('확인을 쉬어서 모르는 것은 모른다고 한다', async () => {
  startFakeServer({ courses: [course], history: [ago(120, 0, 2), ago(60, 0, 0)] })
  const { unmount } = renderPage(<SeatHistory course={course} />)
  expect(await screen.findByText('2자리 · 언제까지 있었는지 몰라요')).toBeInTheDocument()
  unmount()

  startFakeServer({ courses: [course], history: [ago(120, 1, 0), ago(60, 5, 5)] })
  const second = renderPage(<SeatHistory course={{ ...course, seatsLeft: 5 }} />)
  expect(await screen.findByText('확인을 쉬는 동안 자리가 났어요. 언제 났는지는 몰라요.')).toBeInTheDocument()
  second.unmount()

  startFakeServer({ courses: [course], history: [ago(120, 0, 2), ago(90, 2, 0), ago(60, 5, 5)] })
  const third = renderPage(<SeatHistory course={{ ...course, seatsLeft: 5 }} />)
  expect(
    await screen.findByText('하루 동안 자리가 1번 났어요. 확인을 쉬는 동안에도 자리가 났어요.'),
  ).toBeInTheDocument()
  third.unmount()

  // 아무도 찜하지 않아서 지금 확인을 쉬는 과목
  const seatsCheckedAt = new Date(now - 60 * MINUTE).toISOString()
  startFakeServer({ courses: [course], history: [ago(120, 0, 2)] })
  const fourth = renderPage(<SeatHistory course={{ ...course, seatsLeft: 2, seatsCheckedAt }} />)
  expect(await screen.findByText('2자리 · 언제까지 있었는지 몰라요')).toBeInTheDocument()
  fourth.unmount()

  // 쉬기 전에 이미 찬 것은 안다.
  startFakeServer({ courses: [course], history: [ago(120, 0, 2), ago(90, 2, 0)] })
  renderPage(<SeatHistory course={{ ...course, seatsCheckedAt }} />)
  expect(await screen.findByText('2자리 · 30분 만에 참')).toBeInTheDocument()
})

test('방금 난 자리는 기록이 오기 전에도 그래프에 보이고, 언제 났는지 지어내지 않는다', async () => {
  startFakeServer({ courses: [course], history: [ago(120, 1, 0)] })
  renderPage(<SeatHistory course={{ ...course, seatsLeft: 5 }} />)

  expect(await screen.findByText('하루 동안 새로 난 자리를 못 봤어요.')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: /여석 변화 그래프/ }).previousElementSibling).toHaveTextContent('여석 5')
})

test('화살표로 여석이 바뀐 때를 하나씩 짚는다', async () => {
  startFakeServer({ courses: [course], history })
  renderPage(<SeatHistory course={course} />)
  const chart = await screen.findByRole('img', { name: /여석 변화 그래프/ })
  const readout = chart.previousElementSibling

  expect(readout).toHaveTextContent('마지막 확인여석 0')
  fireEvent.keyDown(chart, { key: 'ArrowLeft' }) // 90분 전, 0이 된 때
  fireEvent.keyDown(chart, { key: 'ArrowLeft' }) // 120분 전, 자리가 난 때
  expect(readout).toHaveTextContent('여석 2')
  fireEvent.keyDown(chart, { key: 'ArrowRight' })
  expect(readout).toHaveTextContent('여석 0')
})

test('기록이 없으면 없다고 말하고 그래프를 그리지 않는다', async () => {
  startFakeServer({ courses: [course] })
  renderPage(<SeatHistory course={course} />)

  expect(await screen.findByText(/아직 여석이 바뀐 기록이 없어요/)).toBeInTheDocument()
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
