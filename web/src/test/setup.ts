import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { setScreenWidth } from './screen'

// 따로 말하지 않으면 폰 크기로 시험한다.
beforeEach(() => setScreenWidth(390))

// 테스트마다 화면과 가짜 서버를 치워서 다음 테스트에 남지 않게 한다.
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  localStorage.clear()
})
