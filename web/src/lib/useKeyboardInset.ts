import { useEffect, useState } from 'react'

// 폰에서 키보드가 올라와 화면 아래가 얼마나 가려졌는지 알려준다. 키보드가 없으면 0이다.
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport // 키보드를 뺀, 진짜로 보이는 부분
    if (!viewport) return

    function update() {
      setInset(Math.max(0, Math.round(window.innerHeight - viewport!.height - viewport!.offsetTop)))
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
    }
  }, [])

  return inset
}
