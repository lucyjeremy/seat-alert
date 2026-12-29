import App from './App'
import { AdminPage } from './components/AdminPage'
import { CoursePage } from './components/CoursePage'
import { FreeTimePage } from './components/FreeTimePage'

// 주소에 맞는 화면을 고른다.
export function Page() {
  const { pathname } = window.location
  if (pathname === '/admin') return <AdminPage />
  if (pathname === '/free-time') return <FreeTimePage />

  const courseId = pathname.match(/^\/courses\/(\d+)$/)?.[1]
  if (courseId) return <CoursePage courseId={Number(courseId)} />

  return <App />
}
