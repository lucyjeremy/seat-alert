import App from './App'
import { AdminPage } from './components/AdminPage'
import { CoursePage } from './components/CoursePage'
import { FreeTimePage } from './components/FreeTimePage'
import { InquiryPage } from './components/InquiryPage'
import { PrivacyPage } from './components/PrivacyPage'

// 주소에 맞는 화면을 고른다.
export function Page() {
  const { pathname } = window.location
  if (pathname === '/admin') return <AdminPage />
  if (pathname === '/free-time') return <FreeTimePage />
  if (pathname === '/inquiries') return <InquiryPage />
  if (pathname === '/privacy') return <PrivacyPage />

  const courseId = pathname.match(/^\/courses\/(\d+)$/)?.[1]
  if (courseId) return <CoursePage courseId={Number(courseId)} />

  return <App />
}
