export type AlertSwitch = {
  stopped: boolean // true면 아무에게도 알림을 보내지 않는다
  changedAt: string // 멈추거나 켠 시각
}

export class WrongKeyError extends Error {}

async function request(key: string, init?: RequestInit): Promise<AlertSwitch> {
  // 열쇠는 영어와 숫자로만 되어 있다. 한글이 섞이면 보낼 수도 없어서 미리 거른다.
  if (!/^[\x21-\x7e]+$/.test(key)) throw new WrongKeyError()

  const response = await fetch('/api/admin/alerts', {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key },
    signal: AbortSignal.timeout(10_000),
  })
  if (response.status === 401) throw new WrongKeyError()
  if (!response.ok) throw new Error(`관리자 요청이 실패했어요 (${response.status})`)
  return response.json()
}

export async function fetchAlertSwitch(key: string): Promise<AlertSwitch> {
  return request(key)
}

export async function changeAlertSwitch(key: string, stopped: boolean): Promise<AlertSwitch> {
  return request(key, { method: 'PUT', body: JSON.stringify({ stopped }) })
}
