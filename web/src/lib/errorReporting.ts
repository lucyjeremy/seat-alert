import * as Sentry from '@sentry/react'

// 오류가 끝없이 반복돼도 한 달에 받을 수 있는 5,000개를 혼자 다 쓰지 않게 한다.
const MAX_REPORTS = 10

// 인터넷이 끊기거나 느려서 난 오류. 코드를 고쳐도 없어지지 않으니 모으지 않는다.
const NETWORK_ERRORS = ['Failed to fetch', 'Load failed', 'NetworkError when attempting', 'TimeoutError']

// 화면에서 난 오류를 Sentry(오류를 모아주는 서비스)로 보낸다. 주소(DSN)는 배포할 때만 있어서 개발할 때는 아무것도 안 한다.
export function startErrorReporting() {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return

  let reports = 0
  Sentry.init({
    dsn,
    // 기본값은 접속할 때마다 신호를 보내고 누른 버튼까지 모은다. 다 끄고 오류를 잡는 데 필요한 것만 켠다.
    defaultIntegrations: false,
    integrations: [
      Sentry.globalHandlersIntegration(), // 아무도 처리하지 않은 오류를 잡는다
      Sentry.linkedErrorsIntegration(), // 오류를 일으킨 원래 오류도 같이 보낸다
      Sentry.dedupeIntegration(), // 똑같은 오류가 이어지면 한 번만 보낸다
      Sentry.eventFiltersIntegration(), // 아래 ignoreErrors와 allowUrls를 켠다
    ],
    ignoreErrors: NETWORK_ERRORS,
    allowUrls: [window.location.origin], // 브라우저에 깐 확장 프로그램이 낸 오류는 빼고
    dataCollection: { userInfo: false }, // 인터넷 주소(IP)를 남기지 않게
    beforeSend(event) {
      reports += 1
      if (reports > MAX_REPORTS) return null

      // 누구인지 짐작할 만한 것은 지우고, 어느 화면과 어느 브라우저인지만 보낸다. 검색어가 있는 ? 뒤는 뺀다.
      delete event.user
      delete event.breadcrumbs
      event.request = {
        url: window.location.origin + window.location.pathname,
        headers: { 'User-Agent': navigator.userAgent },
      }
      return event
    },
  })
}

// 화면이 처리하긴 했지만 우리가 알아야 하는 오류를 보낸다.
export function reportError(error: unknown) {
  Sentry.captureException(error)
}
