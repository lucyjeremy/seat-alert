// 기기 번호는 쿠키에 들어 있어서 브라우저가 알아서 같이 보낸다.
async function request(path: string, method: string): Promise<Response> {
  const response = await fetch(`/api/favorites${path}`, {
    method,
    signal: AbortSignal.timeout(10_000),
    // 하트를 누르자마자 다른 화면으로 가도 브라우저가 요청을 취소하지 않게 한다.
    keepalive: method !== 'GET',
  })
  if (!response.ok) throw new Error(`찜 요청이 실패했어요 (${response.status})`)
  return response
}

// 이 기기가 찜한 과목의 id 목록
export async function fetchFavorites(): Promise<number[]> {
  return (await request('', 'GET')).json()
}

// 이 과목을 찜한 사람 수
export async function fetchFavoriteCount(courseId: number): Promise<number> {
  return (await request(`/${courseId}/count`, 'GET')).json()
}

export async function addFavorite(courseId: number): Promise<void> {
  await request(`/${courseId}`, 'PUT')
}

export async function removeFavorite(courseId: number): Promise<void> {
  await request(`/${courseId}`, 'DELETE')
}
