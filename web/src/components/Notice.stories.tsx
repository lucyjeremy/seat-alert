import type { Meta, StoryObj } from '@storybook/react-vite'
import { Notice } from './Notice'

const meta = {
  title: '안내/빈 화면과 오류',
  component: Notice,
  args: {
    title: '과목을 불러오지 못했어요',
    description: '인터넷 연결을 확인하고 다시 불러와 주세요.',
    actionLabel: '다시 불러오기',
    onAction: () => {},
  },
} satisfies Meta<typeof Notice>

export default meta
type Story = StoryObj<typeof meta>

export const 오류: Story = {}
export const 결과_없음: Story = {
  args: { title: '맞는 과목이 없어요', description: '다른 글자로 찾거나 영역을 바꿔보세요.', actionLabel: '전체 과목 보기' },
}
