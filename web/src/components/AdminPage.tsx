import { useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAlertSwitch, LoginRequiredError, logout } from '../api/admin'
import { ADMIN_QUERY } from '../lib/adminQuery'
import { useRefreshingQuery } from '../lib/useRefreshingQuery'
import { AdminInquiries } from './AdminInquiries'
import { AdminLogin } from './AdminLogin'
import { AdminNotices } from './AdminNotices'
import { AdminStatusSection } from './AdminStatusSection'
import { AlertSwitchCard } from './AlertSwitchCard'
import { Notice } from './Notice'

// 주소 뒤에 /admin을 붙이면 나오는 관리자 화면
export function AdminPage() {
  const queryClient = useQueryClient()
  const alerts = useRefreshingQuery({ queryKey: ['admin', 'alerts'], queryFn: fetchAlertSwitch, ...ADMIN_QUERY })
  const leave = useMutation({
    mutationFn: logout,
    onSuccess: () => queryClient.resetQueries({ queryKey: ['admin'] }), // 받아둔 것까지 모두 비운다
  })

  const needsLogin = alerts.error instanceof LoginRequiredError

  function showAdmin() {
    // 쓰던 글이 있으면 남겨두고 새로 받기만 한다. 받아둔 것이 없으면 '로그인해야 한다'던 실패까지 지우고 처음부터 받는다.
    if (alerts.data) queryClient.refetchQueries({ queryKey: ['admin'] })
    else queryClient.resetQueries({ queryKey: ['admin'] })
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">관리자</h1>
        {alerts.data && !needsLogin && (
          <button
            type="button"
            disabled={leave.isPending}
            onClick={() => leave.mutate()}
            className="h-11 cursor-pointer text-sm text-sub underline-offset-4 hover:underline disabled:cursor-default"
          >
            로그아웃
          </button>
        )}
      </div>
      {leave.error && (
        <p role="alert" className="mt-3 text-sm text-warn">
          로그아웃하지 못했어요. 다시 눌러주세요.
        </p>
      )}

      {needsLogin && <AdminLogin onLogin={showAdmin} />}

      {alerts.data ? (
        // 쓰는 도중에 로그인이 끝나도 쓰던 공지와 답변이 사라지지 않게, 지우지 않고 가려만 둔다.
        <div hidden={needsLogin}>
          <AdminStatusSection>
            <AlertSwitchCard state={alerts.data} />
          </AdminStatusSection>
          <AdminInquiries />
          <AdminNotices />
        </div>
      ) : needsLogin ? null : alerts.isError ? (
        <Notice
          title="서버에 연결하지 못했어요"
          description="인터넷이 되는지 보고 다시 불러와 주세요."
          actionLabel="다시 불러오기"
          onAction={() => alerts.refetch()}
        />
      ) : (
        <div role="status" aria-label="불러오는 중이에요" className="mt-6 h-48 rounded-2xl bg-white" />
      )}
    </main>
  )
}
