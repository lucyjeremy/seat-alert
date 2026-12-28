// 서비스 워커. 화면이 닫혀 있어도 알림이 오면 브라우저가 이 파일을 깨워서 실행한다.

// 서버의 SeatAlerter.java가 보낸 내용으로 알림을 띄운다.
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

// 알림을 누르면 열려 있는 화면으로 가고, 없으면 새로 연다.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      return windows.length > 0 ? windows[0].focus() : self.clients.openWindow(event.notification.data.url)
    }),
  )
})
