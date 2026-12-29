export const DAYS = ['월', '화', '수', '목', '금', '토', '일']

// 한 요일의 수업 시간 하나. 시각은 0시부터 센 분이다. 10:30이면 630
export type TimeSlot = { day: string; start: number; end: number }

const DAYS_AND_TIME = /([월화수목금토일]+)\s*(\d{1,2}):(\d{2})\s*[-~]\s*(\d{1,2}):(\d{2})/g

// '월수10:30-11:45(명신관418)'을 월요일과 수요일로 나눈다.
// 시간이 안 적혔거나 모르는 모양이 섞여 있으면, 빈 시간에 들어간다고 잘못 말하지 않게 null을 돌려준다.
export function parseSchedule(schedule: string): TimeSlot[] | null {
  const withoutRooms = schedule.replace(/\([^)]*\)/g, ' ')
  const slots: TimeSlot[] = []

  const rest = withoutRooms.replace(DAYS_AND_TIME, (_all, days: string, h1, m1, h2, m2) => {
    const start = Number(h1) * 60 + Number(m1)
    const end = Number(h2) * 60 + Number(m2)
    for (const day of days) slots.push({ day, start, end })
    return ' '
  })

  const isBroken = /[^\s,/]/.test(rest) || slots.some((slot) => slot.start >= slot.end)
  return slots.length === 0 || isBroken ? null : slots
}

// 11:45에 끝나고 11:45에 시작하는 것은 겹치지 않는다.
export function overlaps(a: TimeSlot, b: TimeSlot): boolean {
  return a.day === b.day && a.start < b.end && b.start < a.end
}

export function formatTime(minutes: number): string {
  const hour = String(Math.floor(minutes / 60)).padStart(2, '0')
  return `${hour}:${String(minutes % 60).padStart(2, '0')}`
}

export function parseTime(time: string): number {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}
