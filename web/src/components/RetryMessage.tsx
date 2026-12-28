type RetryMessageProps = {
  message: string
  isFetching: boolean
  onRetry: () => void
}

// 화면은 그대로 두고 한 줄로 알려주는 실패 안내
export function RetryMessage({ message, isFetching, onRetry }: RetryMessageProps) {
  return (
    <p role="alert" className="mt-6 text-sm text-[#b64400]">
      {message}{' '}
      <button
        type="button"
        disabled={isFetching}
        onClick={onRetry}
        className="cursor-pointer py-2 font-medium underline disabled:cursor-default disabled:no-underline"
      >
        {isFetching ? '불러오는 중' : '다시 불러오기'}
      </button>
    </p>
  )
}
