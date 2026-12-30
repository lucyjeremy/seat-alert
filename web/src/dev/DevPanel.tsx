import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { SEATS_KEY } from '../lib/liveSeats'
import { useCourses } from '../lib/useCourses'
import { useFavorites } from '../lib/useFavorites'
import { changeDevClock, fetchDevClock } from './devClock'
import { changeDevSeats, checkDevSeats, fetchDevSeats, setDevFailing } from './devSeats'

const BUTTON =
  'h-11 cursor-pointer rounded-xl px-4 font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-default disabled:opacity-40'

// 가짜 여석을 바꿔 보는 개발용 도구. 배포한 화면에는 들어가지 않는다.
export function DevPanel() {
  const queryClient = useQueryClient()
  const { data: courses = [] } = useCourses()
  const { favoriteIds = [] } = useFavorites()
  const { data: dev } = useQuery({ queryKey: ['dev-seats'], queryFn: fetchDevSeats })
  const { data: clock } = useQuery({ queryKey: ['dev-clock'], queryFn: fetchDevClock })
  const [message, setMessage] = useState('')

  const favorites = courses.filter((course) => favoriteIds.includes(course.id))

  // 서버에 부탁하고, 끝나면 숫자를 다시 받아온다.
  async function run(action: () => Promise<string>) {
    try {
      setMessage(await action())
    } catch {
      setMessage('서버에 부탁하지 못했어요. 서버가 켜져 있는지 봐주세요.')
    }
    await queryClient.invalidateQueries({ queryKey: ['dev-seats'] })
    await queryClient.invalidateQueries({ queryKey: SEATS_KEY })
    await queryClient.invalidateQueries({ queryKey: ['dev-clock'] })
    await queryClient.invalidateQueries({ queryKey: ['alert-schedule'] })
  }

  const checkNow = () =>
    run(async () => {
      const { openings, sentAlerts } = await checkDevSeats()
      if (dev?.failing) return '읽기에 실패했어요. 1분 넘게 이어지면 확인 안 됨이 떠요.'
      if (openings.length === 0) return '새로 난 자리가 없어요. 서버가 1초마다 확인해서, 이미 찾아서 알렸을 수 있어요.'
      const names = openings.map((o) => `${o.courseName} ${o.section}분반`).join(', ')
      return `자리가 났어요: ${names}. 보낸 알림 ${sentAlerts}개`
    })

  return (
    <details className="mt-6 rounded-2xl border border-dashed border-faint px-5 text-sm">
      <summary className="cursor-pointer py-4 font-medium">개발용: 가짜 여석 바꾸기</summary>
      <div className="pb-5">
        <p className="text-sub">
          학교 쪽 여석이 바뀐 것처럼 흉내 내요. 서버는 1초 안에 알아채고, 찜한 과목은 화면의 숫자도 바로 바뀌어요.
        </p>

        {clock && (
          <label className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <span className="shrink-0 font-medium">지금이 언제인 척할까요?</span>
            <select
              value={clock.pretendNow ?? ''}
              onChange={(event) => {
                const now = event.target.value
                run(async () => {
                  await changeDevClock(now)
                  return now ? '서버 시계를 바꿨어요.' : '진짜 시각으로 돌렸어요.'
                })
              }}
              className="h-11 min-w-0 rounded-xl bg-white px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              <option value="">진짜 시각</option>
              {clock.choices.map((choice) => (
                <option key={choice.now} value={choice.now}>
                  {choice.name} · {choice.now.slice(5, 16).replace('T', ' ')} · {choice.minGrade}~{choice.maxGrade}학년
                </option>
              ))}
            </select>
          </label>
        )}

        {!dev && <p className="mt-4">서버에서 가짜 여석을 받지 못했어요.</p>}
        {dev && favorites.length === 0 && <p className="mt-4">먼저 과목을 찜해주세요. 찜한 과목만 확인해요.</p>}
        {dev && favorites.length > 0 && (
          <ul className="mt-3 divide-y divide-line">
            {favorites.map((course) => {
              const seats = dev.seats[course.id] ?? course.seatsLeft
              const change = (next: number) =>
                run(async () => {
                  await changeDevSeats(course.id, next)
                  return ''
                })
              return (
                <li key={course.id} className="flex items-center justify-between gap-3 py-1">
                  <span>
                    {course.name} {course.section}분반
                  </span>
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`${course.name} ${course.section}분반 가짜 여석 줄이기`}
                      disabled={seats <= 0}
                      onClick={() => change(seats - 1)}
                      className={BUTTON}
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-base font-semibold tabular-nums">{seats}</span>
                    <button
                      type="button"
                      aria-label={`${course.name} ${course.section}분반 가짜 여석 늘리기`}
                      disabled={seats >= course.capacity}
                      onClick={() => change(seats + 1)}
                      className={BUTTON}
                    >
                      +
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={checkNow} className={`${BUTTON} bg-ink text-white`}>
            지금 확인하기
          </button>
          <button
            type="button"
            disabled={!dev}
            onClick={() =>
              run(async () => {
                await setDevFailing(!dev?.failing)
                return dev?.failing ? '이제 다시 제대로 읽어요.' : '이제 읽을 때마다 실패해요.'
              })
            }
            className={`${BUTTON} bg-white`}
          >
            읽기 실패 흉내 {dev?.failing ? '끄기' : '켜기'}
          </button>
        </div>
        <p role="status" className="mt-3 min-h-5 font-medium">
          {message}
        </p>
      </div>
    </details>
  )
}
