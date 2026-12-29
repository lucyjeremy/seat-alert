import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { fetchAdminNotices, removeNotice, saveNotice } from '../api/admin'
import type { Announcement } from '../api/notices'
import { ADMIN_QUERY } from '../lib/adminQuery'
import { formatCheckedAt } from '../lib/formatCheckedAt'
import { NoticeEditor } from './NoticeEditor'
import { RetryMessage } from './RetryMessage'

const queryKey = ['admin', 'notices']
const LINK_BUTTON = 'h-11 cursor-pointer text-sm font-medium underline underline-offset-4 disabled:cursor-default disabled:opacity-40'

// 관리자 화면의 공지 목록과 글쓰기
export function AdminNotices() {
  const { data: notices, isError, isFetching, refetch } = useQuery({ queryKey, queryFn: fetchAdminNotices, ...ADMIN_QUERY })
  // undefined: 안 쓰는 중, null: 새 공지를 쓰는 중, 공지: 그 공지를 고치는 중
  const [editing, setEditing] = useState<Announcement | null>()

  return (
    <section className="mt-4 rounded-2xl bg-white p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">공지</h2>
        {editing === undefined && (
          <button type="button" onClick={() => setEditing(null)} className={LINK_BUTTON}>
            새로 쓰기
          </button>
        )}
      </div>
      {isError && <RetryMessage message="공지를 불러오지 못했어요." isFetching={isFetching} onRetry={() => refetch()} />}

      {editing !== undefined ? (
        <NoticeForm notice={editing} onClose={() => setEditing(undefined)} />
      ) : (
        <>
          {notices?.length === 0 && <p className="text-sm text-[#6e6e73]">아직 공지가 없어요.</p>}
          <ul className="divide-y divide-[#e8e8ed]">
            {notices?.map((notice) => (
              <li key={notice.id} className="py-3">
                <NoticeItem notice={notice} onEdit={() => setEditing(notice)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function NoticeItem({ notice, onEdit }: { notice: Announcement; onEdit: () => void }) {
  const queryClient = useQueryClient()
  const [isAsking, setIsAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => removeNotice(notice.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  })

  return (
    <>
      <p className="font-medium">{notice.title}</p>
      <div className="flex items-center gap-4">
        <span className="mr-auto text-sm text-[#6e6e73]">{formatCheckedAt(notice.createdAt)}</span>
        {isAsking ? (
          <>
            <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className={`${LINK_BUTTON} text-[#c40000]`}>
              정말 지우기
            </button>
            <button type="button" onClick={() => setIsAsking(false)} className={LINK_BUTTON}>
              그만두기
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onEdit} className={LINK_BUTTON}>
              고치기
            </button>
            <button type="button" onClick={() => setIsAsking(true)} className={LINK_BUTTON}>
              지우기
            </button>
          </>
        )}
      </div>
      {remove.error && (
        <p role="alert" className="text-sm text-[#b64400]">
          지우지 못했어요. 다시 눌러주세요.
        </p>
      )}
    </>
  )
}

function NoticeForm({ notice, onClose }: { notice: Announcement | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(notice?.title ?? '')
  const [content, setContent] = useState({ html: notice?.content ?? '', isEmpty: !notice })
  const save = useMutation({
    mutationFn: () => saveNotice(notice?.id ?? null, title.trim(), content.html),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey })
      onClose()
    },
  })

  return (
    <form
      className="mt-2"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <label htmlFor="notice-title" className="text-sm font-medium">
        제목
      </label>
      <input
        id="notice-title"
        type="text"
        maxLength={100}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        className="mt-1 mb-3 h-12 w-full rounded-xl bg-[#f5f5f7] px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
      />
      <NoticeEditor initialHtml={content.html} onChange={(html, isEmpty) => setContent({ html, isEmpty })} />
      <div className="mt-3 flex items-center gap-4">
        <button
          type="submit"
          disabled={save.isPending || title.trim() === '' || content.isEmpty}
          className="h-11 cursor-pointer rounded-full bg-[#1d1d1f] px-6 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-40"
        >
          {notice ? '고친 내용 올리기' : '공지 올리기'}
        </button>
        <button type="button" onClick={onClose} className={LINK_BUTTON}>
          그만두기
        </button>
      </div>
      <p className="mt-2 text-sm text-[#6e6e73]">올리면 1분 안에 모두에게 보여요.</p>
      {save.error && (
        <p role="alert" className="mt-2 text-sm text-[#b64400]">
          올리지 못했어요. 쓴 글은 그대로 있으니 다시 눌러주세요.
        </p>
      )}
    </form>
  )
}
