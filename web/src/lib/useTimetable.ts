import { useState } from 'react'
import type { TimeSlot } from './schedule'

// 내가 듣는 수업 하나. days는 '월수'처럼 요일을 붙여 쓴다.
export type MyClass = { days: string; start: number; end: number }

const KEY = 'timetable'

function isMyClass(value: Partial<MyClass> | null): value is MyClass {
  return typeof value?.days === 'string' && typeof value.start === 'number' && typeof value.end === 'number'
}

function load(): MyClass[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isMyClass) : []
  } catch {
    return []
  }
}

export function toSlots(classes: MyClass[]): TimeSlot[] {
  return classes.flatMap(({ days, start, end }) => [...days].map((day) => ({ day, start, end })))
}

// 내 시간표. 이 기기에만 저장하고 서버로는 보내지 않는다.
export function useTimetable() {
  const [classes, setClasses] = useState(load)

  function change(next: MyClass[]) {
    setClasses(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // 저장이 막힌 브라우저에서도 지금 화면에서는 쓸 수 있다.
    }
  }

  return {
    classes,
    add: (myClass: MyClass) => change([...classes, myClass]),
    remove: (myClass: MyClass) => change(classes.filter((other) => other !== myClass)),
  }
}
