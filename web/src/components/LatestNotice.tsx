import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchNotices } from '../api/notices'

const SHOW_MS = 14 * 24 * 60 * 60_000

// 첫 화면 위에 새 공지의 제목만 한 줄로 보여준다. 2주가 지나면 사라진다.
// 공지를 못 받아도 여석을 보는 데는 상관없으니 조용히 넘어간다.
export function LatestNotice() {
  const { data: notices } = useQuery({ queryKey: ['notices'], queryFn: fetchNotices })
  const [now] = useState(() => Date.now())
  const latest = notices?.[0]
  if (!latest || now - Date.parse(latest.createdAt) > SHOW_MS) return null

  return (
    <a
      href="/notices"
      className="mt-6 flex items-center gap-3 rounded-2xl bg-white px-6 py-4 outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
    >
      <span className="shrink-0 text-sm text-[#6e6e73]">공지</span>
      <span className="truncate font-medium">{latest.title}</span>
      <span aria-hidden="true" className="ml-auto text-[#86868b]">
        ›
      </span>
    </a>
  )
}
