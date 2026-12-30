# 바뀐 여석을 화면에 바로 보내기

2026-12-30에 설계하고 만들었습니다. 만들기 전에 서버·화면·운영 세 방향에서 빈틈을 찾아 고친 설계입니다. 아직 배포하지 않았습니다.

## 무엇을 하나

지금 화면은 1분마다 여석을 받습니다. 1초마다 받으면 Vercel 무료 한도(한 달 100만 번)를 금방 다 씁니다. 그래서 거꾸로, **여석이 바뀔 때 우리 서버가 열린 화면에 알려줍니다**(SSE: 연결을 하나 열어두고 서버가 필요할 때만 보내는 방식).

- 목표: 찜한 과목의 여석이 바뀌면 1초쯤 안에 화면에 나옵니다.
- 화면 500개가 동시에 열려 있어도 버텨야 합니다. 서버는 CPU 2개, 메모리 836MB(남는 것 310MB쯤), 자바 메모리 256MB입니다.
- **푸시 알림은 이 기능 때문에 늦어지거나 빠지면 안 됩니다.**
- 연결이 안 되면 지금처럼 1분마다 받습니다.

## 길

화면(`https://yeoseok.vercel.app`)이 `https://seat-alert-7k3m.eastasia.cloudapp.azure.com/api/seats/stream`에 `EventSource`로 바로 연결합니다. Vercel을 거치지 않고, 쿠키도 보내지 않습니다. `GET /api/seats`는 그대로 둡니다.

## 서버

`seat/SeatStream` 하나가 메모리에 `latest`(과목별 마지막 여석)를 갖고 있습니다. 켤 때 `CourseRepository.findCheckedSeats()`로 채우고, 이때 `watched`는 모두 false입니다.

### 보내는 것

`SeatResponse`에 `boolean watched`(지금 서버가 확인하는 과목인가)를 더합니다. `/api/seats`에도 같이 나갑니다.

| 이름 | 언제 | 내용 |
| --- | --- | --- |
| `seats` | 연결하자마자 | `{checkedAt, seats: [전체]}` |
| `changes` | 여석, unknown, watched 중 하나가 바뀔 때 | `{checkedAt, seats: [바뀐 과목]}` |
| `ping` | 20초마다 | `{checkedAt}` |

`checkedAt`은 확인하는 과목이 모두 읽혔거나 이미 unknown이었던 마지막 확인 시각입니다. 그런 확인이 없었으면 null입니다.

### `publish()` 규칙

`SeatChecker.check()`가 여석을 저장한 바로 뒤, 알림을 보내기 전에 부릅니다.

1. **부르는 곳을 `try/catch (RuntimeException)`으로 감쌉니다.** 여기서 예외가 나가면 DB에는 이미 새 숫자가 있어서, 다음 확인에서 차이가 안 보이고 그 푸시는 영영 안 갑니다. 이어서 실패하면 처음 한 번만 `log.error`로 남깁니다(Sentry는 한 시간에 20개까지).
2. **보낼 값은 이번에 읽은 `seats` 맵과 이번 확인 시각으로 만듭니다.** 손에 있는 `Course` 객체는 저장한 뒤에도 옛 숫자입니다. 이번에 못 읽은 과목만 `Course`의 값을 씁니다.
3. 이번에 못 읽었고 `seatsCheckedAt`도 null인 과목은 뺍니다(`/api/seats`와 같은 규칙).
4. **`latest`는 차이가 없어도 `checkedAt`까지 늘 새것으로 바꿉니다.** 비교는 무엇을 보낼지만 정합니다. 안 그러면 몇 시간째 그대로인 과목이 옛 시각으로 나가서, 화면이 '확인 안 한 과목'으로 봅니다.
5. `watched=true`는 이번에 읽혔거나 `latest`에서 이미 true인 과목에만 붙입니다. 찜이 풀린 과목은 false로 한 번 보냅니다.

### 연결 하나하나

- 등록과 `seats` 만들기는 `publish()`와 같은 잠금 안에서 합니다. 그 사이의 변화를 놓치지 않습니다.
- **첫 `seats`는 컨트롤러(요청 스레드)에서 `emitter.send()`로 먼저 넣고, 그다음에 그 연결의 가상 스레드를 시작합니다.** 순서가 바뀌면 Spring Security가 헤더를 쓰는 것과 겹쳐서 보안 헤더가 가끔 빠집니다(시험에서 6,000번 중 3번).
- 연결마다 우편함이 하나 있고, 밀린 변화는 과목 번호로 합칩니다. 느린 화면 하나가 `publish()`나 다른 화면을 막지 않습니다.
- **보내기와 닫기는 그 연결의 가상 스레드만 합니다.** 서버 종료와 `onCompletion`은 우편함에 '끝' 표시만 넣습니다. `IOException`과 `IllegalStateException`은 조용히 끝내고, 그 밖의 예외는 한 번만 남깁니다. `completeWithError`는 쓰지 않습니다.
- 30분이 되면 가상 스레드가 스스로 닫습니다(우편함을 기다리는 시간을 남은 수명으로). emitter 시간 제한은 1분 더 길게 두고 `onTimeout(emitter::complete)`를 붙입니다. 시간 제한으로만 닫으면 연결마다 WARN이 두 줄씩 남습니다.
- 자리는 1,000개(설정값)이고 연결할 때 한 번에 잡습니다. 넘으면 503입니다. 반납은 `onCompletion`과 가상 스레드의 `finally` 양쪽에서, 목록에서 빼는 데 성공한 쪽만 합니다. 첫 쓰기 전에 끊긴 연결은 `onCompletion`이 안 불립니다.
- `ping`은 `SeatStream`의 전용 스레드가 보냅니다. **`@Scheduled`는 쓰지 않습니다.** 스레드가 하나뿐이라 푸시를 보내는 동안 멈춥니다.
- `retry:`는 2~10초 사이의 무작위 값입니다.
- `ContextClosedEvent`에서 모든 우편함에 '끝'을 넣고 새 연결을 안 받습니다.

### 응답 헤더

- **`Cache-Control: no-store, no-transform`.** 이게 없으면 Caddy가 연결마다 압축기를 하나씩 붙잡습니다. 소스로 계산하면 하나에 1.3MB쯤이라, 500개면 서버 메모리가 바닥납니다.
- CORS는 이 주소만, GET만, 설정에 적은 출처(기본값 `https://yeoseok.vercel.app`)만 허용합니다. 쿠키는 허용하지 않습니다.

### Caddy

학생이 화면을 닫을 때마다 Caddy가 인터넷 주소가 든 경고를 남깁니다. 개인정보 안내와 달라지므로 `deploy/Caddyfile` 맨 위에 넣습니다.

```
{
	log {
		format filter {
			request>remote_ip delete
			request>client_ip delete
			request>headers delete
		}
	}
}
```

## 화면

`lib/liveSeats.ts` 하나가 연결을 맡습니다. `useCourses()`를 쓰는 곳이 여럿이어도 연결은 하나입니다(쓰는 곳 수를 세고 `useSyncExternalStore`로 알림).

- **주소는 `location.hostname`으로 고릅니다.** `yeoseok.vercel.app`이면 Azure 주소, `localhost`와 `127.0.0.1`이면 같은 주소의 `/api/seats/stream`, **그 밖이면 연결하지 않습니다.** `web/.env.production`은 `.gitignore`와 pre-commit이 막아서 쓸 수 없습니다. 모르는 곳에서 같은 주소로 연결하면 Vercel을 거쳐 한도를 씁니다.
- `EventSource`가 없으면(jsdom) 연결하지 않습니다.
- `seats`는 통째로 넣고, `changes`는 과목 번호로 합치고, `ping`은 `watched`이고 unknown이 아닌 과목의 시각만 올립니다(`changes`의 `checkedAt`도 뜻이 같아서 똑같이 올립니다). 시각은 뒤로 가지 않게 늦은 쪽을 씁니다.
- **live는 '연결됨'이고 받은 `checkedAt`이 2분 안일 때만입니다.** null이거나 더 오래됐으면 live가 아닙니다. 안 그러면 서버의 확인이 멈춰도 '자리 있음'이 30분쯤 남습니다.
- `ping`의 시각이 전보다 새것이 아니면 `setQueryData`를 부르지 않습니다. 부를 때마다 1분 타이머가 처음부터 다시 돌아서, 1분마다 받기가 영영 안 돌아옵니다.
- 받을 때마다 오르는 숫자를 스냅샷에 넣어, 데이터가 같아도 시간이 지난 것을 다시 그립니다.
- live인 동안 `refetchInterval`과 창을 다시 볼 때 받기를 끕니다. **`['seats']`의 `queryFn`은 시작할 때와 끝났을 때(성공이든 실패든) live이고 캐시가 있으면 캐시를 돌려줍니다.** 이러면 6초 뒤 다시 받기도 저절로 요청을 안 보내고, 늦게 실패한 요청이 경고를 띄우지 않습니다.
- 탭이 숨으면 닫고, 보이면 다시 엽니다.
- 45초 동안 아무것도 안 오면 live를 끄고, 닫고 다시 연결하면서 `['seats']`를 한 번 다시 받습니다.
- `EventSource`가 CLOSED(502, 503, CORS)로 끝나면 스스로 다시 연결하지 않습니다. 한 번이라도 연결됐었으면 처음 2분은 10~15초(무작위)마다, 그 뒤와 처음부터 안 될 때는 30초에서 5분까지 늘려가며 다시 겁니다. 이때는 `['seats']`를 다시 받지 않습니다(꺼진 서버에 한꺼번에 몰림).
- 과목 화면의 자리 기록은 마지막 기록이 지금 여석과 다르고 `seatsCheckedAt`이 더 늦으면, 지금 여석을 끝에 붙여서 그립니다. 안 그러면 '자리 없음'과 '아직 있어요'가 1분쯤 같이 보입니다.

같이 고칠 파일

- `web/vercel.json`: CSP의 `connect-src`에 Azure 주소
- `web/vite.config.ts`: preview 허용 목록의 `seats`를 `seats(/stream)?`로
- `web/src/components/PrivacyPage.tsx`: 화면이 우리 서버에도 바로 연결된다는 것
- `docs/every-two-weeks.md` 점검표: 진짜 주소에서 `seats/stream`이 200으로 열려 있다
- `tools/semester/README.md`: 바꾼 뒤 서버를 다시 켠다 (`sudo systemctl restart seat-alert`)
- `docs/performance.md`, `docs/releases.md`

## 시험

서버

- [x] 바뀐 것만 나가고, `latest`의 시각은 늘 새것이다 (여석이 6분 넘게 그대로여도)
- [x] `publish()`가 예외를 던져도 푸시가 간다
- [x] `@Transactional` 없이 `check()` 한 번으로 새 숫자가 나간다
- [x] 한 번도 못 읽은 과목은 안 나간다
- [x] 느린 연결, 1,000개 한도, 일찍 끊긴 연결의 자리 반납, 서버 종료
- [x] 진짜 HTTP로 읽기: `Cache-Control`, 보안 헤더(수백 번 연결), CORS(허용한 출처와 아닌 출처)
- [x] 끊김, 시간 제한, 종료에서 WARN과 ERROR가 0줄

화면

- [x] 가짜 `EventSource`로 위의 규칙 하나하나
- [x] Azure 주소가 `vercel.json`의 첫 rewrite와 같고 CSP에도 있다
- [x] e2e: 새로고침 없이 5초 안에 여석이 바뀐다

부하

- [x] 자바 256MB, CPU 2개에서 화면 500개와 1,000개: 전달 시간, 메모리, 확인 한 번에 걸리는 시간
- [ ] 배포한 뒤 진짜 서버에서 500개: `Content-Encoding`이 없는지, Caddy와 자바의 메모리, 기록에 인터넷 주소가 없는지

## 알고도 남겨두는 것

- 화면을 닫은 것은 다음에 보낼 때 알아챕니다. 바뀌는 여석이 없으면 길게는 `ping` 두 번(40초쯤) 동안 자리를 차지합니다.
- 푸시를 보내는 동안에는 다음 확인이 늦어져서, 자리가 난 직후의 변화는 화면에도 몇 초 늦을 수 있습니다(1,000명에게 보내는 데 3.6초).
- 서버가 두 대가 되면 여석을 확인하는 한 대에 연결된 화면만 바로 바뀝니다. 지금은 한 대입니다.
- 한 사람이 일부러 1,000자리를 다 차지할 수 있습니다. 그래도 나머지는 지금처럼 1분마다 받습니다. 인터넷 주소마다 제한을 두면 학교 와이파이를 같이 쓰는 학생들이 막혀서 넣지 않습니다.
- 학교 여석을 붙이면 과목 몇 개만 못 읽는 일이 생깁니다. 그때 `ping`에 못 읽은 과목 번호를 넣을지 다시 봅니다.

## 올리는 순서

서버(`bash deploy/deploy.sh`)를 먼저 올리고, 그다음에 main에 합칩니다. 배포는 접속 열쇠가 있는 컴퓨터에서만 됩니다.
