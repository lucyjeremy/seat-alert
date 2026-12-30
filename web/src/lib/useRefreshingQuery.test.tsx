import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { RetryMessage } from '../components/RetryMessage'
import { useRefreshingQuery } from './useRefreshingQuery'

let answer: () => Promise<string>
let requests = 0
const shown: string[] = [] // 화면에 나온 글자가 바뀔 때마다 하나씩

function Page() {
  const { data, isError, refetch } = useRefreshingQuery({
    queryKey: ['test'],
    queryFn: () => {
      requests += 1
      return answer()
    },
  })
  return (
    <>
      <p>{data ?? '아직 없음'}</p>
      {isError && <RetryMessage message="못 받았어요." onRetry={() => refetch()} />}
    </>
  )
}

function wait(ms: number) {
  return act(() => vi.advanceTimersByTimeAsync(ms))
}

async function openPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { container } = render(
    <QueryClientProvider client={queryClient}>
      <Page />
    </QueryClientProvider>,
  )
  await wait(200)
  new MutationObserver(() => shown.push(container.textContent)).observe(container, {
    childList: true,
    subtree: true,
    characterData: true,
  })
}

// 진짜 서버처럼 답하는 데 0.1초가 걸린다.
function after100ms(reply: () => string): () => Promise<string> {
  return () => new Promise((resolve, reject) => setTimeout(() => {
    try {
      resolve(reply())
    } catch (error) {
      reject(error)
    }
  }, 100))
}

const fail = after100ms(() => {
  throw new Error('서버가 꺼져 있다')
})

beforeEach(() => {
  vi.useFakeTimers()
  requests = 0
  shown.length = 0
})

afterEach(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  vi.useRealTimers()
})

test('화면을 보는 동안 1초마다 새것을 보여주고, 안 보면 묻지 않는다', async () => {
  answer = after100ms(() => '하나')
  await openPage()
  expect(screen.getByText('하나')).toBeInTheDocument()

  answer = after100ms(() => '둘')
  await wait(1_100)
  expect(screen.getByText('둘')).toBeInTheDocument()

  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
  const before = requests
  await wait(60_000)
  expect(requests).toBe(before)
})

test('계속 실패하는 동안 화면이 깜빡이지 않고, 되면 스스로 나온다', async () => {
  answer = fail
  await openPage()
  expect(screen.getByRole('alert')).toHaveTextContent('못 받았어요. 다시 불러오기')

  await wait(5_000)
  expect(requests).toBeGreaterThanOrEqual(5)
  expect(shown).toEqual([])

  answer = after100ms(() => '하나')
  await wait(1_100)
  expect(screen.getByText('하나')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('받은 것이 있으면 실패해도 그대로 두고, 직접 누르면 불러오는 중이라고 한다', async () => {
  answer = after100ms(() => '하나')
  await openPage()
  answer = fail
  await wait(1_100)
  expect(screen.getByText('하나')).toBeInTheDocument()

  act(() => screen.getByRole('button', { name: '다시 불러오기' }).click())
  expect(screen.getByRole('button', { name: '불러오는 중' })).toBeDisabled()
  await wait(100)
  expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled()
})
