// 모든 화면 아래에 붙는 안내
export function Footer() {
  return (
    <footer className="mt-12 space-y-1 text-sm text-[#6e6e73]">
      <p>학생이 만든 비공식 서비스예요. 숙명여자대학교가 운영하지 않아요.</p>
      <p>지금 보이는 과목과 여석은 모두 가짜 예시예요.</p>
      <p>약학대학은 수강신청 규칙이 달라서 첫 버전에서는 지원하지 않아요.</p>
      <p>
        화면에 오류가 나면 고치려고 오류 내용, 보던 화면, 브라우저 종류를 Sentry라는 서비스로 보내요. 누구인지 알 수 있는
        정보는 넣지 않아요.
      </p>
      <nav aria-label="도움말" className="flex gap-5 pt-1">
        <a href="/notices" className="inline-flex h-11 items-center font-medium text-[#1d1d1f] underline underline-offset-4">
          공지
        </a>
        <a href="/inquiries" className="inline-flex h-11 items-center font-medium text-[#1d1d1f] underline underline-offset-4">
          문의하기
        </a>
        <a href="/privacy" className="inline-flex h-11 items-center font-medium text-[#1d1d1f] underline underline-offset-4">
          개인정보 안내
        </a>
      </nav>
    </footer>
  )
}
