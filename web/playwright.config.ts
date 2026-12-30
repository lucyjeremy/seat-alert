import { defineConfig, devices } from '@playwright/test'

const gradlew = process.platform === 'win32' ? '..\\server\\gradlew.bat' : '../server/gradlew'

// 전체 흐름 테스트. 진짜 서버와 화면을 켜고, 폰 크기의 크롬으로 직접 눌러본다.
// 개발할 때 쓰는 8080, 5173과 겹치지 않는 포트를 쓴다.
export default defineConfig({
  testDir: 'e2e',
  workers: 1, // 서버 하나를 같이 쓰니까 한 번에 하나씩 돌린다
  forbidOnly: !!process.env.CI,
  retries: 0,
  use: {
    ...devices['Pixel 7'],
    channel: 'chrome', // 깔려 있는 크롬을 쓴다
    baseURL: 'http://127.0.0.1:5174',
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    permissions: ['notifications', 'clipboard-read', 'clipboard-write'],
  },
  webServer: [
    {
      command: `${gradlew} -p ../server bootJar -q && java -jar ../server/build/libs/seat-alert-server-0.0.1-SNAPSHOT.jar --seat-alert.dev-tools=true --seat-alert.check-interval=1d --seat-alert.unknown-after=1s`,
      url: 'http://127.0.0.1:8081/api/courses',
      reuseExistingServer: !process.env.CI, // 시험용 서버를 이미 켜뒀으면 그걸 쓴다
      timeout: 180_000,
      env: {
        SERVER_PORT: '8081',
        SERVER_ADDRESS: '127.0.0.1',
        // 메모리 DB라서 시험에 쓴 데이터는 끝나면 사라진다.
        SPRING_DATASOURCE_URL:
          'jdbc:h2:mem:e2e;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1',
        ADMIN_KEY: 'e2e-admin-key-for-tests',
      },
    },
    {
      // 배포할 때와 같은 완성본으로 시험한다.
      command: 'npx vite build --logLevel warn && npx vite preview --port 5174',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: !process.env.CI,
      env: {
        API_SERVER: 'http://127.0.0.1:8081',
        // 없는 주소라서 진짜로 가지는 않는다. 무엇을 보내려 했는지는 테스트에서 가로채서 본다.
        VITE_SENTRY_DSN: 'https://public@o1.ingest.us.sentry.io/1',
      },
    },
  ],
})
