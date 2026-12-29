import type { Course } from '../types/course'

export type CourseFilter = {
  query: string // 검색창에 친 글자. 과목명과 교수에서 찾는다
  category: string // 고른 영역. 빈 글자면 전체
  favoritesOnly: boolean // 찜한 과목만 보기
}

export const EMPTY_FILTER: CourseFilter = { query: '', category: '', favoritesOnly: false }

// 띄어쓰기를 빼고, 한글을 자음과 모음으로 풀어서 비교하기 쉽게 만든다.
// 풀어두면 '달빛'을 치는 도중인 '달비'로도 '달빛'이 찾아진다.
function normalize(text: string): string {
  return text.replace(/\s/g, '').toLowerCase().normalize('NFKD')
}

// 과목명과 교수 이름을 한 번 풀어둔 결과. 과목이 수천 개라서 글자를 칠 때마다 다시 풀면 느리다.
const normalized = new Map<string, string>()

function normalizeOnce(text: string): string {
  let result = normalized.get(text)
  if (result === undefined) {
    result = normalize(text)
    normalized.set(text, result)
  }
  return result
}

export function filterCourses(courses: Course[], filter: CourseFilter, favoriteIds: number[]): Course[] {
  const query = normalize(filter.query)

  return courses.filter((course) => {
    const matchesCategory = filter.category === '' || course.category === filter.category
    const matchesFavorite = !filter.favoritesOnly || favoriteIds.includes(course.id)
    const matchesQuery =
      query === '' || normalizeOnce(course.name).includes(query) || normalizeOnce(course.professor).includes(query)
    return matchesCategory && matchesFavorite && matchesQuery
  })
}

// 주소 뒤의 ?q=달빛&category=교양&favorite=1 을 읽는다.
export function readFilter(search: string): CourseFilter {
  const params = new URLSearchParams(search)
  return {
    query: params.get('q') ?? '',
    category: params.get('category') ?? '',
    favoritesOnly: params.get('favorite') === '1',
  }
}

// 고른 조건을 주소 뒤에 붙일 글자로 바꾼다. 고른 게 없으면 빈 글자를 돌려준다.
export function writeFilter(filter: CourseFilter): string {
  const params = new URLSearchParams()
  const query = filter.query.trim()
  if (query) params.set('q', query)
  if (filter.category) params.set('category', filter.category)
  if (filter.favoritesOnly) params.set('favorite', '1')

  const text = params.toString()
  return text ? `?${text}` : ''
}
