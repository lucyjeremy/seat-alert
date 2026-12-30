import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { makeGate } from '../test/gate'
import { Notice } from './Notice'

test('다시 불러오는 동안 버튼에 불러오는 중이라고 나온다', async () => {
  const answer = makeGate()
  render(<Notice title="못 받았어요" description="" actionLabel="다시 불러오기" onAction={() => answer.opened} />)

  await userEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
  expect(screen.getByRole('button', { name: '불러오는 중' })).toBeDisabled()
  await act(async () => answer.open())
  expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled()
})

test('기다릴 일이 없는 버튼은 글자가 그대로다', async () => {
  const onAction = vi.fn()
  render(<Notice title="없어요" description="" actionLabel="전체 과목 보기" onAction={onAction} />)

  await userEvent.click(screen.getByRole('button', { name: '전체 과목 보기' }))
  expect(onAction).toHaveBeenCalledOnce()
  expect(screen.getByRole('button', { name: '전체 과목 보기' })).toBeEnabled()
})
