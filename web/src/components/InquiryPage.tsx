import { useQuery } from '@tanstack/react-query'
import { fetchMyInquiries, KIND_LABEL } from '../api/inquiries'
import type { MyInquiry } from '../api/inquiries'
import { formatCheckedAt } from '../lib/formatCheckedAt'
import { Footer } from './Footer'
import { InquiryForm } from './InquiryForm'
import { RetryMessage } from './RetryMessage'

// 문의를 보내고 답변을 보는 화면. 주소는 /inquiries
export function InquiryPage() {
  const { data: inquiries, isError, isFetching, refetch } = useQuery({
    queryKey: ['inquiries'],
    queryFn: fetchMyInquiries,
  })

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <a href="/" className="-ml-1 inline-flex h-11 items-center px-1 text-sm font-medium">
        ‹ 전체 과목
      </a>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">문의하기</h1>
      <p className="mt-2 text-[#6e6e73]">알림이 안 오거나 잘못 왔으면 알려주세요.</p>

      <main>
        <InquiryForm />

        {isError && (
          <RetryMessage message="보낸 문의를 불러오지 못했어요." isFetching={isFetching} onRetry={() => refetch()} />
        )}
        {inquiries && inquiries.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold">내가 보낸 문의</h2>
            <ul className="mt-3 space-y-4">
              {inquiries.map((inquiry) => (
                <li key={inquiry.id}>
                  <InquiryItem inquiry={inquiry} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <Footer />
    </div>
  )
}

function InquiryItem({ inquiry }: { inquiry: MyInquiry }) {
  return (
    <article className="rounded-2xl bg-white p-6">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <h3 className="font-semibold">{KIND_LABEL[inquiry.kind]}</h3>
        <time dateTime={inquiry.createdAt} className="shrink-0 text-[#6e6e73]">
          {formatCheckedAt(inquiry.createdAt)}
        </time>
      </div>
      <p className="mt-2 break-words whitespace-pre-wrap">{inquiry.content}</p>
      {inquiry.hasPhoto && (
        <img
          src={`/api/inquiries/${inquiry.id}/photo`}
          alt="문의에 붙인 사진"
          loading="lazy"
          className="mt-3 max-h-60 rounded-xl"
        />
      )}
      {inquiry.answer ? (
        <div className="mt-4 rounded-xl bg-[#f5f5f7] p-4">
          <p className="text-sm font-medium text-[#007a33]">답변이 왔어요</p>
          <p className="mt-1 break-words whitespace-pre-wrap">{inquiry.answer}</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#6e6e73]">답변을 기다리고 있어요</p>
      )}
    </article>
  )
}
