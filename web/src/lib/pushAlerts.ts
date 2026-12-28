import { fetchPublicKey, removePushSubscription, savePushSubscription } from '../api/push'

export type AlertStatus =
  | 'on'
  | 'off'
  | 'denied' // 알림을 거절한 적이 있어서 다시 물어볼 수 없음
  | 'ios-add-to-home' // 아이폰: 홈 화면에 추가해야 함
  | 'ios-old' // 아이폰: 홈 화면에서 열었는데도 안 되는 옛날 iOS
  | 'unsupported'

function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function isIos(): boolean {
  // 아이패드는 자기를 맥이라고 소개해서, 손가락으로 누르는 화면인지도 본다.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

function isOpenedFromHomeScreen(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
}

export async function loadAlertStatus(): Promise<AlertStatus> {
  if (!isPushSupported()) {
    if (!isIos()) return 'unsupported'
    return isOpenedFromHomeScreen() ? 'ios-old' : 'ios-add-to-home'
  }
  if (Notification.permission === 'denied') return 'denied'

  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription || Notification.permission !== 'granted') return 'off'

  // 서버가 이 주소를 잊었을 수도 있어서 열 때마다 다시 알려준다. 그래야 '켜짐'이 진짜 켜짐이다.
  await savePushSubscription(subscription)
  return 'on'
}

export async function turnOnAlerts(): Promise<AlertStatus> {
  // 아이폰은 버튼을 누른 바로 그때만 물어볼 수 있어서 맨 먼저 한다.
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off'

  await navigator.serviceWorker.register('/sw.js')
  const registration = await navigator.serviceWorker.ready

  // 예전 열쇠로 만든 주소가 남아 있으면 새로 만들 수 없어서 먼저 지운다.
  const old = await registration.pushManager.getSubscription()
  await old?.unsubscribe()

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: await fetchPublicKey(),
  })
  try {
    await savePushSubscription(subscription)
  } catch (error) {
    // 서버에 저장하지 못했으면 켜진 것처럼 보이지 않게 되돌린다.
    await subscription.unsubscribe()
    throw error
  }
  return 'on'
}

export async function turnOffAlerts(): Promise<AlertStatus> {
  const registration = await navigator.serviceWorker.getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  await subscription?.unsubscribe()
  // 여기서 실패해도 알림은 이미 꺼졌다. 없어진 주소는 서버가 다음에 보낼 때 알아채고 지운다.
  await removePushSubscription().catch(() => {})
  return 'off'
}
