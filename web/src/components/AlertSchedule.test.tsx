import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Period } from '../api/alertSchedule'
import { renderPage, startFakeServer } from '../test/fakeServer'
import { AlertSchedule } from './AlertSchedule'

const third: Period = {
  name: '3차',
  startsAt: '2026-09-01T08:00:00',
  endsAt: '2026-09-07T17:00:00',
  open: false,
  alerts: true,
  note: null,
}
const fourth: Period = {
  name: '4차',
  startsAt: '2026-09-08T10:00:00',
  endsAt: '2026-09-08T17:00:00',
  open: false,
  alerts: false,
  note: null,
}

const conditional: Period = {
  name: '2차',
  startsAt: '2026-08-18T09:00:00',
  endsAt: '2026-08-18T17:00:00',
  open: false,
  alerts: true,
  note: '폐강, 탈락, 미신청에 해당하는 사람만 신청할 수 있어요',
}

// 오지 않을 알림을 기다리게 하면 안 된다.
test.each([
  ['알림을 보낼 기간이 남아 있으면 알려준다', [third, fourth], false, true],
  ['알림을 안 보내는 4차만 남았으면 말하지 않는다', [fourth], false, false],
  ['지금이 마지막으로 알림을 보내는 기간이면 말하지 않는다', [{ ...third, open: true }, fourth], false, false],
  ['알림을 멈춘 동안에는 말하지 않는다', [third, fourth], true, false],
])('신청 전에 난 자리를 나중에 알려준다는 안내: %s', async (_name, periods, stopped, expected) => {
  startFakeServer({ courses: [], schedule: { grade: 1, stopped, periods } })
  renderPage(<AlertSchedule />)

  expect(await screen.findByText(/^4차/)).toBeInTheDocument()
  expect(screen.queryAllByText(/내 신청이 시작될 때까지 남아 있으면 그때 알려드려요/)).toHaveLength(expected ? 1 : 0)
})

test.each([
  ['조건이 있는 날 뒤에 누구나 신청하는 날이 있으면 알려준다', [conditional, third, fourth], false, true],
  ['조건이 있는 날이 지금이어도 알려준다', [{ ...conditional, open: true }, third, fourth], false, true],
  ['조건이 있는 날이 지났으면 말하지 않는다', [third, fourth], false, false],
  ['조건이 있는 날 뒤에 알림을 보내는 날이 없으면 말하지 않는다', [third, conditional, fourth], false, false],
  [
    '조건이 있는 기간에 알림을 안 보내면 말하지 않는다',
    [{ ...fourth, name: '1차', note: '선착순이 아니에요' }, { ...conditional, note: null }, third, fourth],
    false,
    false,
  ],
  ['알림을 멈춘 동안에는 말하지 않는다', [conditional, third, fourth], true, false],
])('한 번 더 알려준다는 안내: %s', async (_name, periods, stopped, expected) => {
  startFakeServer({ courses: [], schedule: { grade: 3, stopped, periods } })
  renderPage(<AlertSchedule />)

  expect(await screen.findByText(/^4차/)).toBeInTheDocument()
  expect(screen.queryAllByText(/남아 있으면 한 번 더 알려드려요/)).toHaveLength(expected ? 1 : 0)
})
