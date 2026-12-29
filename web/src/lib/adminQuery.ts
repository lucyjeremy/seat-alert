import { LoginRequiredError } from '../api/admin'

type QueryLike = { state: { error: Error | null } }

// 로그인 화면이 떠 있을 때 다시 불러오면, 적고 있던 열쇠가 지워진다.
const isLoggedIn = (query: QueryLike) => !(query.state.error instanceof LoginRequiredError)

// 관리자 화면에서 서버 상태를 불러오는 공통 규칙. 30초마다 새로 불러온다.
export const ADMIN_QUERY = {
  refetchInterval: (query: QueryLike) => (isLoggedIn(query) ? 30_000 : (false as const)),
  refetchOnWindowFocus: isLoggedIn,
  refetchOnReconnect: isLoggedIn,
  retry: (count: number, error: Error) => !(error instanceof LoginRequiredError) && count < 1,
}
