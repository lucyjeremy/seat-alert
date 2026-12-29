import type { Meta, StoryObj } from '@storybook/react-vite'
import { makeCourse } from '../test/courses'
import { CourseCard } from './CourseCard'

const meta = {
  title: '과목/과목 카드',
  component: CourseCard,
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
  args: {
    course: makeCourse({ seatsLeft: 12 }),
    isFavorite: true,
    canFavorite: true,
    otherSectionCount: 0,
    onToggleFavorite: () => {},
    onFavoriteOtherSections: () => {},
  },
} satisfies Meta<typeof CourseCard>

export default meta
type Story = StoryObj<typeof meta>

const longAgo = '2026-12-01T01:00:00Z'

export const 자리_있음: Story = {}
export const 얼마_안_남음: Story = { args: { course: makeCourse({ seatsLeft: 2 }) } }
export const 자리_없음: Story = { args: { course: makeCourse({ seatsLeft: 0 }) } }
export const 아무도_찜하지_않음: Story = { args: { course: makeCourse({ seatsCheckedAt: null }), isFavorite: false } }
export const 방금_찜함: Story = { args: { course: makeCourse({ seatsCheckedAt: null }) } }
export const 오래전에_확인함: Story = { args: { course: makeCourse({ seatsLeft: 5, seatsCheckedAt: longAgo }), isFavorite: false } }
export const 여석을_못_읽는_중: Story = { args: { course: makeCourse({ seatsLeft: 5, seatsUnknown: true, seatsCheckedAt: longAgo }) } }
export const 다른_분반도_있음: Story = { args: { otherSectionCount: 2 } }
export const 이름이_김: Story = {
  args: {
    course: makeCourse({
      name: '아주 길어서 두 줄이 넘어가는 과목 이름을 가진 바닷가 철학 세미나',
      schedule: '화09:00-10:15(가상관101), 목13:30-14:45(가상관202), 금16:30-17:45(가상관303)',
    }),
  },
}
