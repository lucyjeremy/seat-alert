import { AlertSettings } from './components/AlertSettings'
import { CourseList } from './components/CourseList'
import { DevPanel } from './dev/DevPanel'

function App() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">여석 알림</h1>
        <p className="mt-2 text-[#6e6e73]">찜한 과목의 여석을 1분마다 확인해요.</p>
      </header>

      <AlertSettings />

      {/* npm run dev로 켰을 때만 보인다. */}
      {import.meta.env.DEV && <DevPanel />}

      <main className="mt-6">
        <CourseList />
      </main>

      <footer className="mt-12 space-y-1 text-sm text-[#6e6e73]">
        <p>학생이 만든 비공식 서비스예요. 숙명여자대학교가 운영하지 않아요.</p>
        <p>지금 보이는 과목과 여석은 모두 가짜 예시예요.</p>
        <p>약학대학은 수강신청 규칙이 달라서 첫 버전에서는 지원하지 않아요.</p>
      </footer>
    </div>
  )
}

export default App
