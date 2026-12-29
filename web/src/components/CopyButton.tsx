import { useEffect, useState } from 'react'
import { Button } from './ui/Button'

// 누르면 글자를 복사하고, 됐는지 2초 동안 버튼에 보여준다.
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)

  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(null), 2000)
    return () => clearTimeout(timer)
  }, [result])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }

  return (
    <Button color="soft" size="small" onClick={copy} className="shrink-0">
      <span aria-live="polite">
        {result === 'copied' && '복사했어요'}
        {result === 'failed' && '복사하지 못했어요'}
        {!result && label}
      </span>
    </Button>
  )
}
