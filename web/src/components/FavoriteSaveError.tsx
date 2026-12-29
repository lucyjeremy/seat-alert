import type { Favorites } from '../lib/useFavorites'

// 찜을 저장하지 못했을 때 화면 아래에 뜨는 안내
export function FavoriteSaveError({ favorites }: { favorites: Favorites }) {
  if (!favorites.isSaveFailed) return null

  return (
    <div
      role="alert"
      className="fixed inset-x-5 bottom-5 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#1d1d1f] py-2 pr-2 pl-5 text-sm text-white"
    >
      <p>찜을 바꾸지 못했어요. 다시 눌러주세요.</p>
      <button
        type="button"
        onClick={favorites.clearSaveError}
        className="h-11 shrink-0 cursor-pointer rounded-xl px-4 font-medium"
      >
        닫기
      </button>
    </div>
  )
}
