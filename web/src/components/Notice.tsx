import { Button } from './ui/Button'

type NoticeProps = {
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}

// 카드 대신 보여주는 안내. 오류와 결과 없음에서 같이 쓴다.
export function Notice({ title, description, actionLabel, onAction }: NoticeProps) {
  return (
    <div className="mt-3 rounded-2xl bg-white px-6 py-16 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-sub">{description}</p>
      <Button onClick={onAction} className="mt-6">
        {actionLabel}
      </Button>
    </div>
  )
}
