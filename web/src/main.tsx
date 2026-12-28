import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AdminPage } from './components/AdminPage'

// 실패하면 한 번만 더 해본다. 기본값인 세 번은 오류 화면이 나오기까지 너무 오래 걸린다.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {window.location.pathname === '/admin' ? <AdminPage /> : <App />}
    </QueryClientProvider>
  </StrictMode>,
)
