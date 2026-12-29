import { ErrorBoundary } from '@sentry/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CrashPage } from './components/CrashPage'
import './index.css'
import { startErrorReporting } from './lib/errorReporting'
import { Page } from './Page'

startErrorReporting()

// 실패하면 한 번만 더 해본다. 기본값인 세 번은 오류 화면이 나오기까지 너무 오래 걸린다.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

// 화면이 이미 열려 있을 때 알림을 누르면, 서비스 워커(sw.js)가 옮겨 갈 주소를 보내준다.
navigator.serviceWorker?.addEventListener('message', (event) => {
  if (event.data?.type === 'open') window.location.assign(event.data.url)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={<CrashPage />}>
      <QueryClientProvider client={queryClient}>
        <Page />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
