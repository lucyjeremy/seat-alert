import { LoginRequiredError } from '../api/admin'
import { REFRESH_MS } from './useRefreshingQuery'

type QueryLike = { state: { error: Error | null } }

// 로그인 화면이 떠 있을 때 다시 불러오면, 적고 있던 열쇠가 지워진다.
const isLoggedIn = (query: QueryLike) => !(query.state.error instanceof LoginRequiredError)

// 관리자 화면에서 서버 상태를 불러오는 공통 규칙. useRefreshingQuery에 넣어 쓴다.
export const ADMIN_QUERY = {
  refetchInterval: (query: QueryLike) => (isLoggedIn(query) ? REFRESH_MS : (false as const)),
  refetchOnWindowFocus: isLoggedIn,
  refetchOnReconnect: isLoggedIn,
  retry: (count: number, error: Error) => !(error instanceof LoginRequiredError) && count < 1,
}
