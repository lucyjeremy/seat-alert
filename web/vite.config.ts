import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import vercel from './vercel.json' with { type: 'json' }

// 전체 흐름 테스트(e2e)는 다른 포트에 켠 서버를 쓴다.
const SERVER = process.env.API_SERVER ?? 'http://127.0.0.1:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // 배포한 코드는 한 줄로 줄어들어 있어서, 원래 코드의 몇 번째 줄인지 알려주는 지도(소스맵)를 같이 올린다.
  // 코드는 이미 깃허브에 공개돼 있다.
  build: { sourcemap: true },
  server: {
    // 화면이 /api로 시작하는 주소를 부르면 서버(8080)로 넘겨준다.
    proxy: { '/api': SERVER },
  },
  // npm run preview: 배포용 화면을 내 컴퓨터에서 미리 본다. 임시 https 주소로 폰에서 확인할 때도 쓴다.
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com'],
    // 배포했을 때와 같은 보안 설정으로 본다. 설정 때문에 화면이 깨지면 전체 흐름 테스트에서 먼저 알 수 있다.
    headers: Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value])),
    // 밖에서도 볼 수 있으니 꼭 필요한 주소만 서버로 넘긴다. 개발용 주소(/api/dev)는 여기 없어서 막힌다.
    // 앞부분만 보고 허용하면 /api/courses/../dev 같은 주소로 돌아 들어올 수 있어서 끝까지 맞춰 본다.
    proxy: { '^/api/(courses(\\?v=\\d+|/\\d+/seat-history)?|seats(/stream)?|inquiries(/\\d+/photo)?|device|notices|favorites(/\\d+(/count)?)?|push/(public-key|subscription|test)|alert-schedule(/grade)?|admin/(alerts|status|session(/refresh)?|inquiries(/(alerts-me|\\d+/(photo|answer)))?|notices(/\\d+)?))$': SERVER },
  },
})
