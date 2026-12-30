// 서비스 워커. 화면이 닫혀 있어도 알림이 오면 브라우저가 이 파일을 깨워서 실행한다.

// 서버의 AlertPlanner.java가 보낸 내용으로 알림을 띄운다.
self.addEventListener('push', (event) => {
  const { title, body, tag, url } = event.data.json()
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag, // 같은 과목의 알림은 쌓이지 않고 새 것으로 바뀐다
      renotify: true, // 바뀔 때도 소리나 진동으로 알린다
      icon: '/icon-192.png',
      data: { url },
    }),
  )
})

// 알림을 누르면 그 과목 화면을 보여준다. 이미 열려 있는 화면이 있으면 그 화면을 옮기고, 없으면 새로 연다.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url } = event.notification.data
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      if (windows.length === 0) return self.clients.openWindow(url)
      const opened = await windows[0].focus()
      opened.postMessage({ type: 'open', url }) // 받는 쪽은 src/main.tsx
    }),
  )
})
