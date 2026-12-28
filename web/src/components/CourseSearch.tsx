import type { CourseFilter } from '../lib/courseFilter'

type CourseSearchProps = {
  filter: CourseFilter
  categories: string[]
  onChange: (filter: CourseFilter) => void
}

export function CourseSearch({ filter, categories, onChange }: CourseSearchProps) {
  const options = [{ value: '', label: '전체' }, ...categories.map((name) => ({ value: name, label: name }))]

  return (
    <form
      role="search"
      className="flex flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault()
        // 폰에서 '검색'을 누르면 키보드를 내려서 결과가 보이게 한다.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      }}
    >
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="과목명이나 교수로 찾기"
        placeholder="과목명이나 교수"
        value={filter.query}
        onChange={(event) => onChange({ ...filter, query: event.target.value })}
        className="h-12 min-w-0 rounded-xl sm:flex-1 bg-white px-4 text-base outline-none placeholder:text-[#6e6e73] focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
      />

      <div role="group" aria-label="영역" className="flex gap-1 rounded-xl bg-[#e8e8ed] p-1">
        {options.map((option) => {
          const selected = filter.category === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...filter, category: option.value })}
              className={`h-10 flex-1 cursor-pointer rounded-lg px-5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] ${
                selected ? 'bg-white text-[#1d1d1f]' : 'text-[#5f5f64] hover:text-[#1d1d1f]'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </form>
  )
}
