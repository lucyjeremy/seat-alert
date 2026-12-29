import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type AlertSwitch, changeAlertSwitch } from '../api/admin'
import { formatCheckedAt } from '../lib/formatCheckedAt'

type AlertSwitchCardProps = {
  state: AlertSwitch
}

// 모든 알림을 멈추고 다시 켜는 스위치
export function AlertSwitchCard({ state }: AlertSwitchCardProps) {
  const queryClient = useQueryClient()
  const queryKey = ['admin', 'alerts']
  const change = useMutation({
    mutationFn: changeAlertSwitch,
    // 누르기 전에 부른 답이 늦게 와서 바뀐 상태를 덮지 않게 한다.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (newState) => queryClient.setQueryData(queryKey, newState),
    // 바뀌었는지 모르니 지금 상태를 다시 물어본다.
    onError: () => queryClient.invalidateQueries({ queryKey }),
  })

  return (
    <section className="mt-4 rounded-2xl bg-white p-6">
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
        className={`mt-5 h-12 w-full cursor-pointer rounded-xl px-6 font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60 ${state.stopped ? 'bg-[#1d1d1f]' : 'bg-[#c40000]'}`}
      >
        {state.stopped ? '알림 다시 보내기' : '모든 알림 멈추기'}
      </button>
      {change.error && (
        <p role="alert" className="mt-3 text-sm text-[#b64400]">
          서버에 전하지 못했어요. 지금 상태가 바뀌지 않았을 수 있으니 확인하고 다시 눌러주세요.
        </p>
      )}
    </section>
  )
}
