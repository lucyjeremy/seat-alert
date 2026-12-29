import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { login, WrongKeyError } from '../api/admin'

type AdminLoginProps = {
  onLogin: () => void
}

export function AdminLogin({ onLogin }: AdminLoginProps) {
  const [key, setKey] = useState('')
  const enter = useMutation({ mutationFn: () => login(key.trim()), onSuccess: onLogin })

  return (
    <form
      className="mt-6 rounded-2xl bg-white p-6"
      onSubmit={(event) => {
        event.preventDefault()
        enter.mutate()
      }}
    >
      {/* 비밀번호 저장 기능이 어느 화면의 열쇠인지 알아보게 하는 칸. 화면에는 안 보인다. */}
      <input type="text" name="username" autoComplete="username" value="여석 알림 관리자" readOnly hidden />
      <label htmlFor="admin-key" className="font-semibold">
        관리자 열쇠
      </label>
      <input
        id="admin-key"
        type="password"
        autoComplete="current-password"
        required
        value={key}
        onChange={(event) => setKey(event.target.value)}
        className="mt-3 h-12 w-full rounded-xl bg-[#f5f5f7] px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
      />
      <button
        type="submit"
        disabled={enter.isPending}
        className="mt-3 h-12 w-full cursor-pointer rounded-xl bg-[#1d1d1f] px-6 font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60"
      >
        {enter.isPending ? '확인하는 중' : '로그인'}
      </button>
      {enter.error && (
        <p role="alert" className="mt-3 text-sm text-[#b64400]">
          {enter.error instanceof WrongKeyError
            ? '열쇠가 맞지 않아요.'
            : '로그인하지 못했어요. 잠시 뒤에 다시 해주세요.'}
        </p>
      )}
      <p className="mt-4 text-sm text-[#6e6e73]">이 브라우저에서 2주 동안 로그인이 유지돼요.</p>
    </form>
  )
}
