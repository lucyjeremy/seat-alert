import { useState } from 'react'
import { AREA_LABELS, countDetails, DETAIL_FILTERS } from '../lib/courseFilter'
import type { CourseFilter, FilterOptions } from '../lib/courseFilter'
import { Button } from './ui/Button'
import { Segmented } from './ui/Segmented'
import { Select } from './ui/Select'

type CourseSearchProps = {
  filter: CourseFilter
  options: FilterOptions
  onChange: (filter: CourseFilter) => void
}

export function CourseSearch({ filter, options, onChange }: CourseSearchProps) {
  const detailCount = countDetails(filter)
  const [isOpen, setIsOpen] = useState(detailCount > 0)
  const groups = [{ value: '', label: '전체' }, ...options.groups.map((name) => ({ value: name, label: name }))]
  const details = DETAIL_FILTERS.filter(({ key }) => options[key].length > 0)

  return (
    <form
      role="search"
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        // 폰에서 '검색'을 누르면 키보드를 내려서 결과가 보이게 한다.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      }}
    >
      <div className="flex flex-col gap-3 lg:flex-row">
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="과목명, 과목번호, 교수로 찾기"
          placeholder="과목명, 과목번호, 교수"
          value={filter.query}
          onChange={(event) => onChange({ ...filter, query: event.target.value })}
          className="h-12 min-w-0 rounded-xl bg-white px-4 text-base outline-none placeholder:text-sub focus-visible:ring-2 focus-visible:ring-ink lg:flex-1"
        />
        <Segmented
          label="교과구분"
          options={groups}
          value={filter.group}
          onChange={(group) => onChange({ ...filter, group, area: '' })}
        />
      </div>

      {/* 넓은 화면에서는 늘 펼쳐두고, 폰에서는 눌러야 나온다. */}
      <div className="grid grid-cols-2 gap-3 lg:flex">
        {options.areas.length > 0 && (
          <Select
            label={AREA_LABELS[filter.group]}
            options={options.areas}
            value={filter.area}
            onChange={(area) => onChange({ ...filter, area })}
            className="col-span-2 lg:flex-1"
          />
        )}
        {details.length > 0 && (
          <Button
            color="plain"
            size="small"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
            className="col-span-2 lg:hidden"
          >
            상세 조건{detailCount > 0 && ` ${detailCount}`} {isOpen ? '접기' : '펼치기'}
          </Button>
        )}
        {details.map(({ key, label }) => (
          <Select
            key={key}
            label={label}
            options={options[key]}
            value={filter[key]}
            onChange={(value) => onChange({ ...filter, [key]: value })}
            className={`${isOpen ? '' : 'max-lg:hidden'} lg:flex-1`}
          />
        ))}
      </div>
    </form>
  )
}
