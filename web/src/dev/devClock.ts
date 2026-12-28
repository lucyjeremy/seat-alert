// 서버의 시계를 바꾸는 개발용 주소
export type DevClock = {
  pretendNow: string | null // null이면 진짜 시각
  choices: { name: string; minGrade: number; maxGrade: number; now: string }[]
}

export async function fetchDevClock(): Promise<DevClock> {
  const response = await fetch('/api/dev/clock', { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`개발용 요청이 실패했어요 (${response.status})`)
  return response.json()
}

// now가 빈 글자면 진짜 시각으로 돌린다.
export async function changeDevClock(now: string): Promise<void> {
  const response = now
    ? await fetch(`/api/dev/clock?now=${encodeURIComponent(now)}`, { method: 'PUT' })
    : await fetch('/api/dev/clock', { method: 'DELETE' })
  if (!response.ok) throw new Error(`개발용 요청이 실패했어요 (${response.status})`)
}
