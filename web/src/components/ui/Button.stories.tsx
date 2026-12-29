import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from './Button'

const meta = {
  title: '기본 부품/버튼',
  component: Button,
  args: { children: '알림 켜기' },
  argTypes: { onClick: { action: '누름' } },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const 가장_중요한_일: Story = {}
export const 덜_중요한_일: Story = { args: { color: 'soft', children: '알림 끄기' }, decorators: [(Story) => <div className="bg-white p-6"><Story /></div>] }
export const 회색_바탕_위: Story = { args: { color: 'plain', children: '더 보기' } }
export const 되돌리기_어려운_일: Story = { args: { color: 'danger', size: 'large', children: '모든 알림 멈추기' } }
export const 누를_수_없음: Story = { args: { disabled: true, children: '켜는 중' } }

export const 크기: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Button size="large">크게</Button>
      <Button size="medium">보통</Button>
      <Button size="small">작게</Button>
    </div>
  ),
}
