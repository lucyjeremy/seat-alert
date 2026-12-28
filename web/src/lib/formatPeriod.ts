const DATE = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })
const TIME = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

// 하루면 '8월 18일 (화) 09:00 ~ 17:00', 여러 날이면 끝나는 날짜도 같이 적는다.
export function formatPeriod(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const sameDay = start.toDateString() === end.toDateString()
  const endText = sameDay ? TIME.format(end) : `${DATE.format(end)} ${TIME.format(end)}`
  return `${DATE.format(start)} ${TIME.format(start)} ~ ${endText}`
}
