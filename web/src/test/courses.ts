import type { Course, CourseDetails } from '../types/course'

type Changes = Partial<Omit<Course, 'details'>> & { details?: Partial<CourseDetails> }

// 바꾸고 싶은 칸만 적으면 나머지는 채워주는 가짜 과목
export function makeCourse({ details, ...changes }: Changes = {}): Course {
  return {
    id: 1,
    code: 'DEMO101',
    section: '001',
    name: '달빛 글쓰기',
    category: '교양',
    professor: '김하늘',
    schedule: '월수10:30-11:45(가상관101)',
    credits: 3,
    capacity: 30,
    seatsLeft: 2,
    seatsCheckedAt: new Date().toISOString(),
    seatsUnknown: false,
    details: {
      classType: '대면',
      area: '',
      level: '교양(3학점)',
      theoryHours: 3,
      practiceHours: 0,
      teachingMethod: '',
      language: '',
      careerLink: '',
      eligibility: '',
      remarks: '',
      department: '가상교양학부',
      passFail: '',
      exchangeBlocked: '',
      difficulty: '강의형',
      specialArea1: '',
      specialArea2: '',
      specialArea3: '',
      ...details,
    },
    ...changes,
  }
}
