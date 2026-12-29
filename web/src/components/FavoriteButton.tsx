import type { Course } from '../types/course'
import { HeartIcon } from './ui/icons'

type FavoriteButtonProps = {
  course: Course
  isFavorite: boolean
  disabled: boolean
  onToggle: () => void
}

export function FavoriteButton({ course, isFavorite, disabled, onToggle }: FavoriteButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-label={`${course.name} ${course.section}분반 찜`}
      disabled={disabled}
      onClick={onToggle}
      className={`grid size-11 cursor-pointer place-items-center rounded-full outline-none hover:bg-paper focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-default disabled:opacity-40 ${
        isFavorite ? 'text-[#e30000]' : 'text-sub'
      }`}
    >
      <HeartIcon filled={isFavorite} />
    </button>
  )
}
