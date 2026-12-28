import { useQuery } from '@tanstack/react-query'
import { fetchCourses } from '../api/courses'

// 서버가 여석을 1분마다 확인하니까 화면도 1분마다 다시 받아온다.
const REFRESH_MS = 60_000

export function useCourses() {
  return useQuery({ queryKey: ['courses'], queryFn: fetchCourses, refetchInterval: REFRESH_MS })
}
