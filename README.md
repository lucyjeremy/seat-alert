# 여석 알림

찜해둔 과목의 여석이 0에서 늘어나면 폰으로 알려주는 웹입니다. 수강신청을 대신 해주지는 않습니다. 지금은 로그인 없이 과목을 찜하면 1초마다 가짜 여석을 확인하고, 0에서 늘어나면 웹 푸시로 알리는 것까지 만들었습니다. 화면을 열어두면 바뀐 여석이 새로고침하지 않아도 바로 나옵니다([방법](docs/live-seats.md)). 알림은 고른 학년이 신청할 수 있는 날에만 보내고, 그 전에 난 자리는 신청이 시작될 때까지 남아 있으면 그때 보냅니다. 과목은 학교 조회 화면처럼 표로도 보고, 영역·학과·강의언어 같은 조건으로 거를 수 있습니다. 내 시간표를 넣어 빈 시간에 맞는 과목을 찾거나, 과목마다 언제 자리가 났는지 그래프로 볼 수도 있습니다. 시간표는 기기에만 저장하고 서버로 보내지 않습니다. 알림이 안 오거나 잘못 왔을 때는 `/inquiries`에서 사진을 붙여 문의하고, `/privacy`에서 저장한 정보를 모두 지울 수 있습니다.

주소: https://yeoseok.vercel.app

> 학생이 만든 비공식 서비스입니다. 숙명여자대학교가 운영하지 않으며, 화면에 나오는 과목은 모두 가짜 예시입니다.

## 폴더

- `web`: 화면 (React, TypeScript, Vite)
- `server`: 서버 (Java 26, Spring Boot. 내 컴퓨터에서는 H2, 배포한 서버에서는 MySQL)
- `deploy`: 서버를 가상 컴퓨터에 올리는 파일
- `docs`: [속도를 잰 기록](docs/performance.md), [2주마다 하는 일과 배포 전 점검표](docs/every-two-weeks.md), [릴리스 노트](docs/releases.md)
- `tools/semester`: 새 학기로 바꾸는 도구 (Python)

## 실행

화면과 서버를 둘 다 켜야 과목이 보입니다.

화면: http://localhost:5173

```bash
cd web
npm install
npm run dev
```

서버: http://localhost:8080/api/courses

```bash
cd server
./gradlew bootRun
```

Docker가 있으면 배포한 서버와 같은 MySQL까지 한 번에 켤 수 있습니다. 이때는 `./gradlew bootRun` 대신 이 명령만 씁니다.

```bash
docker compose up --build
```

Docker를 쓰지 않으면 찜은 `server/data` 폴더의 DB 파일에 저장됩니다. 이 폴더는 깃허브에 올리지 않습니다.

알림을 보내려면 `server/.env.example`을 `server/.env`로 복사하고 열쇠를 채웁니다. 열쇠가 없으면 알림만 꺼진 채로 켜집니다.

`/admin`은 관리자 화면입니다. `server/.env`의 `ADMIN_KEY`(20자 이상)로 로그인하면 여석을 마지막으로 확인한 시각, 실패한 횟수, 보낸 알림 수를 보고, 잘못된 알림이 나갈 때 모든 알림을 멈출 수 있습니다. 문의에 답변하고 공지를 쓰는 것도 여기서 합니다. 로그인은 2주 동안 유지되고, `ADMIN_KEY`를 바꾸면 모두 풀립니다.

새 학기 과목과 수강신청 날짜는 `tools/semester`의 도구로 바꿉니다. 날짜만 넣을 때는 `server/src/main/resources/db/migration`의 `V6__insert_2026_2_periods.sql`을 본떠 다음 번호의 파일을 만들어도 됩니다.

## 테스트

깃허브에 올리면 자동으로 돌아갑니다.

```bash
cd server
./gradlew test        # 서버 규칙
./gradlew testMysql   # 같은 테스트를 진짜 MySQL로 (Docker가 있어야 함)
```

```bash
cd web
npm test          # 화면 조각
npm run e2e       # 서버와 화면을 켜고 크롬으로 직접 눌러보기
```

버튼이나 과목 카드 같은 부품을 하나씩 따로 보려면 Storybook을 켭니다. http://localhost:6006

```bash
cd web
npm run storybook
```

PR을 올리면 화면 파일의 크기 변화와 서버 테스트가 확인한 코드의 비율이 댓글로 달립니다.

커밋하기 전에 비밀 열쇠가 섞였는지, 화면 코드에 틀린 곳이 없는지 저절로 보게 하려면 처음 한 번 켭니다.

```bash
git config core.hooksPath .githooks
```

## 배포

화면은 main에 합치면 Vercel이 알아서 올립니다. `/api`로 시작하는 주소는 `web/vercel.json`이 서버로 넘깁니다.

서버는 Git Bash에서 아래 명령으로 올립니다. 접속 열쇠(`~/.ssh/seat-alert`)가 있고, Azure 방화벽에 지금 인터넷 주소가 등록돼 있어야 합니다.

```bash
bash deploy/deploy.sh
```

가상 컴퓨터를 새로 만들었을 때만 `deploy/setup.sh`를 그 컴퓨터에서 한 번 실행하고, `/opt/seat-alert/.env`를 `server/.env.example`을 보고 채운 다음, DB 비밀번호를 `sudo set-db-password`로 넣습니다.

## 오류 보기

배포한 화면과 서버에서 난 오류는 [Sentry](https://sentry.io)에 모입니다. 화면은 Vercel의 `VITE_SENTRY_DSN`, 서버는 `.env`의 `SENTRY_DSN`에 보낼 주소를 넣고, 비어 있으면 아무것도 보내지 않습니다. 쿠키, 기기 번호, 알림 주소, 검색어는 보내기 전에 빼고, 인터넷 주소와 접속한 위치는 Sentry가 저장하지 않게 했습니다.

서버가 남긴 기록은 Git Bash에서 봅니다.

```bash
bash deploy/logs.sh       # 최근 하루의 경고와 오류
bash deploy/logs.sh all   # 최근 200줄 모두
```
