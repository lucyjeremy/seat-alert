// 학교 조회 화면에 있는 칸 중에서 카드에 쓰는 것만 담았다.
export type Course = {
  id: number // 서버가 분반마다 붙인 번호
  code: string // 과목번호
  section: string // 분반
  name: string // 과목명
  category: string // 교과구분
  professor: string // 담당교수
  schedule: string // 강의시간. 요일, 시간, 강의실이 한 칸에 들어 있다
  credits: number // 학점
  capacity: number // 정원
  seatsLeft: number // 여석
  seatsCheckedAt: string | null // 여석을 마지막으로 제대로 읽은 시각. 읽은 적이 없으면 null
  seatsUnknown: boolean // 여석을 계속 못 읽고 있으면 true
}
