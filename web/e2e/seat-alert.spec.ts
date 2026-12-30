import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

// 서버의 개발용 주소를 부른다. 완성본 화면에서는 막혀 있어서 서버를 바로 부른다.
function callDev(request: APIRequestContext, method: string, path: string) {
  return request.fetch(`http://127.0.0.1:8081/api/dev${path}`, { method, failOnStatusCode: true })
}

// 여석은 저절로 확인하지 않게 꺼뒀다. 가짜 여석을 바꾸고 직접 확인시킨다.
async function changeSeats(request: APIRequestContext, courseId: number, seatsLeft: number) {
  await callDev(request, 'PUT', `/seats/${courseId}?seatsLeft=${seatsLeft}`)
  return (await callDev(request, 'POST', '/seats/check')).json()
}

async function findCourseId(request: APIRequestContext, name: string, section: string): Promise<number> {
  const courses: { id: number; name: string; section: string }[] = await (await request.get('/api/courses')).json()
  return courses.find((course) => course.name === name && course.section === section)!.id
}

function heart(page: Page, name: string, section: string) {
  return page.getByRole('button', { name: `${name} ${section}분반 찜` })
}

test.afterEach(async ({ request }) => {
  await callDev(request, 'PUT', '/seats/failing?value=false')
  await callDev(request, 'DELETE', '/clock')
})

test('찜하면 새로고침해도 남고, 다른 기기에는 안 보인다', async ({ page, browser }) => {
  await page.goto('/')
  // 서버의 답이 늦을 때, 누르자마자 다른 화면으로 가도 저장돼야 한다.
  await page.route(/\/api\/favorites\/\d+$/, async (route) => {
    const response = await route.fetch()
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.fulfill({ response }).catch(() => {}) // 이미 떠난 화면이면 답을 받을 곳이 없다
  })
  await heart(page, '바닷가 철학', '001').click()
  await page.getByRole('button', { name: /다른 분반 \d+개도 찜하기/ }).click()
  await page.goto('/?favorite=1')
  await expect(heart(page, '바닷가 철학', '001')).toHaveAttribute('aria-pressed', 'true')
  await expect(heart(page, '바닷가 철학', '002')).toHaveAttribute('aria-pressed', 'true')

  const otherPhone = await browser.newPage({ baseURL: 'http://127.0.0.1:5174' })
  await otherPhone.goto('/')
  await expect(otherPhone.getByRole('button', { name: '찜한 과목만 0' })).toBeVisible()
  await otherPhone.close()
})

test('넓은 화면의 표에서 조건으로 찾고 찜하면, 새로고침해도 조건과 찜이 남는다', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: '전공', exact: true }).click()
  await page.getByLabel('강의형태').selectOption('대면')
  await expect(page).toHaveURL(/group=.*type=/)

  const first = page.getByRole('table').getByRole('button', { name: /찜$/ }).first()
  const name = (await first.getAttribute('aria-label'))!
  await first.click()
  await expect(page.getByRole('button', { name: '찜한 과목만 1' })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('강의형태')).toHaveValue('대면')
  await expect(page.getByRole('table').getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true')
})

test('자리가 나면 과목 화면에서 여석을 보고 과목번호를 복사한다', async ({ page, request }) => {
  const id = await findCourseId(request, '바닷가 철학', '001')
  await page.goto('/')
  await heart(page, '바닷가 철학', '001').click()
  await expect(page.getByRole('button', { name: '찜한 과목만 1' })).toBeVisible()

  await changeSeats(request, id, 0)
  const result = await changeSeats(request, id, 2)
  expect(result.openings).toMatchObject([{ courseId: id, before: 0, after: 2 }])
  // 2에서 3이 된 것은 새로 난 자리가 아니다.
  expect((await changeSeats(request, id, 3)).openings).toEqual([])

  await page.goto(`/courses/${id}`)
  await expect(page.getByRole('heading', { name: '바닷가 철학' })).toBeVisible()
  await expect(page.getByText('얼마 안 남음')).toBeVisible()
  await expect(page.getByText('명이 이 분반을 찜했어요.')).toBeVisible()
  await expect(page.getByRole('link', { name: '수강신청 페이지로 가기' })).toHaveAttribute('href', /^https:/)

  await expect(page.getByText('하루 동안 자리가 1번 났어요.')).toBeVisible()
  await expect(page.getByRole('img', { name: /여석 변화 그래프/ })).toBeVisible()

  await page.getByRole('button', { name: '복사하기' }).click()
  await expect(page.getByRole('button', { name: '복사했어요' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^DEMO\d+$/)
})

test('여석이 바뀌면 새로고침하지 않아도 5초 안에 화면이 바뀐다', async ({ page, request }) => {
  const id = await findCourseId(request, '바닷가 철학', '002')
  await page.goto('/')
  // 하트는 누르자마자 칠해진다. 서버에 저장된 다음에 확인해야 이 과목을 읽는다.
  const saved = page.waitForResponse((response) => response.url().endsWith(`/api/favorites/${id}`))
  await heart(page, '바닷가 철학', '002').click()
  await saved
  await changeSeats(request, id, 0)

  const connected = page.waitForResponse((response) => response.url().endsWith('/api/seats/stream'))
  await page.goto(`/courses/${id}`)
  expect((await connected).status()).toBe(200)
  await expect(page.getByText('자리 없음')).toBeVisible()

  await changeSeats(request, id, 2)
  await expect(page.getByText('얼마 안 남음')).toBeVisible({ timeout: 5_000 })

  await expect(page.getByText('2자리 · 아직 있어요')).toBeVisible()
  await changeSeats(request, id, 0)
  await expect(page.getByText('자리 없음')).toBeVisible({ timeout: 5_000 })
  await expect(page.getByText('아직 있어요')).toBeHidden() // 자리 기록도 같이 맞는다
  await expect(page.getByText('2자리 · 1분 만에 참')).toBeVisible()
})

test('과목 화면에서 찜하면 여석을 확인하고, 꽉 찬 과목은 빈 시간 찾기에서도 사라지지 않는다', async ({ page, request }) => {
  const id = await findCourseId(request, '동네 빵집 철학', '001') // 화목 13:30
  await page.goto(`/courses/${id}`)
  const saved = page.waitForResponse((response) => response.url().endsWith(`/api/favorites/${id}`))
  await heart(page, '동네 빵집 철학', '001').click()
  await saved
  await changeSeats(request, id, 0)
  await expect(page.getByText('자리 없음')).toBeVisible()

  await page.goto('/free-time')
  await page.getByRole('button', { name: '수', exact: true }).click()
  await page.getByLabel('시작').fill('14:00')
  await page.getByLabel('끝').fill('15:00')
  await page.getByRole('button', { name: '수업 넣기' }).click()
  await expect(page.getByRole('heading', { name: /시간은 맞지만 지금은 꽉 찬 과목/ })).toBeVisible()
  await expect(heart(page, '동네 빵집 철학', '001')).toHaveAttribute('aria-pressed', 'true')

  // 다음 시험이 이 과목에 자리가 있다고 본다.
  await changeSeats(request, id, 3)
})

test('내 수업과 안 겹치면서 지금 자리 있는 과목만 찾는다', async ({ page, request }) => {
  await page.goto('/')
  await heart(page, '새벽 산책 심리학', '001').click() // 월수 13:30
  await heart(page, '동네 빵집 철학', '001').click() // 화목 13:30
  await expect(page.getByRole('button', { name: '찜한 과목만 2' })).toBeVisible()
  await callDev(request, 'POST', '/seats/check')

  await page.getByRole('link', { name: '빈 시간에 맞는 과목 찾기' }).click()
  await page.getByRole('button', { name: '수', exact: true }).click()
  await page.getByLabel('시작').fill('14:00')
  await page.getByLabel('끝').fill('15:00')
  await page.getByRole('button', { name: '수업 넣기' }).click()

  await expect(page.getByRole('heading', { name: '동네 빵집 철학' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '새벽 산책 심리학' })).toBeHidden()

  await page.reload()
  await expect(page.getByText('수 14:00~15:00')).toBeVisible()
})

test('여석을 계속 못 읽으면 지금 확인 안 된다고 알린다', async ({ page, request }) => {
  await page.goto('/')
  await heart(page, '새벽 산책 심리학', '001').click()
  await expect(page.getByRole('button', { name: '찜한 과목만 1' })).toBeVisible()
  await callDev(request, 'POST', '/seats/check')
  await callDev(request, 'PUT', '/seats/failing?value=true')
  // 시험에서는 1초 넘게 못 읽으면 '확인 안 됨'으로 본다.
  await callDev(request, 'POST', '/seats/check')
  await page.waitForTimeout(1100)
  await callDev(request, 'POST', '/seats/check')

  await page.goto('/?favorite=1')
  await expect(page.getByText('지금 확인 안 됨')).toBeVisible()
})

test('고른 학년이 신청하는 날에만 알림을 보낸다고 보여준다', async ({ page, request }) => {
  await callDev(request, 'PUT', '/clock?now=2026-08-18T10:00:00')
  await page.goto('/')

  await page.getByRole('button', { name: '3학년' }).click()
  await expect(page.getByText('지금 보내는 중')).toBeVisible()

  await page.getByRole('button', { name: '1학년' }).click()
  await expect(page.getByRole('button', { name: '1학년' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('지금 보내는 중')).toBeHidden()
})

test('관리자가 멈추면 사용자 화면에도 멈췄다고 나온다', async ({ page }) => {
  await page.goto('/admin')
  await page.getByLabel('관리자 열쇠').fill('wrong')
  await page.getByRole('button', { name: '로그인' }).click()
  await expect(page.getByText('열쇠가 맞지 않아요.')).toBeVisible()

  await page.getByLabel('관리자 열쇠').fill('e2e-admin-key-for-tests')
  await page.getByRole('button', { name: '로그인' }).click()
  await expect(page.getByRole('button', { name: '로그아웃' })).toBeVisible()

  // 새로고침해도 로그인이 남아 있다.
  await page.reload()
  await page.getByRole('button', { name: '모든 알림 멈추기' }).click()
  await expect(page.getByText('모든 알림을 멈췄어요')).toBeVisible()

  const user = await page.context().newPage()
  await user.goto('/')
  await expect(user.getByText('지금은 모든 알림을 잠시 멈췄어요.')).toBeVisible()

  await page.getByRole('button', { name: '알림 다시 보내기' }).click()
  await expect(page.getByText('알림을 보내고 있어요')).toBeVisible()
  await user.reload()
  await expect(user.getByRole('heading', { name: '수강신청 기간' })).toBeVisible()
  await expect(user.getByText('지금은 모든 알림을 잠시 멈췄어요.')).toBeHidden()

  await page.getByRole('button', { name: '로그아웃' }).click()
  await expect(page.getByLabel('관리자 열쇠')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('관리자 열쇠')).toBeVisible()
})

test('화면에 오류가 나면 안내를 보여주고, 누구인지 알 수 있는 정보는 빼고 보낸다', async ({ page }) => {
  const reports: string[] = []
  await page.route('https://*.sentry.io/**', (route) => {
    reports.push(route.request().postData() ?? '')
    return route.fulfill({ json: {} })
  })

  // 오류가 없으면 아무것도 보내지 않는다.
  await page.goto('/?q=비밀검색어')
  await expect(page.getByRole('heading', { name: '여석 알림' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(reports).toHaveLength(0)

  // 서버가 엉뚱한 답을 주면 화면이 깨진다.
  await page.route('**/api/courses?*', (route) => route.fulfill({ json: [{ id: 1 }] }))
  await page.goto('/?q=비밀검색어')
  await expect(page.getByText('화면에 문제가 생겼어요')).toBeVisible()
  await expect.poll(() => reports.length).toBe(1)
  await page.waitForLoadState('networkidle')
  expect(reports).toHaveLength(1) // 같은 오류를 두 번 보내지 않는다

  const event = JSON.parse(reports[0].split('\n')[2])
  expect(event.exception.values.at(-1).type).toBe('TypeError') // 맨 뒤가 처음 난 오류다
  expect(event.request).toEqual({ url: 'http://127.0.0.1:5174/', headers: { 'User-Agent': expect.any(String) } })
  expect(event.user).toBeUndefined()
  expect(event.breadcrumbs).toBeUndefined()
  expect(event.sdk.settings.infer_ip).toBe('never') // Sentry가 접속한 주소를 보고 적어두지 않게
  expect(reports[0]).not.toContain('비밀검색어')
  expect(reports[0]).not.toContain(encodeURIComponent('비밀검색어'))
})

test('사진을 붙여 문의하면 관리자가 보고 답변하고, 내 정보를 지우면 모두 사라진다', async ({ page, browser }) => {
  await page.goto('/inquiries')
  await page.getByLabel('내용').fill('알림이 안 왔어요')
  await page.getByLabel('사진 붙이기').setInputFiles('public/icon-512.png')
  await page.getByRole('button', { name: '보내기' }).click()
  await expect(page.getByText('답변을 기다리고 있어요')).toBeVisible()

  // 화면이 다시 그려서 보내기 때문에 PNG를 골라도 JPEG로 저장된다.
  const photo = page.getByAltText('문의에 붙인 사진')
  const saved = await page.request.get((await photo.getAttribute('src'))!)
  expect(saved.headers()['content-type']).toBe('image/jpeg')
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(512)

  const admin = await (await browser.newContext()).newPage()
  await admin.goto('/admin')
  await admin.getByLabel('관리자 열쇠').fill('e2e-admin-key-for-tests')
  await admin.getByRole('button', { name: '로그인' }).click()
  await admin.getByRole('button', { name: '사진 보기' }).click()
  await expect(admin.getByAltText('문의에 붙인 사진')).toBeVisible()
  await admin.getByLabel('답변', { exact: true }).fill('확인했어요. 고칠게요.')
  await admin.getByRole('button', { name: '답변 보내기' }).click()
  await expect(admin.getByText(/^답변했어요/)).toBeVisible()

  await page.reload()
  await expect(page.getByText('확인했어요. 고칠게요.')).toBeVisible()

  await page.getByRole('link', { name: '개인정보 안내' }).click()
  await page.getByRole('button', { name: '내 정보 모두 지우기' }).click()
  await page.getByRole('button', { name: '지우기', exact: true }).click()
  await expect(page.getByText('모두 지웠어요.')).toBeVisible()
  await page.goto('/inquiries')
  await expect(page.getByLabel('내용')).toBeVisible()
  await expect(page.getByText('확인했어요. 고칠게요.')).toBeHidden()
})

test('관리자가 꾸며 쓴 공지가 학생 화면에 그대로 나오고, 막힌 코드가 없다', async ({ page, browser }) => {
  const blocked: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text())
  })

  await page.goto('/admin')
  await page.getByLabel('관리자 열쇠').fill('e2e-admin-key-for-tests')
  await page.getByRole('button', { name: '로그인' }).click()
  await page.getByRole('button', { name: '새로 쓰기' }).click()
  await page.getByLabel('제목').fill('2027년 1학기 준비 중')
  const content = page.getByRole('textbox', { name: '공지 내용' })
  await content.click()
  await page.getByRole('button', { name: '굵게' }).click()
  await page.keyboard.type('날짜가 나오면 알려드려요')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '목록' }).click()
  await page.keyboard.type('첫째')
  await page.getByRole('button', { name: '공지 올리기' }).click()
  await expect(page.getByRole('button', { name: '고치기' })).toBeVisible()

  const student = await (await browser.newContext()).newPage()
  await student.goto('/')
  await student.getByRole('link', { name: /2027년 1학기 준비 중/ }).click()
  await expect(student.locator('.notice-body strong').first()).toHaveText('날짜가 나오면 알려드려요')
  await expect(student.locator('.notice-body li')).toHaveText('첫째')

  await page.getByRole('button', { name: '지우기' }).click()
  await page.getByRole('button', { name: '정말 지우기' }).click()
  await expect(page.getByText('아직 공지가 없어요.')).toBeVisible()
  expect(blocked).toEqual([])
})

// 글자가 바탕과 잘 구분되는지, 화면을 읽어주는 기능으로도 쓸 수 있는지 axe라는 도구로 본다.
// 넓은 화면(1440)에서는 과목이 표로 나온다.
const phonePages = ['/', '/?favorite=1', '/courses/1', '/free-time', '/inquiries', '/privacy', '/notices', '/admin']
for (const [path, width] of [...phonePages.map((path) => [path, 412] as const), ['/', 1440] as const]) {
  test(`누구나 쓸 수 있는 화면인지 검사한다: ${path} (너비 ${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(path)
    await expect(page.locator('h1').first()).toBeVisible()
    await page.waitForLoadState('networkidle')

    await page.evaluate(readFileSync('node_modules/axe-core/axe.min.js', 'utf8'))
    const problems = await page.evaluate(async () => {
      const { axe } = window as unknown as { axe: typeof import('axe-core') }
      const { violations } = await axe.run()
      return violations.map(({ id, help, nodes }) => `${id}: ${help} (${nodes[0].html})`)
    })
    expect(problems).toEqual([])
  })
}
