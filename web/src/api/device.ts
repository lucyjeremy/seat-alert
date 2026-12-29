// 서버가 이 기기에 대해 저장한 것(찜, 학년, 알림 주소, 문의)을 모두 지운다.
export async function forgetDevice(): Promise<void> {
  const response = await fetch('/api/device', { method: 'DELETE', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`지우지 못했어요 (${response.status})`)
}
