import { expect, test } from 'vitest'
import { makeCourse } from '../test/courses'
import { EMPTY_FILTER, filterCourses, readFilter, writeFilter } from './courseFilter'

const courses = [
  makeCourse({ id: 1, name: '달빛 글쓰기', professor: '김하늘', category: '교양' }),
  makeCourse({ id: 2, name: '바닷가 철학', professor: '이달래', category: '전공' }),
  makeCourse({ id: 3, name: 'AI 산책', professor: '박구름', category: '전공' }),
]

function find(changes: Partial<typeof EMPTY_FILTER>, favoriteIds: number[] = []) {
  return filterCourses(courses, { ...EMPTY_FILTER, ...changes }, favoriteIds).map((course) => course.id)
}

test('과목명과 교수에서 찾는다', () => {
  expect(find({ query: '철학' })).toEqual([2])
  expect(find({ query: '박구름' })).toEqual([3])
  expect(find({ query: '달' })).toEqual([1, 2])
})

test('띄어쓰기와 대소문자를 가리지 않고, 글자를 치는 도중에도 찾는다', () => {
  expect(find({ query: '달빛글쓰기' })).toEqual([1])
  expect(find({ query: 'ai' })).toEqual([3])
  expect(find({ query: '바닷ㄱ' })).toEqual([2])
  expect(find({ query: '달비' })).toEqual([1])
})

test('영역과 찜으로 거른다', () => {
  expect(find({ category: '전공' })).toEqual([2, 3])
  expect(find({ favoritesOnly: true }, [1, 3])).toEqual([1, 3])
  expect(find({ category: '전공', favoritesOnly: true }, [1, 3])).toEqual([3])
})

test('고른 조건을 주소에 적었다가 그대로 다시 읽는다', () => {
  const filter = { query: '달빛 글', category: '교양', favoritesOnly: true }
  expect(readFilter(writeFilter(filter))).toEqual(filter)
  expect(writeFilter(EMPTY_FILTER)).toBe('')
})
