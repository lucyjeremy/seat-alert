import type { Course } from '../types/course'

// 바꾸고 싶은 칸만 적으면 나머지는 채워주는 가짜 과목
export function makeCourse(changes: Partial<Course> = {}): Course {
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
    ...changes,
  }
}
