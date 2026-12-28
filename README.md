# 여석 알림

찜해둔 과목의 여석이 0에서 늘어나면 폰으로 알려주는 웹입니다. 수강신청을 대신 해주지는 않습니다. 지금은 로그인 없이 과목을 찜하면 1분마다 가짜 여석을 확인하고, 0에서 늘어나면 웹 푸시로 알리는 것까지 만들었습니다. 알림은 고른 학년이 신청할 수 있는 날에만 보냅니다.

> 학생이 만든 비공식 서비스입니다. 숙명여자대학교가 운영하지 않으며, 화면에 나오는 과목은 모두 가짜 예시입니다.

## 폴더

- `web`: 화면 (React, TypeScript, Vite)
- `server`: 서버 (Java 26, Spring Boot, H2)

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

찜은 `server/data` 폴더의 DB 파일에 저장됩니다. 이 폴더는 깃허브에 올리지 않습니다.

알림을 보내려면 `server/.env.example`을 `server/.env`로 복사하고 열쇠를 채웁니다. 열쇠가 없으면 알림만 꺼진 채로 켜집니다.

잘못된 알림이 나가면 `/admin` 화면에서 모든 알림을 멈출 수 있습니다. `server/.env`의 `ADMIN_KEY`가 필요합니다.

새 학기 수강신청 날짜는 `server/src/main/resources/db/migration`의 `V6__insert_2026_2_periods.sql`을 본떠 다음 번호의 파일을 새로 만들어 넣습니다.

서버 테스트

```bash
cd server
./gradlew test
```
