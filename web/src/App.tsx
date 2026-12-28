import { AlertSettings } from './components/AlertSettings'
import { CourseList } from './components/CourseList'
import { Footer } from './components/Footer'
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

      <Footer />
    </div>
  )
}

export default App
