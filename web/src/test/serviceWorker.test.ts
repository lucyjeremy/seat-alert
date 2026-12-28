import { expect, test, vi } from 'vitest'
import code from '../../public/sw.js?raw'

// 서비스 워커는 화면 밖에서 도는 파일이라, 필요한 것만 흉내 낸 곳에서 실행해 본다.
function startServiceWorker(openedWindows: object[]) {
  const listeners: Record<string, (event: object) => void> = {}
  const self = {
    addEventListener: (type: string, listener: (event: object) => void) => (listeners[type] = listener),
    registration: { showNotification: vi.fn() },
    clients: { matchAll: async () => openedWindows, openWindow: vi.fn() },
  }
  new Function('self', code)(self)

  async function send(type: string, event: object) {
    let work: Promise<void> | undefined
    listeners[type]({ ...event, waitUntil: (promise: Promise<void>) => (work = promise) })
    await work
  }
  return { self, send }
}

const click = { notification: { close: vi.fn(), data: { url: '/courses/3' } } }

test('서버가 보낸 내용으로 알림을 띄운다', async () => {
  const { self, send } = startServiceWorker([])
  const message = { title: '자리가 났어요', body: '달빛 글쓰기 001분반', tag: 'seat-3', url: '/courses/3' }

  await send('push', { data: { json: () => message } })

  expect(self.registration.showNotification).toHaveBeenCalledWith(
    '자리가 났어요',
    expect.objectContaining({ body: '달빛 글쓰기 001분반', tag: 'seat-3', data: { url: '/courses/3' } }),
  )
})

test('알림을 누르면 그 과목 화면을 새로 연다', async () => {
  const { self, send } = startServiceWorker([])
  await send('notificationclick', click)
  expect(self.clients.openWindow).toHaveBeenCalledWith('/courses/3')
})

test('이미 열려 있으면 그 화면을 앞으로 꺼내서 옮긴다', async () => {
  const opened = { focus: vi.fn(async () => opened), postMessage: vi.fn() }
  const { self, send } = startServiceWorker([opened])

  await send('notificationclick', click)

  expect(opened.focus).toHaveBeenCalled()
  expect(opened.postMessage).toHaveBeenCalledWith({ type: 'open', url: '/courses/3' })
  expect(self.clients.openWindow).not.toHaveBeenCalled()
})
