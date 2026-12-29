import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addFavorite, fetchFavorites, removeFavorite } from '../api/favorites'

const KEY = ['favorites']

type Change = {
  courseIds: number[]
  favorite: boolean // true면 찜하기, false면 찜 풀기
}

function apply(current: number[], { courseIds, favorite }: Change): number[] {
  const others = current.filter((id) => !courseIds.includes(id))
  return favorite ? [...others, ...courseIds] : others
}

export function useFavorites() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: KEY, queryFn: fetchFavorites })

  const mutation = useMutation({
    mutationKey: KEY,
    // 빠르게 눌렀다 풀어도 누른 순서대로 하나씩 보낸다.
    scope: { id: 'favorites' },
    mutationFn: ({ courseIds, favorite }: Change) =>
      Promise.all(courseIds.map((id) => (favorite ? addFavorite(id) : removeFavorite(id)))),

    // 답을 기다리지 않고 화면부터 바꾼다.
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: KEY })
      const before = queryClient.getQueryData<number[]>(KEY) ?? []
      queryClient.setQueryData<number[]>(KEY, apply(before, change))
      return { changedIds: change.courseIds.filter((id) => before.includes(id) !== change.favorite) }
    },

    // 저장에 실패하면 방금 바꾼 것만 되돌린다. 안 된 찜을 된 것처럼 보여주면 알림을 놓친다.
    onError: (_error, change, context) => {
      if (!context) return
      queryClient.setQueryData<number[]>(KEY, (current = []) =>
        apply(current, { courseIds: context.changedIds, favorite: !change.favorite }),
      )
    },

    // 마지막 요청까지 끝나면 서버에 저장된 찜과 다시 맞춘다.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: KEY }) === 1) queryClient.invalidateQueries({ queryKey: KEY })
    },
  })

  return {
    favoriteIds: query.data, // 아직 못 받았으면 undefined
    isPending: query.isPending,
    isLoadFailed: query.isError,
    isFetching: query.isFetching,
    reload: query.refetch,
    change: mutation.mutate,
    isSaveFailed: mutation.isError,
    clearSaveError: mutation.reset,
  }
}

export type Favorites = ReturnType<typeof useFavorites>
