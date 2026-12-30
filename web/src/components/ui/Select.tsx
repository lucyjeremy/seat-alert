import { useId } from 'react'

type SelectProps = {
  label: string
  options: string[]
  value: string // 빈 글자면 전체
  onChange: (value: string) => void
  className?: string
}

// 이름표가 위에 붙은 고르기 칸. 고른 것이 있으면 테두리가 진해진다.
export function Select({ label, options, value, onChange, className = '' }: SelectProps) {
  const id = useId()
  return (
    <div className={`flex min-w-0 flex-col gap-1 text-sm ${className}`}>
      <label htmlFor={id} className="text-sub">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`h-11 w-full min-w-0 cursor-pointer rounded-xl bg-white px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ink ${
          value ? 'font-medium ring-1 ring-ink' : ''
        }`}
      >
        <option value="">전체</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  )
}
