import type { AdminStatus } from '../api/admin'

type Health = {
  ok: boolean
  title: string
  description: string
}

// 서버가 여석을 잘 확인하고 있는지 한 줄로 말해준다. 급한 문제부터 본다.
export function describeHealth({ late, unknownCourses, watchedCourses }: AdminStatus): Health {
  if (late) {
    return {
      ok: false,
      title: '여석 확인이 멈춘 것 같아요',
      description: '서버가 제때 여석을 확인하지 않고 있어요. 자리가 나도 알림이 안 갈 수 있어요.',
    }
  }
  if (unknownCourses > 0) {
    return {
      ok: false,
      title: `과목 ${unknownCourses}개를 못 읽고 있어요`,
      description: "사용자 화면에 '지금 확인 안 됨'으로 나와요. 다시 읽힐 때까지 알림도 안 가요.",
    }
  }
  if (watchedCourses === 0) {
    return { ok: true, title: '지금은 확인할 과목이 없어요', description: '누가 과목을 찜하면 확인을 시작해요.' }
  }
  return { ok: true, title: '여석을 잘 확인하고 있어요', description: `누가 찜한 과목 ${watchedCourses}개를 보고 있어요.` }
}
