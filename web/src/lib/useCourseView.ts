import { useState } from 'react'

export type CourseView = 'cards' | 'table'

const KEY = 'course-view'

// 고른 적이 없으면 넓은 화면은 표로, 폰은 카드로 보여준다.
function readView(): CourseView {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'cards' || saved === 'table') return saved
  } catch {
    // 저장소를 막아둔 브라우저에서는 매번 처음처럼 고른다.
  }
  return window.matchMedia?.('(min-width: 1024px)').matches ? 'table' : 'cards'
}

// 과목을 카드로 볼지 표로 볼지. 고른 것은 이 기기에만 남는다.
export function useCourseView() {
  const [view, setView] = useState(readView)

  function change(next: CourseView) {
    setView(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // 저장하지 못해도 지금 화면은 바뀐다.
    }
  }

  return [view, change] as const
}
