import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { answerInquiry, fetchInquiries, fetchInquiryPhoto, setAlertsMe } from '../api/admin'
import type { AdminInquiry } from '../api/admin'
import { KIND_LABEL } from '../api/inquiries'
import { ADMIN_QUERY } from '../lib/adminQuery'
import { formatCheckedAt } from '../lib/formatCheckedAt'
import { RetryMessage } from './RetryMessage'

const queryKey = ['admin', 'inquiries']

// 관리자 화면의 문의 목록. 여기서 바로 답변한다.
export function AdminInquiries() {
  const queryClient = useQueryClient()
  const { data, isError, isFetching, refetch } = useQuery({ queryKey, queryFn: fetchInquiries, ...ADMIN_QUERY })
  const alertsMe = useMutation({
    mutationFn: setAlertsMe,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  return (
    <section className="mt-4 rounded-2xl bg-white p-6">
      <h2 className="text-lg font-semibold">
        문의{data && data.waiting > 0 && <span className="text-[#b64400]"> 답변 기다림 {data.waiting}</span>}
      </h2>
      {isError && (
        <RetryMessage message="문의를 불러오지 못했어요." isFetching={isFetching} onRetry={() => refetch()} />
      )}
      {data && (
        <>
          <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={data.alertsMe}
              disabled={alertsMe.isPending}
              onChange={(event) => alertsMe.mutate(event.target.checked)}
              className="size-5 accent-[#1d1d1f]"
            />
            새 문의가 오면 이 기기로 알림 받기 (첫 화면에서 알림을 켜둬야 와요)
          </label>
          {data.inquiries.length === 0 && <p className="mt-2 text-sm text-[#6e6e73]">아직 문의가 없어요.</p>}
          <ul className="divide-y divide-[#e8e8ed]">
            {data.inquiries.map((inquiry) => (
              <li key={inquiry.id} className="py-5">
                <Item inquiry={inquiry} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Item({ inquiry }: { inquiry: AdminInquiry }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(inquiry.answer ?? '')
  const answer = useMutation({
    mutationFn: () => answerInquiry(inquiry.id, text.trim()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })
  const fieldId = `answer-${inquiry.id}`

  return (
    <article>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <h3 className="font-semibold">{KIND_LABEL[inquiry.kind]}</h3>
        <time dateTime={inquiry.createdAt} className="shrink-0 text-[#6e6e73]">
          {formatCheckedAt(inquiry.createdAt)}
        </time>
      </div>
      <p className="mt-2 break-words whitespace-pre-wrap">{inquiry.content}</p>
      {inquiry.hasPhoto && <Photo id={inquiry.id} />}
      <p className="mt-2 text-sm break-words text-[#6e6e73]">
        지금 이 기기는 알림 {inquiry.alertsOn ? '켜짐' : '꺼짐'}, {inquiry.grade ? `${inquiry.grade}학년` : '학년 안 고름'}
        , 찜 {inquiry.favorites}개
        {inquiry.browser && (
          <>
            <br />
            {inquiry.browser}
          </>
        )}
      </p>

      <form
        className="mt-3"
        onSubmit={(event) => {
          event.preventDefault()
          answer.mutate()
        }}
      >
        <label htmlFor={fieldId} className="text-sm font-medium">
          {inquiry.answer ? '보낸 답변' : '답변'}
        </label>
        <textarea
          id={fieldId}
          rows={2}
          maxLength={1000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="mt-1 w-full resize-y rounded-xl bg-[#f5f5f7] p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
        />
        <button
          type="submit"
          disabled={answer.isPending || text.trim() === '' || text.trim() === inquiry.answer}
          className="mt-2 h-11 cursor-pointer rounded-full bg-[#1d1d1f] px-5 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-40"
        >
          {inquiry.answer ? '고쳐서 다시 보내기' : '답변 보내기'}
        </button>
        {answer.data && (
          <p role="status" className="mt-2 text-sm text-[#6e6e73]">
            {answer.data.notified ? '답변했고 알림도 보냈어요.' : '답변했어요. 알림을 켜지 않은 기기라 화면에서만 볼 수 있어요.'}
          </p>
        )}
        {answer.error && (
          <p role="alert" className="mt-2 text-sm text-[#b64400]">
            답변을 보내지 못했어요. 다시 눌러주세요.
          </p>
        )}
      </form>
    </article>
  )
}

// 관리자 출입증이 있어야 받을 수 있는 사진이라 <img>로 바로 못 연다. 눌렀을 때 받아서 보여준다.
function Photo({ id }: { id: number }) {
  const [url, setUrl] = useState<string>()
  const load = useMutation({
    mutationFn: () => fetchInquiryPhoto(id),
    onSuccess: (blob) => setUrl(URL.createObjectURL(blob)),
  })
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  if (url) return <img src={url} alt="문의에 붙인 사진" className="mt-3 max-h-96 rounded-xl" />
  return (
    <button
      type="button"
      disabled={load.isPending}
      onClick={() => load.mutate()}
      className="mt-1 h-11 cursor-pointer text-sm font-medium underline underline-offset-4"
    >
      {load.isError ? '사진을 못 불러왔어요. 다시 누르기' : '사진 보기'}
    </button>
  )
}
