import type { Course } from '../types/course'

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
      className={`grid size-11 cursor-pointer place-items-center rounded-full outline-none hover:bg-[#f5f5f7] focus-visible:ring-2 focus-visible:ring-[#1d1d1f] disabled:cursor-default disabled:opacity-40 ${
        isFavorite ? 'text-[#e30000]' : 'text-[#6e6e73]'
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-6"
        fill={isFavorite ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      >
        <path d="M12 20.5s-8-4.9-8-11A4.5 4.5 0 0 1 12 6.7a4.5 4.5 0 0 1 8 2.8c0 6.1-8 11-8 11Z" />
      </svg>
    </button>
  )
}
