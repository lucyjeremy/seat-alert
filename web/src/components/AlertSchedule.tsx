import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { changeGrade, fetchAlertSchedule } from '../api/alertSchedule'
import type { Grade, Period } from '../api/alertSchedule'
import { formatPeriod } from '../lib/formatPeriod'
import { RetryMessage } from './RetryMessage'

const KEY = ['alert-schedule']
const GRADES: Grade[] = [1, 2, 3, 4]

// 기간이 시작하고 끝나는 것이 화면에도 보이게 1분마다 다시 받아온다.
const REFRESH_MS = 60_000

// 내 학년을 고르고, 그 학년에게 알림이 오는 날을 보여준다.
export function AlertSchedule() {
  const queryClient = useQueryClient()
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: KEY,
    queryFn: fetchAlertSchedule,
    refetchInterval: REFRESH_MS,
  })
  const { mutate, isPending, isError: isSaveFailed } = useMutation({
    mutationFn: changeGrade,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })

  if (!data) {
    if (!isError) return <div aria-hidden="true" className="h-28" />
    return <RetryMessage message="알림이 오는 날을 확인하지 못했어요." isFetching={isFetching} onRetry={() => refetch()} />
  }

  return (
    <div>
      {data.stopped && (
        <p role="status" className="mb-5 rounded-xl bg-[#fff4ec] p-4 text-sm font-medium text-[#b64400]">
          지금은 모든 알림을 잠시 멈췄어요. 자리는 수강신청 페이지에서 직접 확인해주세요.
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold">내 학년</h3>
        <div role="group" aria-label="내 학년" className="flex gap-1 rounded-xl bg-[#e8e8ed] p-1">
          {GRADES.map((grade) => {
            const selected = data.grade === grade
            return (
              <button
                key={grade}
                type="button"
                aria-pressed={selected}
                disabled={isPending}
                onClick={() => mutate(grade)}
                className={`h-10 flex-1 cursor-pointer rounded-lg px-2 sm:px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] disabled:cursor-default ${
                  selected ? 'bg-white text-[#1d1d1f]' : 'text-[#5f5f64] hover:text-[#1d1d1f]'
                }`}
              >
                {grade}학년
              </button>
            )
          })}
        </div>
      </div>

      {isSaveFailed && (
        <p role="alert" className="mt-2 text-sm text-[#b64400]">
          학년을 저장하지 못했어요. 다시 눌러주세요.
        </p>
      )}
      {data.grade === null && (
        <p className="mt-3 text-sm text-[#b64400]">
          학년을 골라주세요. 고르기 전에는 모든 학년이 신청하는 날에만 알려드려요.
        </p>
      )}

      <h3 className="mt-5 text-sm font-semibold">수강신청 기간</h3>
      {data.periods.length === 0 ? (
        <p className="mt-1 text-sm text-[#6e6e73]">
          지금은 등록된 수강신청 기간이 없어서 알림을 보내지 않아요. 다음 학기 날짜는 학교 공지가 나오면 넣을게요.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-[#e8e8ed]">
          {data.periods.map((period) => (
            <PeriodRow key={period.startsAt} period={period} stopped={data.stopped} />
          ))}
        </ul>
      )}
    </div>
  )
}

function PeriodRow({ period, stopped }: { period: Period; stopped: boolean }) {
  const sending = period.open && period.alerts && !stopped
  return (
    <li className="flex items-start justify-between gap-4 py-3 text-sm">
      <div>
        <p className={period.alerts ? 'font-medium' : 'text-[#6e6e73]'}>
          {period.name} · {formatPeriod(period.startsAt, period.endsAt)}
        </p>
        {period.note && <p className="mt-0.5 text-[#6e6e73]">{period.note}</p>}
      </div>
      {sending && <p className="shrink-0 font-medium text-[#007a33]">지금 보내는 중</p>}
      {!period.alerts && <p className="shrink-0 text-[#6e6e73]">알림 없음</p>}
    </li>
  )
}
