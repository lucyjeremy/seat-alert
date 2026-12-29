import { Footer } from './Footer'
import { Notice } from './Notice'

// 화면을 그리다 오류가 나면 하얀 화면 대신 보여준다.
export function CrashPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <Notice
        title="화면에 문제가 생겼어요"
        description="다시 불러와 주세요. 찜한 과목은 그대로 있어요."
        actionLabel="다시 불러오기"
        onAction={() => window.location.reload()}
      />
      <Footer />
    </main>
  )
}
