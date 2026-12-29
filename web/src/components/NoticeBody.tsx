import { useMemo } from 'react'
import { cleanHtml } from '../lib/cleanHtml'

// 공지 내용. 위험한 코드를 걸러낸 다음에만 그린다.
export function NoticeBody({ html }: { html: string }) {
  const clean = useMemo(() => cleanHtml(html), [html])
  return <div className="notice-body" dangerouslySetInnerHTML={{ __html: clean }} />
}
