import { useState } from 'react'
import type { FormEvent } from 'react'
import { DAYS, formatTime, overlaps, parseTime } from '../lib/schedule'
import { toSlots } from '../lib/useTimetable'
import type { MyClass } from '../lib/useTimetable'

const FIELD =
  'mt-1 h-12 w-full rounded-xl bg-[#f5f5f7] px-3 text-base tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]'

type TimetableFormProps = {
  classes: MyClass[]
  onAdd: (myClass: MyClass) => void
}

// 요일과 시간을 골라 내 수업을 하나씩 넣는다.
export function TimetableForm({ classes, onAdd }: TimetableFormProps) {
  const [days, setDays] = useState<string[]>([])
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:15')
  const [error, setError] = useState('')

  function toggleDay(day: string) {
    setDays(days.includes(day) ? days.filter((other) => other !== day) : [...days, day])
    setError('')
  }

  // 시작을 바꾸면 수업 길이는 그대로 두고 끝나는 시간도 같이 옮긴다.
  function changeStart(next: string) {
    if (next && start && end) {
      const moved = parseTime(end) + parseTime(next) - parseTime(start)
      if (moved > parseTime(next) && moved < 24 * 60) setEnd(formatTime(moved))
    }
    setStart(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (days.length === 0) return setError('요일을 골라주세요.')
    if (!start || !end || parseTime(start) >= parseTime(end)) {
      return setError('끝나는 시간이 시작하는 시간보다 늦어야 해요.')
    }

    const myClass = {
      days: DAYS.filter((day) => days.includes(day)).join(''),
      start: parseTime(start),
      end: parseTime(end),
    }
    const isTaken = toSlots([myClass]).some((slot) => toSlots(classes).some((mine) => overlaps(slot, mine)))
    if (isTaken) return setError('이미 넣은 수업과 시간이 겹쳐요.')

    onAdd(myClass)
    setDays([])
    setError('')
  }

  return (
    <form onSubmit={submit}>
      <div role="group" aria-label="요일" className="flex gap-1.5">
        {DAYS.slice(0, 6).map((day) => {
          const selected = days.includes(day)
          return (
            <button
              key={day}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleDay(day)}
              className={`h-11 flex-1 cursor-pointer rounded-xl font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 ${
                selected ? 'bg-[#1d1d1f] text-white' : 'bg-[#f5f5f7]'
              }`}
            >
              {day}
            </button>
          )
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <label>
          시작
          <input type="time" step={300} value={start} onChange={(event) => changeStart(event.target.value)} className={FIELD} />
        </label>
        <label>
          끝
          <input type="time" step={300} value={end} onChange={(event) => setEnd(event.target.value)} className={FIELD} />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-[#b64400]">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="mt-4 h-12 w-full cursor-pointer rounded-xl bg-[#1d1d1f] font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2"
      >
        수업 넣기
      </button>
    </form>
  )
}
