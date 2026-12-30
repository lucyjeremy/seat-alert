import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addFavorite, fetchFavorites, removeFavorite } from '../api/favorites'
import { SEATS_KEY } from './liveSeats'

const KEY = ['favorites']

// 찜하면 서버가 곧 여석을 확인한다. Vercel이 5초 동안 옛날 답을 갖고 있어서 그 뒤에 받는다.
const SEATS_READY_MS = 6_000
let seatsTimer: ReturnType<typeof setTimeout> | undefined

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
  const query = useQuery({ queryKey: KEY, queryFn: fetchFavorites })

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

    // 여석을 바로 받는 연결이 없을 때도 1분을 기다리지 않고 방금 찜한 과목의 여석을 보여준다. 여러 개를 이어서 찜하면 마지막에 한 번만 받는다.
    onSuccess: (_data, change) => {
      if (!change.favorite) return
      clearTimeout(seatsTimer)
      seatsTimer = setTimeout(() => queryClient.invalidateQueries({ queryKey: SEATS_KEY }), SEATS_READY_MS)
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
