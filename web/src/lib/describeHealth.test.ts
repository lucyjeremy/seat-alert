import { expect, test } from 'vitest'
import type { AdminStatus } from '../api/admin'
import { describeHealth } from './describeHealth'

const FINE: AdminStatus = { lastCheckedAt: null, watchedCourses: 3, unknownCourses: 0, late: false, days: [] }

test('잘 돌고 있으면 보고 있는 과목 수를 알려준다', () => {
  expect(describeHealth(FINE)).toMatchObject({ ok: true, description: '누가 찜한 과목 3개를 보고 있어요.' })
})

test('찜한 과목이 없어서 쉬는 것은 문제가 아니다', () => {
  expect(describeHealth({ ...FINE, watchedCourses: 0 })).toMatchObject({
    ok: true,
    title: '지금은 확인할 과목이 없어요',
  })
})

test('못 읽는 과목이 있으면 몇 개인지 알려준다', () => {
  expect(describeHealth({ ...FINE, unknownCourses: 2 })).toMatchObject({ ok: false, title: '과목 2개를 못 읽고 있어요' })
})

test('확인이 멈춘 것이 가장 급하다', () => {
  expect(describeHealth({ ...FINE, late: true, unknownCourses: 2, watchedCourses: 0 })).toMatchObject({
    ok: false,
    title: '여석 확인이 멈춘 것 같아요',
  })
})
