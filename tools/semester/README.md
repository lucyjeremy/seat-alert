# 새 학기로 바꾸는 도구

지난 학기 과목과 자리 기록을 보관하고, 새 학기 과목과 수강신청 날짜를 넣습니다. 찜은 지난 학기 과목을 가리키니 지웁니다. 기기, 학년, 알림 주소는 그대로 둡니다.

**그냥 실행하면 연습만 합니다.** 끝까지 해본 다음 모두 되돌리고, 무엇이 바뀔지 보여줍니다. 중간에 하나라도 실패하면 아무것도 바뀌지 않습니다.

> 학교의 실제 과목 파일은 깃허브에 올리지 않습니다. 이 폴더에서는 `example`에 있는 가짜 예시 말고는 CSV가 올라가지 않게 막아뒀습니다. 학교 자료를 쓰려면 먼저 허락을 받아야 합니다.

## 준비 (처음 한 번)

```bash
cd tools/semester
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
```

## 파일 만들기

칸 이름은 `example/courses.csv`, `example/periods.csv`와 같아야 합니다. 엑셀에서 'CSV UTF-8'로 저장하면 됩니다. 순서는 상관없고, 다른 칸이 더 있어도 됩니다. 교수법, 수강자격처럼 학교 조회 화면에 있는 나머지 칸도 같은 이름으로 넣으면 화면에 나옵니다. '영역'만 학교 화면의 열이 아니라 검색 칸에 있는 이름(예: 교선핵심1영역)입니다.

날짜 파일의 '조건'은 일부 학생만 신청할 수 있는 기간에만 적습니다. 누구나 신청할 수 있으면 비워 둡니다. 조건을 적은 기간에 알린 자리가 조건 없는 기간에도 남아 있으면 한 번 더 알립니다.

## 바꾸기

DB는 가상 컴퓨터에서만 접속되니, 먼저 창 하나에서 문을 이어둡니다. `DB주소`는 Azure의 MySQL 서버 이름입니다.

```bash
ssh -i ~/.ssh/seat-alert -N -L 3307:DB주소:3306 azureuser@seat-alert-7k3m.eastasia.cloudapp.azure.com
```

다른 창에서 연습부터 합니다. 비밀번호는 화면에 보이지 않습니다.

```bash
.venv/Scripts/python switch_semester.py --semester 2027-1 --old-semester 2026-2 --courses 새과목.csv --periods 날짜.csv --reset-grade --user DB계정
```

숫자가 맞으면 끝에 `--really`를 붙여 진짜로 바꿉니다. 새 학기를 한 번 더 적어야 시작합니다. `--reset-grade`는 학년이 올라가는 1학기에만 붙입니다.

바꾼 뒤 화면에는 길게는 20분까지 지난 과목이 보일 수 있습니다. 브라우저와 Vercel이 과목 목록을 10분씩 갖고 있기 때문입니다.

바꾼 뒤에는 가상 컴퓨터에서 서버를 다시 켭니다. 서버가 지난 학기 과목의 여석을 메모리에 갖고 있어서, 안 켜면 열린 화면에 계속 보냅니다.

```bash
sudo systemctl restart seat-alert
```

## 날짜만 넣기

과목은 이미 바꿨고 수강신청 날짜만 나중에 나왔을 때는 이 도구를 다시 돌리지 않습니다. 다시 돌리면 그동안 한 찜이 모두 지워집니다. `server/src/main/resources/db/migration`의 `V6__insert_2026_2_periods.sql`을 본떠 다음 번호의 파일을 만들고 서버를 배포하면 들어갑니다. `note`는 위의 '조건'과 같습니다. 알림을 보내는 기간이고 누구나 신청할 수 있으면 `null`로 둡니다. 다른 안내를 적으면 모두에게 알림이 한 번 더 갑니다.

## 테스트

```bash
.venv/Scripts/python -m unittest
```
