// 개발용 주소. 내 컴퓨터에서 켠 서버에만 있다.
export type DevSeats = {
  failing: boolean // 읽기 실패 흉내를 켰는지
  seats: Record<number, number> // 과목 id별 가짜 학교 여석
}

export type Opening = { courseId: number; courseName: string; section: string; after: number }

async function request(path: string, method: string): Promise<Response> {
  const response = await fetch(`/api/dev/seats${path}`, { method, signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`개발용 요청이 실패했어요 (${response.status})`)
  return response
}

export async function fetchDevSeats(): Promise<DevSeats> {
  return (await request('', 'GET')).json()
}

export async function changeDevSeats(courseId: number, seatsLeft: number): Promise<void> {
  await request(`/${courseId}?seatsLeft=${seatsLeft}`, 'PUT')
}

export async function setDevFailing(value: boolean): Promise<void> {
  await request(`/failing?value=${value}`, 'PUT')
}

// 이 과목의 기록을 일주일 치 가짜 기록으로 바꾼다.
export async function createFakeHistory(courseId: number): Promise<void> {
  await request(`/${courseId}/fake-history`, 'POST')
}

// 다음 차례를 기다리지 않고 바로 확인시킨다. 0에서 늘어난 과목과 보내기 시작한 알림 수가 돌아온다.
export async function checkDevSeats(): Promise<{ openings: Opening[]; alerts: number }> {
  return (await request('/check', 'POST')).json()
}
