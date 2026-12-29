// 한 번이라도 여석을 확인한 과목의 여석
export type Seat = {
  courseId: number
  seatsLeft: number
  checkedAt: string // 마지막으로 제대로 읽은 시각
  unknown: boolean // 계속 못 읽고 있으면 true
}

export async function fetchSeats(): Promise<Seat[]> {
  const response = await fetch('/api/seats', { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`여석을 받지 못했어요 (${response.status})`)
  return response.json()
}
