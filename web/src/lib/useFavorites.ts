import { useMutation, useQueryClient } from '@tanstack/react-query'
import { addFavorite, fetchFavorites, removeFavorite } from '../api/favorites'
import { REFRESH_MS, useRefreshingQuery } from './useRefreshingQuery'

const KEY = ['favorites']

// 과목마다 마지막으로 보낸 요청
const lastRequests = new Map<number, Promise<void>>()

// 같은 과목을 빠르게 눌렀다 풀면 누른 순서대로 보내고, 다른 과목은 기다리지 않고 바로 보낸다.
// 모두 한 줄로 세우면, 차례를 기다리던 찜은 화면을 떠날 때 보내지도 못하고 사라진다.
function send(courseId: number, favorite: boolean): Promise<void> {
  const save = () => (favorite ? addFavorite(courseId) : removeFavorite(courseId))
  const previous = lastRequests.get(courseId)
  const request = previous ? previous.then(save, save) : save()
  lastRequests.set(courseId, request)
  return request
}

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
  // 찜은 이 기기에서만 바뀌니 한 번 받으면 다시 묻지 않는다. 못 받았으면 받을 때까지 1초마다 해본다.
  const query = useRefreshingQuery({
    queryKey: KEY,
    queryFn: fetchFavorites,
    refetchInterval: ({ state }) => (state.data ? false : REFRESH_MS),
  })

  const mutation = useMutation({
    mutationKey: KEY,
    mutationFn: ({ courseIds, favorite }: Change) => Promise.all(courseIds.map((id) => send(id, favorite))),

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
    isPending: !query.data && !query.isError,
    isLoadFailed: query.isError,
    reload: query.refetch,
    change: mutation.mutate,
    isSaveFailed: mutation.isError,
    clearSaveError: mutation.reset,
  }
}

export type Favorites = ReturnType<typeof useFavorites>
