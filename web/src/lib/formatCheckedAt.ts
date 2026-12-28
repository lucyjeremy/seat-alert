const TIME = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const DATE = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' })

// 여석을 확인한 시각. 오늘이면 '20:51', 다른 날이면 '12월 27일 20:51'
export function formatCheckedAt(checkedAt: string): string {
  const date = new Date(checkedAt)
  const isToday = date.toDateString() === new Date().toDateString()
  return isToday ? TIME.format(date) : `${DATE.format(date)} ${TIME.format(date)}`
}
