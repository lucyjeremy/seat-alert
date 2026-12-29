// 화면 맨 위의 '뒤로' 링크
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="-ml-1 inline-flex h-11 items-center px-1 text-sm font-medium">
      ‹ {children}
    </a>
  )
}
