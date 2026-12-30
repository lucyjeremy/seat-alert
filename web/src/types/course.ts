// 학교 조회 화면에 있는 나머지 칸. 학교 화면에 안 적혀 있으면 빈 글자다.
export type CourseDetails = {
  classType: string // 강의형태. 예: 대면, 원격(사이버)
  area: string // 교양의 분야나 영역. 예: 교선핵심1영역
  level: string // 이수단계
  theoryHours: number // 이론
  practiceHours: number // 실습
  teachingMethod: string // 교수법
  language: string // 언어
  careerLink: string // 진로/산학연계
  eligibility: string // 수강자격
  remarks: string // 수강유의사항
  department: string // 주관학과
  passFail: string // P/F
  exchangeBlocked: string // 학점교류생수강불가
  difficulty: string // 과목 난이도
  specialArea1: string // 특성화영역
  specialArea2: string
  specialArea3: string
}

// 학교 조회 화면에 있는 칸. 학기 중에 거의 안 바뀐다.
export type CourseInfo = {
  id: number // 서버가 분반마다 붙인 번호
  code: string // 과목번호
  section: string // 분반
  name: string // 과목명
  category: string // 교과구분
  professor: string // 담당교수
  schedule: string // 강의시간. 요일, 시간, 강의실이 한 칸에 들어 있다
  credits: number // 학점
  capacity: number // 정원
  details: CourseDetails
}

export type Course = CourseInfo & {
  seatsLeft: number // 여석. 확인한 적이 없으면 뜻 없는 0이다
  seatsCheckedAt: string | null // 여석을 마지막으로 제대로 읽은 시각. 읽은 적이 없으면 null
  seatsUnknown: boolean // 여석을 계속 못 읽고 있으면 true
}
