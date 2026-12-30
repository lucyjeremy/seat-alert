# 2주마다 하는 일

## 1. 써본 사람 의견 모으기

세 명이면 됩니다. 옆에서 쓰는 모습을 보고, 도와주지 않고 막히는 곳을 적습니다.

- 처음 연 화면이 무엇을 하는 곳인지 10초 안에 말할 수 있나요?
- 과목을 찾아서 찜하고 알림을 켜보세요. (어디서 멈추는지 보기)
- 알림이 왔다고 치고, 그다음에 무엇을 할 것 같나요?
- 하나만 고칠 수 있다면 무엇을 고치겠어요?

문의(`/admin`)와 [Sentry](https://sentry.io)에 쌓인 것도 같이 봅니다.

## 2. 배포 전 점검표

- [ ] PR의 자동 검사가 모두 통과했다
- [ ] 첫 화면 파일 크기 댓글에 크게 늘어난 것이 없다
- [ ] 저장하는 정보가 바뀌었으면 `/privacy`의 글도 고쳤다
- [ ] 화면이 새 서버 주소를 부르면 **서버를 먼저** 올린다 (`bash deploy/deploy.sh`)
- [ ] main에 합치고 1분 뒤 새 화면이 떴다
- [ ] 진짜 주소에서 찜하고, 10초 안에 여석이 나왔다
- [ ] 진짜 주소에서 F12의 Network를 열면 `seats/stream`이 200으로 열려 있다 (여석을 바로 받는 연결)
- [ ] `/admin`에서 마지막 확인 시각이 방금이다
- [ ] `bash deploy/logs.sh`에 처음 보는 오류가 없다
- [ ] `releases.md`에 바뀐 것을 적었다

수강신청이 시작하기 전날에는 더 봅니다.

- [ ] 수강신청 날짜와 학년이 학교 공지와 같다 (첫 화면의 '수강신청 기간')
- [ ] 내 폰에서 시험 알림이 온다
- [ ] '모든 알림 멈추기'를 눌러보고 다시 켰다
- [ ] Sentry의 '서버가 켜져 있는지 확인'이 켜져 있다
- [ ] 수강신청 중에는 배포하지 않는다

## 3. 문제가 생겼을 때

1. 잘못된 알림이 나가면 `/admin`에서 **모든 알림 멈추기**부터 누릅니다.
2. `bash deploy/logs.sh`와 Sentry를 봅니다.
3. 새 버전 때문이면 전 버전으로 되돌립니다. 배포할 때마다 전 버전이 서버에 남습니다.

```bash
ssh -i ~/.ssh/seat-alert azureuser@seat-alert-7k3m.eastasia.cloudapp.azure.com \
  'sudo install -o root -g seatalert -m 640 /opt/seat-alert/previous.jar /opt/seat-alert/seat-alert.jar && sudo systemctl restart seat-alert'
```

화면은 Vercel의 Deployments에서 전 배포를 골라 'Instant Rollback'을 누릅니다.

DB 표를 바꾼 버전에서 되돌릴 때는 전 버전이 새 표에서도 켜지는지 먼저 봅니다. 칸이나 표를 더하기만 했으면 괜찮습니다.

## 4. 돌아보기

- 잘된 것 하나
- 막혔던 것 하나, 왜 막혔나
- 다음 2주에 할 것 하나
