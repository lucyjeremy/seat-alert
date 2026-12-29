export type InquiryKind = 'NO_ALERT' | 'WRONG_ALERT' | 'OTHER'

export const KIND_LABEL: Record<InquiryKind, string> = {
  NO_ALERT: '알림이 안 왔어요',
  WRONG_ALERT: '알림이 잘못 왔어요',
  OTHER: '그 밖에',
}

export type MyInquiry = {
  id: number
  kind: InquiryKind
  content: string
  hasPhoto: boolean
  createdAt: string
  answer: string | null // 아직 답변이 없으면 null
  answeredAt: string | null
}

export class TooManyInquiriesError extends Error {}

export async function fetchMyInquiries(): Promise<MyInquiry[]> {
  const response = await fetch('/api/inquiries', { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`문의를 받지 못했어요 (${response.status})`)
  return response.json()
}

export async function sendInquiry(kind: InquiryKind, content: string, photo: Blob | null): Promise<void> {
  const body = new FormData()
  body.set('kind', kind)
  body.set('content', content)
  if (photo) body.set('photo', photo, 'photo.jpg')

  // 사진을 올리는 데 시간이 걸릴 수 있어서 넉넉히 기다린다.
  const response = await fetch('/api/inquiries', { method: 'POST', body, signal: AbortSignal.timeout(60_000) })
  if (response.status === 429) throw new TooManyInquiriesError()
  if (!response.ok) throw new Error(`문의를 보내지 못했어요 (${response.status})`)
}
