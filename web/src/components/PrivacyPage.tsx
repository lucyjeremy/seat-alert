import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { forgetDevice } from '../api/device'
import { turnOffAlerts } from '../lib/pushAlerts'
import { Footer } from './Footer'

const BUTTON =
  'h-12 cursor-pointer rounded-xl px-6 font-medium outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f] focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-60'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 rounded-2xl bg-white p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-3 space-y-2 text-[#424245]">{children}</div>
    </section>
  )
}

function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5">{children}</ul>
}

// 무엇을 저장하는지 알려주고, 모두 지울 수 있게 하는 화면. 주소는 /privacy
// 저장하는 것이 바뀌면 이 글도 같이 고쳐야 한다.
export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <a href="/" className="-ml-1 inline-flex h-11 items-center px-1 text-sm font-medium">
        ‹ 전체 과목
      </a>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">개인정보 안내</h1>
      <p className="mt-2 text-[#6e6e73]">이름, 학번, 학교 비밀번호는 받지 않아요. 그래서 누구인지는 저희도 몰라요.</p>

      <main className="mt-6">
        <Section title="저장하는 것">
          <List>
            <li>기기 번호: 로그인 대신 쓰는 무작위 번호예요. 브라우저의 쿠키에 1년 동안 남아요.</li>
            <li>고른 학년과 찜한 과목</li>
            <li>알림을 보낼 주소: 알림을 켰을 때만 저장해요. 구글이나 애플이 만들어 준 주소예요.</li>
            <li>문의: 쓴 글과 붙인 사진, 쓰는 브라우저의 이름이에요. 사진에 든 찍은 장소는 보내기 전에 지워요.</li>
          </List>
          <p>‘빈 시간 찾기’에 넣은 시간표는 이 기기에만 있고 서버로 보내지 않아요.</p>
        </Section>

        <Section title="어디에 쓰나요">
          <p>찜한 과목에 자리가 났을 때 알려주고, 문의에 답하는 데만 써요. 광고에 쓰거나 팔지 않아요.</p>
        </Section>

        <Section title="거쳐 가는 회사">
          <List>
            <li>Microsoft Azure: 서버와 저장한 자료가 홍콩에 있어요.</li>
            <li>Vercel: 화면을 보여주고 서버까지 이어줘요.</li>
            <li>구글, 애플, 모질라, Microsoft: 알림을 폰이나 브라우저까지 전해줘요. 내용은 잠가서 보내요.</li>
            <li>
              Sentry(미국): 화면에 오류가 났을 때 오류 내용, 보던 화면, 브라우저 종류만 보내요. 인터넷 주소와 위치는 저장하지
              않게 해뒀어요.
            </li>
          </List>
        </Section>

        <Section title="언제까지 갖고 있나요">
          <p>아래 버튼으로 지울 때까지 갖고 있어요. 서비스를 그만두면 모두 지워요.</p>
          <ForgetMe />
        </Section>

        <p className="mt-4 text-sm text-[#6e6e73]">
          궁금한 점은{' '}
          <a href="/inquiries" className="underline underline-offset-4">
            문의하기
          </a>
          로 물어봐 주세요.
        </p>
      </main>

      <Footer />
    </div>
  )
}

function ForgetMe() {
  const queryClient = useQueryClient()
  const [isAsking, setIsAsking] = useState(false)
  const forget = useMutation({
    mutationFn: async () => {
      if ('serviceWorker' in navigator) await turnOffAlerts()
      await forgetDevice()
      localStorage.clear() // 이 기기에만 있던 시간표
      queryClient.clear()
    },
  })

  if (forget.isSuccess) {
    return (
      <p role="status" className="pt-2 font-medium text-[#007a33]">
        모두 지웠어요.
      </p>
    )
  }

  return (
    <div className="pt-2">
      {isAsking ? (
        <>
          <p className="font-medium text-[#1d1d1f]">
            찜, 학년, 알림 주소, 문의, 시간표가 모두 사라지고 되돌릴 수 없어요. 지울까요?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={forget.isPending}
              onClick={() => forget.mutate()}
              className={`${BUTTON} bg-[#c40000] text-white`}
            >
              {forget.isPending ? '지우는 중' : '지우기'}
            </button>
            <button type="button" onClick={() => setIsAsking(false)} className={`${BUTTON} bg-[#f5f5f7]`}>
              그만두기
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setIsAsking(true)} className={`${BUTTON} bg-[#f5f5f7]`}>
          내 정보 모두 지우기
        </button>
      )}
      {forget.error && (
        <p role="alert" className="mt-3 text-sm text-[#b64400]">
          지우지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.
        </p>
      )}
    </div>
  )
}
