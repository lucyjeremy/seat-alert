import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { buttonStyle } from './buttonStyle'

type ButtonProps = Omit<ComponentProps<'button'>, 'color'> & VariantProps<typeof buttonStyle>

// 이 웹에서 쓰는 버튼. className에는 바깥 간격(mt-3 같은 것)만 적는다.
export function Button({ color, size, wide, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonStyle({ color, size, wide, className })} {...props} />
}
