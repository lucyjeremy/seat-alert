import type { Course } from '../types/course'

export type CourseColumn = {
  label: string // 학교 조회 화면에 적힌 이름 그대로
  read: (course: Course) => string // 적힌 것이 없으면 빈 글자
  isBasic?: boolean // 카드와 과목 화면 위쪽에 이미 크게 나오는 칸
  isLong?: boolean // 글이 길 수 있는 칸
}

function countApplied(course: Course): string {
  // 여석을 확인한 적이 없으면 몇 명이 신청했는지도 모른다.
  return course.seatsCheckedAt ? String(Math.max(course.capacity - course.seatsLeft, 0)) : ''
}

function formatHours({ credits, details }: Course): string {
  return `${credits}/${details.theoryHours.toFixed(1)}/${details.practiceHours.toFixed(1)}`
}

// 학교 조회 화면의 칸. 순서도 같다. 과목명과 여석은 화면에서 따로 크게 보여줘서 뺐다.
export const COURSE_COLUMNS: CourseColumn[] = [
  { label: '강의형태', read: (course) => course.details.classType },
  { label: '과목번호', read: (course) => course.code, isBasic: true },
  { label: '분반', read: (course) => course.section, isBasic: true },
  { label: '교과구분', read: (course) => course.category, isBasic: true },
  { label: '강의시간', read: (course) => course.schedule, isBasic: true },
  { label: '담당교수', read: (course) => course.professor, isBasic: true },
  { label: '이수단계', read: (course) => course.details.level },
  { label: '학점/이론/실습', read: formatHours },
  { label: '정원', read: (course) => String(course.capacity), isBasic: true },
  { label: '신청', read: countApplied },
  { label: '교수법', read: (course) => course.details.teachingMethod },
  { label: '언어', read: (course) => course.details.language },
  { label: '진로/산학연계', read: (course) => course.details.careerLink },
  { label: '수강자격', read: (course) => course.details.eligibility, isLong: true },
  { label: '수강유의사항', read: (course) => course.details.remarks, isLong: true },
  { label: '주관학과', read: (course) => course.details.department },
  { label: 'P/F', read: (course) => course.details.passFail },
  { label: '학점교류생수강불가', read: (course) => course.details.exchangeBlocked },
  { label: '과목 난이도', read: (course) => course.details.difficulty },
  { label: '특성화영역1', read: (course) => course.details.specialArea1 },
  { label: '특성화영역2', read: (course) => course.details.specialArea2 },
  { label: '특성화영역3', read: (course) => course.details.specialArea3 },
]
