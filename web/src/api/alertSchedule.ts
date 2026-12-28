export type Grade = 1 | 2 | 3 | 4

// 수강신청 기간 하나. 시각은 한국 시각이다.
export type Period = {
  name: string // 1차, 2차...
  startsAt: string
  endsAt: string
  open: boolean // 지금 이 기간인지
  alerts: boolean // 이 기간에 알림을 보내는지
  note: string | null // 신청 조건 안내
}

export type AlertSchedule = {
  grade: Grade | null // 아직 고르지 않았으면 null
  stopped: boolean // 관리자가 모든 알림을 멈췄으면 true
  periods: Period[] // 아직 끝나지 않은, 내 학년의 기간
}

export async function fetchAlertSchedule(): Promise<AlertSchedule> {
  const response = await fetch('/api/alert-schedule', { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`알림 날짜를 받지 못했어요 (${response.status})`)
  return response.json()
}

export async function changeGrade(grade: Grade): Promise<void> {
  const response = await fetch('/api/alert-schedule/grade', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grade }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`학년을 바꾸지 못했어요 (${response.status})`)
}
