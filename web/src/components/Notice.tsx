import { useRetry } from '../lib/useRetry'
import { Button } from './ui/Button'

type NoticeProps = {
  title: string
  description: string
  actionLabel: string
  onAction: () => unknown // 기다릴 일이면 Promise를 돌려준다. 끝날 때까지 버튼에 '불러오는 중'이 나온다
}

// 카드 대신 보여주는 안내. 오류와 결과 없음에서 같이 쓴다.
export function Notice({ title, description, actionLabel, onAction }: NoticeProps) {
  const { isRetrying, retry } = useRetry(onAction)

  return (
    <div className="mt-3 rounded-2xl bg-white px-6 py-16 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-sub">{description}</p>
      <Button disabled={isRetrying} onClick={retry} className="mt-6">
        {isRetrying ? '불러오는 중' : actionLabel}
      </Button>
    </div>
  )
}
