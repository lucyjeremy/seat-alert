export type Announcement = {
  id: number
  title: string
  content: string // 에디터가 만든 HTML. 그리기 전에 꼭 cleanHtml로 걸러야 한다
  createdAt: string
  updatedAt: string
}

export async function fetchNotices(): Promise<Announcement[]> {
  const response = await fetch('/api/notices', { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`공지를 받지 못했어요 (${response.status})`)
  return response.json()
}
