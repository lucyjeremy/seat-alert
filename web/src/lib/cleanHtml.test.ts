import { expect, test } from 'vitest'
import { cleanHtml } from './cleanHtml'

test('공지에 쓰는 꾸밈은 그대로 둔다', () => {
  const html = '<h2>제목</h2><p><strong>굵게</strong> <em>기울임</em></p><ul><li><p>하나</p></li></ul>'
  expect(cleanHtml(html)).toBe(html)
})

test('링크는 새 창에서 연다', () => {
  expect(cleanHtml('<a href="https://example.com">링크</a>')).toBe(
    '<a href="https://example.com" target="_blank" rel="noreferrer">링크</a>',
  )
})

test.each([
  ['<script>alert(1)</script><p>글</p>', '<p>글</p>'],
  ['<img src="x" onerror="alert(1)"><p>글</p>', '<p>글</p>'],
  ['<p onclick="alert(1)" style="position:fixed">글</p>', '<p>글</p>'],
  ['<iframe src="https://example.com"></iframe><p>글</p>', '<p>글</p>'],
  ['<svg><script>alert(1)</script></svg><p>글</p>', '<p>글</p>'],
])('위험한 코드는 지운다: %s', (dirty, clean) => {
  expect(cleanHtml(dirty)).toBe(clean)
})

test('자바스크립트를 실행하는 링크는 주소를 지운다', () => {
  expect(cleanHtml('<a href="javascript:alert(1)">눌러</a>')).not.toContain('javascript')
  expect(cleanHtml('<a href=" JaVaScRiPt:alert(1)">눌러</a>')).not.toMatch(/javascript/i)
  expect(cleanHtml('<a href="data:text/html,<script>1</script>">눌러</a>')).not.toContain('data:')
})
