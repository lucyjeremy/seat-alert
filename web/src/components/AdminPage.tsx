import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { changeAlertSwitch, fetchAlertSwitch, WrongKeyError } from '../api/adminAlerts'
import { formatCheckedAt } from '../lib/formatCheckedAt'

const BUTTON =
  'h-12 w-full cursor-pointer rounded-xl px-6 font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60'

function getErrorText(error: Error): string {
  if (error instanceof WrongKeyError) return '열쇠가 맞지 않아요.'
  return '서버에 전하지 못했어요. 지금 상태가 바뀌지 않았을 수 있으니 다시 눌러주세요.'
}

// 주소 뒤에 /admin을 붙이면 나오는 관리자 화면. 17번에서 로그인을 만들기 전까지 열쇠로 들어온다.
export function AdminPage() {
  const [key, setKey] = useState('')
  const enter = useMutation({ mutationFn: () => fetchAlertSwitch(key.trim()) })
  const change = useMutation({ mutationFn: (stopped: boolean) => changeAlertSwitch(key.trim(), stopped) })

  // 바꾼 적이 있으면 바꾼 결과를, 아니면 들어올 때 받은 상태를 보여준다.
  const state = change.data ?? enter.data

  return (
    <main className="mx-auto max-w-md px-5 py-12">
      <h1 className="text-3xl font-bold tracking-tight">알림 관리</h1>

      {!state ? (
        <form
          className="mt-6 rounded-2xl bg-white p-6"
          onSubmit={(event) => {
            event.preventDefault()
            enter.mutate()
          }}
        >
          {/* 비밀번호 저장 기능이 어느 화면의 열쇠인지 알아보게 하는 칸. 화면에는 안 보인다. */}
          <input type="text" name="username" autoComplete="username" value="여석 알림 관리자" readOnly hidden />
          <label htmlFor="admin-key" className="font-semibold">
            관리자 열쇠
          </label>
          <input
            id="admin-key"
            type="password"
            autoComplete="current-password"
            required
            value={key}
            onChange={(event) => setKey(event.target.value)}
            className="mt-3 h-12 w-full rounded-xl bg-[#f5f5f7] px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
          />
          <button type="submit" disabled={enter.isPending} className={`${BUTTON} mt-3 bg-[#1d1d1f] text-white`}>
            {enter.isPending ? '확인하는 중' : '들어가기'}
          </button>
          {enter.error && (
            <p role="alert" className="mt-3 text-sm text-[#b64400]">
              {getErrorText(enter.error)}
            </p>
          )}
        </form>
      ) : (
        <section className="mt-6 rounded-2xl bg-white p-6">
          <div role="status">
            <h2 className={`text-xl font-semibold ${state.stopped ? 'text-[#b64400]' : 'text-[#007a33]'}`}>
              {state.stopped ? '모든 알림을 멈췄어요' : '알림을 보내고 있어요'}
            </h2>
            <p className="mt-1 text-sm text-[#6e6e73]">
              {state.stopped
                ? `${formatCheckedAt(state.changedAt)}에 멈췄어요. 아무에게도 알림이 가지 않고, 멈춘 동안 난 자리는 다시 켜도 뒤늦게 보내지 않아요.`
                : '멈추면 바로 모든 사람의 알림이 멈추고, 사용자 화면에도 멈췄다고 나와요.'}
            </p>
          </div>
          <button
            type="button"
            disabled={change.isPending}
            onClick={() => change.mutate(!state.stopped)}
            className={`${BUTTON} mt-5 ${state.stopped ? 'bg-[#1d1d1f] text-white' : 'bg-[#c40000] text-white'}`}
          >
            {state.stopped ? '알림 다시 보내기' : '모든 알림 멈추기'}
          </button>
          {change.error && (
            <p role="alert" className="mt-3 text-sm text-[#b64400]">
              {getErrorText(change.error)}
            </p>
          )}
        </section>
      )}
    </main>
  )
}
