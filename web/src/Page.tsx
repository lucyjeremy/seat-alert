import { lazy, Suspense } from 'react'
import App from './App'
import { CoursePage } from './components/CoursePage'
import { FreeTimePage } from './components/FreeTimePage'
import { InquiryPage } from './components/InquiryPage'
import { PrivacyPage } from './components/PrivacyPage'

// 가끔 여는 화면은 열 때 따로 받는다. 학생이 첫 화면에서 공지 에디터까지 받지 않게 한다.
const AdminPage = lazy(() => import('./components/AdminPage').then((file) => ({ default: file.AdminPage })))
const NoticeBoardPage = lazy(() =>
  import('./components/NoticeBoardPage').then((file) => ({ default: file.NoticeBoardPage })),
)

export function Page() {
  return <Suspense fallback={null}>{choosePage()}</Suspense>
}

// 주소에 맞는 화면을 고른다.
function choosePage() {
  const { pathname } = window.location
  if (pathname === '/admin') return <AdminPage />
  if (pathname === '/notices') return <NoticeBoardPage />
  if (pathname === '/free-time') return <FreeTimePage />
  if (pathname === '/inquiries') return <InquiryPage />
  if (pathname === '/privacy') return <PrivacyPage />

  const courseId = pathname.match(/^\/courses\/(\d+)$/)?.[1]
  if (courseId) return <CoursePage courseId={Number(courseId)} />

  return <App />
}
