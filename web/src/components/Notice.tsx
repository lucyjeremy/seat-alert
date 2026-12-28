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
      <p className="mt-1 text-sm text-[#6e6e73]">{description}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-6 h-11 cursor-pointer rounded-full bg-[#1d1d1f] px-6 text-sm font-medium text-white"
      >
        {actionLabel}
      </button>
    </div>
  )
}
