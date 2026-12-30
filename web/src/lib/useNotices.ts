import { fetchNotices } from '../api/notices'
import { useRefreshingQuery } from './useRefreshingQuery'

export function useNotices() {
  return useRefreshingQuery({ queryKey: ['notices'], queryFn: fetchNotices })
}
