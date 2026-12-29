import { cva } from 'class-variance-authority'

// 버튼의 모양. 링크를 버튼처럼 보이게 할 때도 쓴다.
export const buttonStyle = cva(
  'cursor-pointer font-medium outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-40',
  {
    variants: {
      color: {
        primary: 'bg-ink text-white', // 이 화면에서 가장 중요한 일
        danger: 'bg-danger text-white', // 되돌리기 어려운 일
        soft: 'bg-paper', // 흰 카드 위에 놓는 덜 중요한 버튼
        plain: 'bg-white', // 회색 바탕 위에 바로 놓는 버튼
      },
      size: {
        large: 'h-12 rounded-xl px-6',
        medium: 'h-11 rounded-full px-6 text-sm',
        small: 'h-11 rounded-full px-5 text-sm',
      },
      wide: { true: 'w-full' },
    },
    defaultVariants: { color: 'primary', size: 'medium' },
  },
)
