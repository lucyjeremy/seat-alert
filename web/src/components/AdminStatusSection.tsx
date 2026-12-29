import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { type AdminDay, type AdminStatus, fetchAdminStatus } from '../api/admin'
import { ADMIN_QUERY } from '../lib/adminQuery'
import { describeHealth } from '../lib/describeHealth'
import { formatCheckedAt } from '../lib/formatCheckedAt'
import { RetryMessage } from './RetryMessage'

const DAY = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short' })
const PROBLEM = 'text-[#b64400]'

function Figure({ label, isProblem = false, children }: { label: string; isProblem?: boolean; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-[#6e6e73]">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold ${isProblem ? PROBLEM : ''}`}>{children}</dd>
    </div>
  )
}

function Summary({ status }: { status: AdminStatus }) {
  const health = describeHealth(status)
  const today = status.days[0]

  return (
    <section className="mt-6 rounded-2xl bg-white p-6">
      <h2 className={`text-xl font-semibold ${health.ok ? '' : PROBLEM}`}>{health.title}</h2>
      <p className="mt-1 text-sm text-[#6e6e73]">{health.description}</p>
      <dl className="mt-6 grid grid-cols-[1.5fr_1fr_1fr] gap-3">
        <Figure label="마지막 확인">{status.lastCheckedAt ? formatCheckedAt(status.lastCheckedAt) : '없음'}</Figure>
        <Figure label="오늘 실패" isProblem={today.failedChecks > 0}>
          {today.failedChecks.toLocaleString()}번
        </Figure>
        <Figure label="오늘 알림">{today.alertsSent.toLocaleString()}개</Figure>
      </dl>
    </section>
  )
}

function DayTable({ days }: { days: AdminDay[] }) {
  return (
    <section className="mt-4 rounded-2xl bg-white p-6">
      <h2 className="text-lg font-semibold">최근 7일</h2>
      <table className="mt-3 w-full text-right text-sm tabular-nums">
        <thead className="text-[#6e6e73]">
          <tr>
            <th scope="col" className="py-2 text-left font-normal">
              날짜
            </th>
            <th scope="col" className="w-1/5 py-2 font-normal">
              확인
            </th>
            <th scope="col" className="w-1/5 py-2 font-normal">
              실패
            </th>
            <th scope="col" className="w-1/5 py-2 font-normal">
              알림
            </th>
            <th scope="col" className="w-1/5 py-2 font-normal">
              못 보냄
            </th>
          </tr>
        </thead>
        <tbody>
          {days.map((day, index) => (
            <tr key={day.date} className="border-t border-[#e8e8ed]">
              <th scope="row" className="py-2.5 text-left font-normal whitespace-nowrap">
                {index === 0 ? '오늘' : DAY.format(new Date(`${day.date}T00:00:00`))}
              </th>
              <td>{day.checks.toLocaleString()}</td>
              <td className={day.failedChecks > 0 ? PROBLEM : ''}>{day.failedChecks.toLocaleString()}</td>
              <td>{day.alertsSent.toLocaleString()}</td>
              <td className={day.alertsFailed > 0 ? PROBLEM : ''}>{day.alertsFailed.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-[#6e6e73]">
        실패는 찜한 과목 중 하나라도 못 읽은 횟수예요. 찜한 과목이 없으면 확인을 쉬고, 시험 알림은 세지 않아요.
      </p>
    </section>
  )
}

type AdminStatusSectionProps = {
  children: ReactNode // 요약과 7일 표 사이에 들어갈 것
}

// 서버가 여석을 잘 확인하고 있는지 보여준다. 이걸 못 불러와도 children(멈춤 스위치)은 쓸 수 있다.
export function AdminStatusSection({ children }: AdminStatusSectionProps) {
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'status'],
    queryFn: fetchAdminStatus,
    ...ADMIN_QUERY,
  })

  return (
    <>
      {isError && (
        <RetryMessage
          message={data ? '새 숫자를 불러오지 못해서 전 숫자를 보여주고 있어요.' : '확인 기록을 불러오지 못했어요.'}
          isFetching={isFetching}
          onRetry={() => refetch()}
        />
      )}
      {isPending && <div role="status" aria-label="확인 기록을 불러오는 중이에요" className="mt-6 h-48 rounded-2xl bg-white" />}
      {data && <Summary status={data} />}
      {children}
      {data && <DayTable days={data.days} />}
    </>
  )
}
