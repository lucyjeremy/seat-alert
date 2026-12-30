type SegmentedProps<Value extends string> = {
  label: string // 화면을 읽어주는 기능이 말하는 이름
  options: { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
  className?: string
}

// 나란히 놓인 것 중에 하나를 고르는 버튼
export function Segmented<Value extends string>({ label, options, value, onChange, className = '' }: SegmentedProps<Value>) {
  return (
    <div role="group" aria-label={label} className={`flex gap-1 rounded-xl bg-line p-1 ${className}`}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`h-10 flex-1 cursor-pointer rounded-lg px-2 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ink sm:px-4 ${
              selected ? 'bg-white text-ink' : 'text-[#5f5f64] hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
