import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { dropUnknown, EMPTY_FILTER, filterCourses, getFilterOptions, readFilter, writeFilter } from './courseFilter'

const LONG_AGO = '2026-01-01T00:00:00Z'

const courses = [
  makeCourse({
    id: 1,
    code: 'LIB201',
    name: '달빛 글쓰기',
    professor: '김하늘',
    category: '교선핵심',
    details: { area: '교선핵심2영역', language: '영어' },
  }),
  makeCourse({
    id: 2,
    code: 'PHI100',
    name: '바닷가 철학',
    professor: '이달래',
    category: '전공필수',
    seatsLeft: 0,
    details: { department: '달빛문학과', specialArea2: '융합' },
  }),
  makeCourse({
    id: 3,
    code: 'AIW300',
    name: 'AI 산책',
    professor: '박구름',
    category: '전공선택',
    seatsCheckedAt: LONG_AGO,
    details: { department: '구름공학과', classType: '원격(사이버)', language: '영어' },
  }),
  makeCourse({ id: 4, code: 'LIB110', name: '종이접기', category: '교선일반', details: { area: '교선일반' } }),
]

function find(changes: Partial<typeof EMPTY_FILTER>, favoriteIds: number[] = []) {
  return filterCourses(courses, { ...EMPTY_FILTER, ...changes }, favoriteIds).map((course) => course.id)
}

test('과목명, 과목번호, 교수에서 찾는다', () => {
  expect(find({ query: '철학' })).toEqual([2])
  expect(find({ query: '박구름' })).toEqual([3])
  expect(find({ query: 'phi1' })).toEqual([2])
  expect(find({ query: '달' })).toEqual([1, 2])
})

test('띄어쓰기와 대소문자를 가리지 않고, 글자를 치는 도중에도 찾는다', () => {
  expect(find({ query: '달빛글쓰기' })).toEqual([1])
  expect(find({ query: 'ai산책' })).toEqual([3])
  expect(find({ query: '바닷ㄱ' })).toEqual([2])
  expect(find({ query: '달비' })).toEqual([1])
})

test('교과구분을 학교 화면의 탭처럼 묶고, 그 안에서 영역이나 학과로 더 거른다', () => {
  expect(find({ group: '교양선택' })).toEqual([1, 4])
  expect(find({ group: '교양선택', area: '교선핵심2영역' })).toEqual([1])
  expect(find({ group: '전공' })).toEqual([2, 3])
  expect(find({ group: '전공', area: '구름공학과' })).toEqual([3])
})

test('상세 조건은 고른 것을 모두 만족하는 과목만 남긴다', () => {
  expect(find({ language: '영어' })).toEqual([1, 3])
  expect(find({ language: '영어', classType: '원격(사이버)' })).toEqual([3])
  expect(find({ specialArea: '융합' })).toEqual([2]) // 특성화영역 1~3 중 어디에 있어도 된다
})

test('찜과 자리로 거른다. 확인한 지 오래된 여석은 자리가 있다고 보지 않는다', () => {
  expect(find({ favoritesOnly: true }, [1, 3])).toEqual([1, 3])
  expect(find({ group: '전공', favoritesOnly: true }, [1, 3])).toEqual([3])
  expect(find({ openOnly: true })).toEqual([1, 4])
})

test('고를 수 있는 것은 과목에 적힌 것만 나온다', () => {
  const all = getFilterOptions(courses, '')
  expect(all.groups).toEqual(['교양선택', '전공'])
  expect(all.areas).toEqual([]) // 묶음을 골라야 나온다
  expect(all.language).toEqual(['영어'])
  expect(all.teachingMethod).toEqual([])
  expect(getFilterOptions(courses, '교양선택').areas).toEqual(['교선일반', '교선핵심2영역'])
  expect(getFilterOptions(courses, '전공').areas).toEqual(['구름공학과', '달빛문학과'])
})

test('이제 없는 조건이 주소에 적혀 있으면 그 조건만 무시한다', () => {
  const filter = { ...EMPTY_FILTER, group: '교양선택', area: '없어진 영역', language: '영어', classType: '없는 형태' }
  expect(dropUnknown(filter, getFilterOptions(courses, filter.group))).toEqual({
    ...EMPTY_FILTER,
    group: '교양선택',
    language: '영어',
  })
})

test('고른 조건을 주소에 적었다가 그대로 다시 읽는다', () => {
  const filter = {
    query: '달빛 글',
    group: '교양선택',
    area: '교선핵심2영역',
    classType: '원격(사이버)',
    teachingMethod: 'PBL',
    language: '영어',
    careerLink: '진로연계',
    specialArea: '4차산업',
    openOnly: true,
    favoritesOnly: true,
  }
  expect(readFilter(writeFilter(filter))).toEqual(filter)
  expect(writeFilter(EMPTY_FILTER)).toBe('')
})
