import { useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { getSeatTicks } from '../lib/seatHistory'
import type { Opening, SeatPoint } from '../lib/seatHistory'

const WIDTH = 320
const HEIGHT = 180
const LEFT = 24
const RIGHT = 312
const TOP = 10
const BOTTOM = 156

const DAY_MS = 24 * 60 * 60_000
const DATE_TIME = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// 하루면 6시간마다, 일주일이면 하루마다 눈금을 찍는다.
function getTimeTicks(from: number, to: number): { time: number; label: string }[] {
  const isDay = to - from <= DAY_MS
  const ticks = []
  const date = new Date(from)
  date.setMinutes(0, 0, 0)
  while (date.getTime() <= to) {
    const isTick = isDay ? date.getHours() % 6 === 0 : date.getHours() === 0
    if (isTick && date.getTime() >= from) {
      const label = isDay ? `${date.getHours()}시` : `${date.getMonth() + 1}/${date.getDate()}`
      ticks.push({ time: date.getTime(), label })
    }
    date.setHours(date.getHours() + 1)
  }
  return ticks
}

type SeatChartProps = {
  points: SeatPoint[] // 적어도 하나는 있어야 한다
  openings: Opening[]
  from: number
  to: number // 마지막으로 여석을 확인한 시각
}

// 시간에 따라 여석이 몇이었는지 계단 모양으로 그린다. 여석은 바뀌기 전까지 그대로라서 비스듬한 선이면 틀린다.
export function SeatChart({ points, openings, from, to }: SeatChartProps) {
  const [selected, setSelected] = useState<number | null>(null) // 짚고 있는 시각

  const ticks = getSeatTicks(Math.max(...points.map((point) => point.seats)))
  const max = ticks[ticks.length - 1]
  const x = (time: number) => LEFT + ((time - from) / (to - from)) * (RIGHT - LEFT)
  const y = (seats: number) => BOTTOM - (seats / max) * (BOTTOM - TOP)

  const line = points
    .map((point, index) => (index === 0 ? `M${x(point.time)} ${y(point.seats)}` : `H${x(point.time)}V${y(point.seats)}`))
    .join('')
    .concat(`H${x(to)}`)
  const area = `${line}V${BOTTOM}H${x(points[0].time)}Z`

  const shownTime = Math.max(selected ?? to, points[0].time)
  const shownSeats = points.findLast((point) => point.time <= shownTime)!.seats

  function point(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (((event.clientX - box.left) / box.width) * WIDTH - LEFT) / (RIGHT - LEFT)
    setSelected(from + Math.min(Math.max(ratio, 0), 1) * (to - from))
  }

  // 왼쪽, 오른쪽 화살표로 여석이 바뀐 때를 하나씩 짚는다.
  function step(event: KeyboardEvent) {
    const next =
      event.key === 'ArrowLeft'
        ? (points.findLast((other) => other.time < shownTime)?.time ?? shownTime)
        : event.key === 'ArrowRight'
          ? (points.find((other) => other.time > shownTime)?.time ?? to)
          : null
    if (next === null) return
    event.preventDefault()
    setSelected(next)
  }

  return (
    <figure>
      <figcaption aria-live="polite" className="flex items-baseline justify-between text-sm">
        <span className="text-[#6e6e73]">{selected === null ? '마지막 확인' : DATE_TIME.format(shownTime)}</span>
        <span className="text-[#6e6e73]">
          여석 <span className="text-xl font-semibold text-[#1d1d1f]">{shownSeats}</span>
        </span>
      </figcaption>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`여석 변화 그래프. 자리가 ${openings.length}번 났어요. 화살표로 바뀐 때를 하나씩 볼 수 있어요.`}
        tabIndex={0}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => setSelected(null)}
        onKeyDown={step}
        onBlur={() => setSelected(null)}
        className="mt-2 w-full touch-pan-y rounded-lg outline-none select-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]"
      >
        {ticks.map((seats) => (
          <g key={seats}>
            <line x1={LEFT} x2={RIGHT} y1={y(seats)} y2={y(seats)} stroke="#e8e8ed" />
            <text x={LEFT - 7} y={y(seats) + 4} textAnchor="end" className="fill-[#6e6e73] text-[11px] tabular-nums">
              {seats}
            </text>
          </g>
        ))}
        {getTimeTicks(from, to).map((tick) => (
          <text
            key={tick.time}
            x={Math.min(Math.max(x(tick.time), LEFT + 8), RIGHT - 8)}
            y={BOTTOM + 17}
            textAnchor="middle"
            className="fill-[#6e6e73] text-[11px] tabular-nums"
          >
            {tick.label}
          </text>
        ))}

        <path d={area} className="fill-[#1d1d1f]/8" />
        <path d={line} fill="none" stroke="#1d1d1f" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {openings.map((opening) => (
          <circle
            key={opening.time}
            cx={x(opening.time)}
            cy={y(opening.seats)}
            r="4.5"
            fill="#007a33"
            stroke="#ffffff"
            strokeWidth="2"
          />
        ))}

        {selected !== null && (
          <g>
            <line x1={x(shownTime)} x2={x(shownTime)} y1={TOP} y2={BOTTOM} stroke="#86868b" />
            <circle cx={x(shownTime)} cy={y(shownSeats)} r="5" fill="#1d1d1f" stroke="#ffffff" strokeWidth="2" />
          </g>
        )}
      </svg>
    </figure>
  )
}
