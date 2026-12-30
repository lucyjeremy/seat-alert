import { useQuery } from '@tanstack/react-query'
import type { UseQueryOptions } from '@tanstack/react-query'

// 화면을 보고 있는 동안 서버에 다시 묻는 간격. 화면이 안 보이면 묻지 않는다.
// Vercel 무료 한도(한 달 100만 번)를 빨리 쓴다. 여러 사람에게 열기 전에 꼭 늘린다. 계산은 docs/performance.md에 있다.
export const REFRESH_MS = 1_000

// 1초마다 스스로 다시 받는 useQuery
export function useRefreshingQuery<T>(options: UseQueryOptions<T>) {
  const { data, error, isError, isFetched, refetch } = useQuery({ refetchInterval: REFRESH_MS, ...options })
  return {
    data,
    error,
    // 한 번도 못 받았으면 다시 물을 때마다 실패가 잠깐 지워진다. 그대로 쓰면 실패 안내가 1초마다 깜빡인다.
    isError: isError || (isFetched && data === undefined),
    refetch,
  }
}
