import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFakeHistory } from './devSeats'

// 자리 기록이 쌓이기를 일주일 기다리지 않게, 가짜 기록을 만드는 개발용 버튼
export function DevHistoryButton({ courseId }: { courseId: number }) {
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: () => createFakeHistory(courseId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['seat-history', courseId] }),
  })

  return (
    <button
      type="button"
      disabled={create.isPending}
      onClick={() => create.mutate()}
      className="mt-3 h-11 w-full cursor-pointer rounded-xl border border-dashed border-[#86868b] text-sm font-medium"
    >
      {create.isError ? '가짜 기록을 만들지 못했어요' : '개발용: 이 과목의 기록을 가짜로 바꾸기'}
    </button>
  )
}
