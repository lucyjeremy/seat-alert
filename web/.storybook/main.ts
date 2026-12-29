import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  addons: ['@storybook/addon-a11y'], // 글자가 잘 보이는지, 화면을 읽어주는 기능으로도 쓸 수 있는지 봐준다
  core: { disableTelemetry: true }, // 쓰는 모습을 Storybook 회사로 보내지 않는다
}

export default config
