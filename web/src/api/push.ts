async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`/api/push${path}`, { ...init, signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`알림 요청이 실패했어요 (${response.status})`)
  return response
}

export async function fetchPublicKey(): Promise<string> {
  const { publicKey } = await (await request('/public-key')).json()
  return publicKey
}

export async function savePushSubscription(subscription: PushSubscription): Promise<void> {
  await request('/subscription', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription),
  })
}

// 이 기기로 시험 알림을 하나 보내달라고 한다.
export async function sendTestAlert(): Promise<void> {
  await request('/test', { method: 'POST' })
}

export async function removePushSubscription(): Promise<void> {
  await request('/subscription', { method: 'DELETE' })
}
