import type { Course } from '../types/course'
import { isOpenNow } from './isOpenNow'

export type CourseFilter = {
  query: string // 검색창에 친 글자. 과목명, 과목번호, 교수에서 찾는다
  group: string // 교과구분 묶음. 예: 교양선택. 빈 글자면 전체
  area: string // 고른 묶음 안의 분야, 영역, 학과
  classType: string // 강의형태
  teachingMethod: string // 교수법
  language: string // 강의언어
  careerLink: string // 진로/산학연계
  specialArea: string // 특성화영역
  openOnly: boolean // 지금 자리 있는 과목만 보기
  favoritesOnly: boolean // 찜한 과목만 보기
}

export const EMPTY_FILTER: CourseFilter = {
  query: '',
  group: '',
  area: '',
  classType: '',
  teachingMethod: '',
  language: '',
  careerLink: '',
  specialArea: '',
  openOnly: false,
  favoritesOnly: false,
}

// '상세 조건'에 있는 고르기 칸. param은 주소에 적는 이름이다.
export const DETAIL_FILTERS = [
  { key: 'classType', label: '강의형태', param: 'type', read: ({ details }: Course) => [details.classType] },
  { key: 'teachingMethod', label: '교수법', param: 'method', read: ({ details }: Course) => [details.teachingMethod] },
  { key: 'language', label: '강의언어', param: 'language', read: ({ details }: Course) => [details.language] },
  { key: 'careerLink', label: '진로/산학연계', param: 'career', read: ({ details }: Course) => [details.careerLink] },
  {
    key: 'specialArea',
    label: '특성화영역',
    param: 'special',
    read: ({ details }: Course) => [details.specialArea1, details.specialArea2, details.specialArea3],
  },
] as const

type DetailKey = (typeof DETAIL_FILTERS)[number]['key']

const OTHER = '그 밖에'
const GROUPS = ['교양필수', '교양선택', '전공', '교직', OTHER]

// 학교 조회 화면의 탭처럼 교과구분을 묶는다. '교선핵심'과 '교선일반'은 모두 교양선택이다.
export function getGroup({ category }: Course): string {
  if (/^(교필|교양필)/.test(category)) return '교양필수'
  if (/^(교선|교양선)/.test(category)) return '교양선택'
  if (category.startsWith('전')) return '전공'
  if (category.startsWith('교직')) return '교직'
  return OTHER
}

// 묶음마다 한 번 더 고르는 칸의 이름. 여기 없는 묶음은 더 고를 것이 없다.
export const AREA_LABELS: Record<string, string> = { 교양필수: '분야', 교양선택: '영역', 전공: '학과/전공' }

function getArea(course: Course): string {
  return getGroup(course) === '전공' ? course.details.department : course.details.area
}

export type FilterOptions = { groups: string[]; areas: string[] } & Record<DetailKey, string[]>

function collect(courses: Course[], read: (course: Course) => readonly string[]): string[] {
  const values = new Set(courses.flatMap(read))
  values.delete('')
  return [...values].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }))
}

// 고를 수 있는 것들. 과목에 실제로 적힌 것만 모아서, 골랐는데 하나도 안 나오는 일이 없게 한다.
export function getFilterOptions(courses: Course[], group: string): FilterOptions {
  const groups = new Set(courses.map(getGroup))
  const inGroup = courses.filter((course) => getGroup(course) === group)
  const details = DETAIL_FILTERS.map(({ key, read }) => [key, collect(courses, read)])
  return {
    groups: GROUPS.filter((name) => groups.has(name)),
    areas: group in AREA_LABELS ? collect(inGroup, (course) => [getArea(course)]) : [],
    ...(Object.fromEntries(details) as Record<DetailKey, string[]>),
  }
}

// 주소에 없는 조건이 적혀 있으면 고르지 않은 것으로 본다. 지난 학기에 저장한 주소일 수 있다.
export function dropUnknown(filter: CourseFilter, options: FilterOptions): CourseFilter {
  const result = { ...filter }
  if (!options.groups.includes(result.group)) result.group = ''
  if (!options.areas.includes(result.area)) result.area = ''
  for (const { key } of DETAIL_FILTERS) {
    if (!options[key].includes(result[key])) result[key] = ''
  }
  return result
}

export function countDetails(filter: CourseFilter): number {
  return DETAIL_FILTERS.filter(({ key }) => filter[key] !== '').length
}

// 띄어쓰기를 빼고, 한글을 자음과 모음으로 풀어서 비교하기 쉽게 만든다.
// 풀어두면 '달빛'을 치는 도중인 '달비'로도 '달빛'이 찾아진다.
function normalize(text: string): string {
  return text.replace(/\s/g, '').toLowerCase().normalize('NFKD')
}

// 과목명, 과목번호, 교수 이름을 한 번 풀어둔 결과. 과목이 수천 개라서 글자를 칠 때마다 다시 풀면 느리다.
const normalized = new Map<string, string>()

function normalizeOnce(text: string): string {
  let result = normalized.get(text)
  if (result === undefined) {
    result = normalize(text)
    normalized.set(text, result)
  }
  return result
}

export function filterCourses(
  courses: Course[],
  filter: CourseFilter,
  favoriteIds: number[],
  now = Date.now(),
): Course[] {
  const query = normalize(filter.query)
  const details = DETAIL_FILTERS.filter(({ key }) => filter[key] !== '')

  return courses.filter(
    (course) =>
      (filter.group === '' || getGroup(course) === filter.group) &&
      (filter.area === '' || getArea(course) === filter.area) &&
      details.every(({ key, read }) => (read(course) as readonly string[]).includes(filter[key])) &&
      (!filter.favoritesOnly || favoriteIds.includes(course.id)) &&
      (!filter.openOnly || isOpenNow(course, now)) &&
      (query === '' || [course.name, course.code, course.professor].some((text) => normalizeOnce(text).includes(query))),
  )
}

// 주소에 적는 이름
const TEXT_PARAMS: [keyof CourseFilter & ('query' | 'group' | 'area' | DetailKey), string][] = [
  ['query', 'q'],
  ['group', 'group'],
  ['area', 'area'],
  ...DETAIL_FILTERS.map(({ key, param }): [DetailKey, string] => [key, param]),
]

// 주소 뒤의 ?q=달빛&group=교양선택&favorite=1 을 읽는다.
export function readFilter(search: string): CourseFilter {
  const params = new URLSearchParams(search)
  const filter = { ...EMPTY_FILTER }
  for (const [key, param] of TEXT_PARAMS) filter[key] = params.get(param) ?? ''
  filter.openOnly = params.get('open') === '1'
  filter.favoritesOnly = params.get('favorite') === '1'
  return filter
}

// 고른 조건을 주소 뒤에 붙일 글자로 바꾼다. 고른 게 없으면 빈 글자를 돌려준다.
export function writeFilter(filter: CourseFilter): string {
  const params = new URLSearchParams()
  for (const [key, param] of TEXT_PARAMS) {
    const value = filter[key].trim()
    if (value) params.set(param, value)
  }
  if (filter.openOnly) params.set('open', '1')
  if (filter.favoritesOnly) params.set('favorite', '1')

  const text = params.toString()
  return text ? `?${text}` : ''
}
