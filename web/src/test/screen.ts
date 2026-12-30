import { vi } from 'vitest'

// 화면 너비를 흉내 낸다. 이 웹에서는 '(min-width: ...px)'만 물어본다.
export function setScreenWidth(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: width >= Number(query.match(/\d+/)?.[0]) }))
}
