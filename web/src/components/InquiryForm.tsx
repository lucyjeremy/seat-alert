import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { KIND_LABEL, sendInquiry, TooManyInquiriesError } from '../api/inquiries'
import type { InquiryKind } from '../api/inquiries'
import { MAX_PHOTO_MB, shrinkPhoto } from '../lib/shrinkPhoto'

const MAX_LENGTH = 1000

const HINT: Record<InquiryKind, string> = {
  NO_ALERT: '어느 과목이었는지, 몇 시쯤 자리가 났는지 적어주세요.',
  WRONG_ALERT: '어느 과목 알림이었는지, 무엇이 달랐는지 적어주세요.',
  OTHER: '불편한 점이나 바라는 점을 적어주세요.',
}

class BadPhotoError extends Error {}

function getErrorText(error: Error): string {
  if (error instanceof BadPhotoError) return error.message
  if (error instanceof TooManyInquiriesError) return '오늘은 더 보낼 수 없어요. 내일 다시 보내주세요.'
  return '보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.'
}

export function InquiryForm() {
  const queryClient = useQueryClient()
  const [kind, setKind] = useState<InquiryKind>('NO_ALERT')
  const [content, setContent] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)

  function clearPhoto() {
    setPhoto(null)
    if (photoInput.current) photoInput.current.value = ''
  }

  const send = useMutation({
    mutationFn: async () => {
      if (photo && photo.size > MAX_PHOTO_MB * 1024 * 1024) {
        throw new BadPhotoError(`사진은 ${MAX_PHOTO_MB}MB까지 붙일 수 있어요.`)
      }
      const small = photo && (await shrinkPhoto(photo).catch(() => {
        throw new BadPhotoError('이 사진은 열 수 없어요. 다른 사진을 골라주세요.')
      }))
      await sendInquiry(kind, content.trim(), small)
    },
    onSuccess: () => {
      setContent('')
      clearPhoto()
      return queryClient.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })

  return (
    <form
      className="mt-6 rounded-2xl bg-white p-6"
      onSubmit={(event) => {
        event.preventDefault()
        send.mutate()
      }}
    >
      <fieldset>
        <legend className="font-semibold">무슨 일인가요?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(KIND_LABEL) as InquiryKind[]).map((value) => (
            <label
              key={value}
              className="flex h-11 cursor-pointer items-center rounded-full bg-[#f5f5f7] px-5 text-sm font-medium has-checked:bg-[#1d1d1f] has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-[#1d1d1f] has-focus-visible:ring-offset-2"
            >
              <input
                type="radio"
                name="kind"
                value={value}
                checked={kind === value}
                onChange={() => setKind(value)}
                className="sr-only"
              />
              {KIND_LABEL[value]}
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="inquiry-content" className="mt-6 block font-semibold">
        내용
      </label>
      <textarea
        id="inquiry-content"
        required
        rows={5}
        maxLength={MAX_LENGTH}
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder={HINT[kind]}
        className="mt-3 w-full resize-y rounded-xl bg-[#f5f5f7] p-4 text-base outline-none placeholder:text-[#6e6e73] focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
      />
      <p className="mt-2 text-sm text-[#6e6e73]">이름, 학번, 비밀번호는 적지 마세요. 사진에 보이면 가리고 올려주세요.</p>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex h-11 cursor-pointer items-center rounded-full bg-[#f5f5f7] px-5 font-medium has-focus-visible:ring-2 has-focus-visible:ring-[#1d1d1f] has-focus-visible:ring-offset-2">
          <input
            ref={photoInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            className="sr-only"
          />
          {photo ? '사진 바꾸기' : '사진 붙이기'}
        </label>
        {photo ? (
          <>
            <span className="max-w-40 truncate">{photo.name}</span>
            <button type="button" onClick={clearPhoto} className="h-11 cursor-pointer underline underline-offset-4">
              빼기
            </button>
          </>
        ) : (
          <span className="text-[#6e6e73]">한 장, {MAX_PHOTO_MB}MB까지</span>
        )}
      </div>

      <button
        type="submit"
        disabled={send.isPending || content.trim() === ''}
        className="mt-6 h-12 w-full cursor-pointer rounded-xl bg-[#1d1d1f] font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-40"
      >
        {send.isPending ? '보내는 중' : '보내기'}
      </button>
      {send.isSuccess && (
        <p role="status" className="mt-3 text-sm text-[#007a33]">
          보냈어요. 답변은 이 화면에서 볼 수 있고, 알림을 켜뒀으면 알림으로도 알려드려요.
        </p>
      )}
      {send.error && (
        <p role="alert" className="mt-3 text-sm text-[#b64400]">
          {getErrorText(send.error)}
        </p>
      )}
    </form>
  )
}
