import { AlertSettings } from './components/AlertSettings'
import { CourseList } from './components/CourseList'
import { Footer } from './components/Footer'
import { LatestNotice } from './components/LatestNotice'
import { DevPanel } from './dev/DevPanel'
import { CHECK_INTERVAL } from './lib/checkInterval'

function App() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">여석 알림</h1>
        <p className="mt-2 text-sub">찜한 과목의 여석을 {CHECK_INTERVAL}마다 확인해요.</p>
        <a href="/free-time" className="mt-1 inline-flex h-11 items-center font-medium underline underline-offset-4">
          빈 시간에 맞는 과목 찾기
        </a>
      </header>

      <LatestNotice />
      <AlertSettings />

      {/* npm run dev로 켰을 때만 보인다. */}
      {import.meta.env.DEV && <DevPanel />}

      <main className="mt-6">
        <CourseList />
      </main>

      <Footer />
    </div>
  )
}

export default App
