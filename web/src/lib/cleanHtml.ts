import DOMPurify from 'dompurify'

// 공지에 쓰는 것만 남긴다. 관리자 열쇠가 새더라도 학생 화면에서 몰래 코드가 돌지 못하게 한다.
const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'u', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'hr', 'a']

const purifier = DOMPurify()

// 링크는 새 창에서 열고, 열린 쪽이 우리 화면을 건드리지 못하게 한다.
purifier.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName !== 'A') return
  node.setAttribute('target', '_blank')
  node.setAttribute('rel', 'noreferrer')
})

export function cleanHtml(html: string): string {
  return purifier.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR: ['href'], ALLOWED_URI_REGEXP: /^https?:\/\//i })
}
