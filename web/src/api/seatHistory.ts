// 여석이 before에서 after로 바뀐 일 하나
export type SeatRecord = { changedAt: string; before: number; after: number }

// 최근 일주일 동안 바뀐 기록. 옛날 것부터 온다.
export async function fetchSeatHistory(courseId: number): Promise<SeatRecord[]> {
  const response = await fetch(`/api/courses/${courseId}/seat-history`, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`자리 기록을 받지 못했어요 (${response.status})`)
  return response.json()
}
