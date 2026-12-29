import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { sendTestAlert } from '../api/push'
import { reportError } from '../lib/errorReporting'
import { isIos, loadAlertStatus, turnOffAlerts, turnOnAlerts } from '../lib/pushAlerts'
import type { AlertStatus } from '../lib/pushAlerts'
import { AlertSchedule } from './AlertSchedule'

const KEY = ['alert-status']

const BUTTON =
  'h-11 shrink-0 cursor-pointer rounded-full px-6 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60'

// 브라우저가 알림 주소를 만들어 주지 못할 때 나는 오류 이름
const NO_PUSH_SERVICE = ['AbortError', 'NotSupportedError']

function getErrorText(error: Error): string {
  if (NO_PUSH_SERVICE.includes(error.name)) {
    return '이 브라우저에서는 알림을 켤 수 없어요. 크롬이나 엣지에서 열어주세요.'
  }
  return '알림을 바꾸지 못했어요. 잠시 뒤에 다시 눌러주세요.'
}

const TEXT: Record<AlertStatus, { title: string; body: ReactNode }> = {
  on: {
    title: '알림이 켜져 있어요',
    body: '찜한 과목에 자리가 나면, 내가 신청할 수 있는 날에만 알려드려요.',
  },
  off: {
    title: '자리가 나면 알려드릴게요',
    body: '과목을 찜하고 알림을 켜면, 여석이 0에서 늘어났을 때 이 기기로 알림이 와요.',
  },
  denied: {
    title: '알림이 막혀 있어요',
    body: isIos()
      ? '아이폰 설정의 알림에서 여석 알림을 찾아 허용한 다음 다시 열어주세요.'
      : '브라우저의 사이트 설정에서 알림을 허용한 다음 다시 열어주세요.',
  },
  'ios-add-to-home': {
    title: '아이폰은 홈 화면에 추가해야 알림이 와요',
    body: (
      <>
        <ol className="list-decimal space-y-1 pl-5">
          <li>사파리로 이 페이지를 열고 공유 버튼을 눌러요. 안 보이면 ⋯ 버튼 안에 있어요.</li>
          <li>‘홈 화면에 추가’를 눌러요.</li>
          <li>홈 화면에 생긴 여석 알림을 열고, 거기서 찜하고 알림을 켜요.</li>
        </ol>
        <p className="mt-2">지금 화면에서 한 찜은 홈 화면 쪽으로 옮겨지지 않을 수 있어요. iOS 16.4 이상이어야 해요.</p>
      </>
    ),
  },
  'ios-old': {
    title: '아이폰을 업데이트해주세요',
    body: '알림은 iOS 16.4 이상에서 받을 수 있어요.',
  },
  unsupported: {
    title: '이 브라우저에서는 알림을 받을 수 없어요',
    body: '크롬, 엣지, 삼성 인터넷 같은 다른 브라우저로 열어주세요.',
  },
}

export function AlertSettings() {
  const queryClient = useQueryClient()
  const { data: status, isError, refetch } = useQuery({ queryKey: KEY, queryFn: loadAlertStatus })
  const test = useMutation({ mutationFn: sendTestAlert })
  const { mutate, isPending, error } = useMutation({
    mutationFn: (turnOn: boolean) => (turnOn ? turnOnAlerts() : turnOffAlerts()),
    onSuccess: (next) => {
      queryClient.setQueryData(KEY, next)
      test.reset()
    },
    onError: (error) => {
      if (!NO_PUSH_SERVICE.includes(error.name)) reportError(error)
    },
  })

  if (!status && !isError) return <div aria-hidden="true" className="mt-6 h-24 rounded-2xl bg-white" />

  // 확인에 실패했으면 켜져 있다고 말하지 않는다.
  const text = isError
    ? { title: '알림이 켜져 있는지 확인하지 못했어요', body: '인터넷 연결을 확인하고 다시 시도해주세요.' }
    : TEXT[status!]

  return (
    <section aria-label="알림" className="mt-6 rounded-2xl bg-white p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold">{text.title}</h2>
          <div className="mt-1 text-sm text-[#6e6e73]">{text.body}</div>
          {isPending && status === 'off' && (
            <p role="status" className="mt-2 text-sm">
              처음 켤 때는 1분쯤 걸릴 수 있어요.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-2 text-sm text-[#b64400]">
              {getErrorText(error)}
            </p>
          )}
          {!isError && status === 'on' && (
            <div className="mt-1 text-sm">
              <button
                type="button"
                disabled={test.isPending}
                onClick={() => test.mutate()}
                className="cursor-pointer py-2 font-medium underline underline-offset-4 disabled:cursor-default disabled:no-underline"
              >
                {test.isPending ? '보내는 중' : '시험 알림 받아보기'}
              </button>
              {test.isSuccess && <p role="status">보냈어요. 몇 초 안에 알림이 안 오면 기기 설정에서 알림을 확인해주세요.</p>}
              {test.isError && (
                <p role="alert" className="text-[#b64400]">
                  보내지 못했어요. 알림을 껐다가 다시 켜보세요.
                </p>
              )}
            </div>
          )}
        </div>

        {isError && (
          <button type="button" onClick={() => refetch()} className={`${BUTTON} bg-[#1d1d1f] text-white`}>
            다시 확인하기
          </button>
        )}
        {!isError && status === 'off' && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => mutate(true)}
            className={`${BUTTON} bg-[#1d1d1f] text-white`}
          >
            {isPending ? '켜는 중' : '알림 켜기'}
          </button>
        )}
        {!isError && status === 'on' && (
          <button type="button" disabled={isPending} onClick={() => mutate(false)} className={`${BUTTON} bg-[#f5f5f7]`}>
            {isPending ? '끄는 중' : '알림 끄기'}
          </button>
        )}
      </div>

      {/* 알림을 받을 수 있는 기기에서만 학년을 고르게 한다. */}
      {!isError && (status === 'on' || status === 'off') && (
        <div className="mt-5 border-t border-[#e8e8ed] pt-5">
          <AlertSchedule />
        </div>
      )}
    </section>
  )
}
