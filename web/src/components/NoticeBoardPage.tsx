import { useQuery } from '@tanstack/react-query'
import { fetchNotices } from '../api/notices'
import { formatCheckedAt } from '../lib/formatCheckedAt'
import { Footer } from './Footer'
import { Notice } from './Notice'
import { NoticeBody } from './NoticeBody'

// 공지를 모아 보는 화면. 주소는 /notices
export function NoticeBoardPage() {
  const { data: notices, isError, refetch } = useQuery({ queryKey: ['notices'], queryFn: fetchNotices })

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <a href="/" className="-ml-1 inline-flex h-11 items-center px-1 text-sm font-medium">
        ‹ 전체 과목
      </a>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">공지</h1>

      <main className="mt-6 space-y-4">
        {!notices && !isError && <div role="status" aria-label="공지를 불러오는 중이에요" className="h-40 rounded-2xl bg-white" />}
        {!notices && isError && (
          <Notice
            title="공지를 불러오지 못했어요"
            description="인터넷 연결을 확인하고 다시 불러와 주세요."
            actionLabel="다시 불러오기"
            onAction={() => refetch()}
          />
        )}
        {notices?.length === 0 && <p className="rounded-2xl bg-white px-6 py-16 text-center">아직 공지가 없어요.</p>}
        {notices?.map((notice) => (
          <article key={notice.id} className="rounded-2xl bg-white p-6">
            <h2 className="text-xl font-semibold tracking-tight">{notice.title}</h2>
            <p className="mt-1 text-sm text-[#6e6e73]">
              <time dateTime={notice.createdAt}>{formatCheckedAt(notice.createdAt)}</time>
              {notice.updatedAt !== notice.createdAt && ' · 고침'}
            </p>
            <div className="mt-4">
              <NoticeBody html={notice.content} />
            </div>
          </article>
        ))}
      </main>

      <Footer />
    </div>
  )
}
