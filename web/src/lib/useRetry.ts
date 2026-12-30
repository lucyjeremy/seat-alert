import { useState } from 'react'

// 직접 누른 다시 불러오기가 끝날 때까지 isRetrying이 true다.
// 1초마다 스스로 다시 받는 것은 세지 않는다. 그것까지 보여주면 글자가 깜빡인다.
export function useRetry(onRetry: () => unknown) {
  const [isRetrying, setIsRetrying] = useState(false)

  async function retry() {
    const result = onRetry()
    if (!(result instanceof Promise)) return
    setIsRetrying(true)
    await result
    setIsRetrying(false)
  }

  return { isRetrying, retry }
}
