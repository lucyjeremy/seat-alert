import { useRetry } from '../lib/useRetry'

type RetryMessageProps = {
  message: string
  onRetry: () => Promise<unknown>
}

// 화면은 그대로 두고 한 줄로 알려주는 실패 안내
export function RetryMessage({ message, onRetry }: RetryMessageProps) {
  const { isRetrying, retry } = useRetry(onRetry)

  return (
    <p role="alert" className="mt-6 text-sm text-warn">
      {message}{' '}
      <button
        type="button"
        disabled={isRetrying}
        onClick={retry}
        className="cursor-pointer py-2 font-medium underline disabled:cursor-default disabled:no-underline"
      >
        {isRetrying ? '불러오는 중' : '다시 불러오기'}
      </button>
    </p>
  )
}
