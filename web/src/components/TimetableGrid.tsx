import { DAYS, formatTime } from '../lib/schedule'
import { toSlots } from '../lib/useTimetable'
import type { MyClass } from '../lib/useTimetable'

const HOUR_HEIGHT = 36

// 넣은 수업을 한 주 시간표로 그려서 보여준다. 같은 내용이 옆의 목록에도 있어서 화면 읽기에서는 건너뛴다.
export function TimetableGrid({ classes }: { classes: MyClass[] }) {
  const slots = toSlots(classes)
  const days = DAYS.filter((day, index) => index < 5 || slots.some((slot) => slot.day === day))

  // 9시부터 18시까지는 늘 보여주고, 그 밖의 수업이 있으면 늘린다.
  const from = Math.min(9, ...slots.map((slot) => Math.floor(slot.start / 60)))
  const to = Math.max(18, ...slots.map((slot) => Math.ceil(slot.end / 60)))
  const hours = Array.from({ length: to - from }, (_, index) => from + index)

  return (
    <div aria-hidden="true" className="text-xs text-[#6e6e73]">
      <div className="flex pl-6">
        {days.map((day) => (
          <p key={day} className="flex-1 pb-2 text-center">
            {day}
          </p>
        ))}
      </div>
      <div className="flex">
        <div className="w-6 shrink-0">
          {hours.map((hour) => (
            <p key={hour} style={{ height: HOUR_HEIGHT }} className="-translate-y-2 tabular-nums">
              {hour}
            </p>
          ))}
        </div>
        <div className="relative flex flex-1 divide-x divide-[#e8e8ed] border-b border-[#e8e8ed]">
          <div className="absolute inset-0 divide-y divide-[#e8e8ed] border-t border-[#e8e8ed]">
            {hours.map((hour) => (
              <div key={hour} style={{ height: HOUR_HEIGHT }} />
            ))}
          </div>
          {days.map((day) => (
            <div key={day} className="relative flex-1">
              {slots
                .filter((slot) => slot.day === day)
                .map((slot) => (
                  <p
                    key={slot.start}
                    style={{
                      top: ((slot.start - from * 60) / 60) * HOUR_HEIGHT,
                      height: ((slot.end - slot.start) / 60) * HOUR_HEIGHT,
                    }}
                    className="absolute inset-x-0.5 overflow-hidden rounded-md bg-[#1d1d1f] px-1 py-0.5 text-white tabular-nums"
                  >
                    {formatTime(slot.start)}
                  </p>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
