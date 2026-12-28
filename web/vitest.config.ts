import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// 화면 테스트. 진짜 브라우저 대신 브라우저 흉내(jsdom)에서 돌려서 빠르다.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: 'src/test/setup.ts',
    env: { TZ: 'Asia/Seoul' },
  },
})
