import type { CourseInfo } from '../types/course'

// 서버에서 과목 목록을 받아온다. 10초 안에 답이 없으면 실패로 본다.
export async function fetchCourses(): Promise<CourseInfo[]> {
  const response = await fetch('/api/courses', { signal: AbortSignal.timeout(10_000) })
  // fetch는 서버가 오류를 보내도 성공으로 치기 때문에 직접 확인한다.
  if (!response.ok) throw new Error(`과목 목록을 받지 못했어요 (${response.status})`)
  return response.json()
}
