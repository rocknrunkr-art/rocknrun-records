# 락앤런 기록실 (아임웹용 기록 DB)

엑셀 기록 → 공개용 JSON → GitHub Pages → 아임웹 코드 위젯으로 보여 주는 구조입니다.

```
[홈페이지 기록업로드 폴더의 업로드 양식 엑셀] + [대회·코스 정보.xlsx]
        │  npm run build
        ▼
docs/data/*.json  (이름·성별·연령대·기록·순위만. 연락처·이메일·생년월일 없음)
        │  git push  → GitHub Pages
        ▼
아임웹 페이지의 코드 위젯 (embed.js 한 줄)
```

## 파일

| 위치 | 내용 |
|---|---|
| `config.json` | 이름 가림 여부(`maskNames`), 기록 삭제 요청 문의처(`privacyContact`) |
| `config.local.json` | 이 PC에만 있는 설정: 업로드 폴더, 대회·코스 정보 파일 경로 (GitHub에 올리지 않음) |
| `.secret` | 선수 식별용 비밀값. **지우거나 바꾸면 안 됨**, GitHub에 올리지 않음 |
| `scripts/init-meta.cjs` | 새 업로드 파일의 대회·코스를 `대회·코스 정보.xlsx`에 추가 |
| `scripts/build.cjs` | 엑셀 → `docs/data` JSON |
| `docs/embed.js`, `embed.css` | 아임웹에 들어가는 화면 |
| `docs/index.html` | 미리보기 페이지 |

입력 엑셀은 기존 홈페이지 업로드 양식 그대로입니다(시트 = 코스, 1행 CP 이름, 2행 영문 머리글, 3행 코스 표시, 4행부터 선수).
- 완주: 칩기록(또는 출발·완주 시각)이 있고 메모에 DNF/DSQ가 없음
- 메모 `DNF …`, `DSQ …` → 미완주 사유, `팀: …` → 릴레이 팀, `반려견: …` → 반려견 이름

## 새 대회 기록 올리기

1. 업로드 양식 엑셀을 `홈페이지 기록업로드` 폴더에 넣는다
2. `npm run meta` → `대회·코스 정보.xlsx`에 새 줄이 생김. 코스계열코드·회차·단축 여부를 확인·수정
3. `npm run build`
4. `npm run serve` → http://localhost:5178 에서 확인
5. GitHub에 올리기: `git add -A && git commit -m "기록 갱신" && git push`
6. 아임웹 코드의 `?v=` 숫자를 날짜로 바꾸면 방문자 브라우저가 새 데이터를 바로 받음

## 아임웹에 넣는 코드

탭 4개 전체:
```html
<div class="rr-app" data-view="all" data-series="JTR"></div>
<script src="https://<GitHub계정>.github.io/rocknrun-records/embed.js?v=20261218"></script>
```
화면 하나만: `data-view`를 `stats`(통계) · `hof`(명예의 전당) · `search`(기록 찾기) · `cp`(CP 예상)로.
처음 열릴 대회: `data-series` = JTR · CV(쿨밸리) · NH(남해) · CANI(캐니크로스) · RF(레드푸드) · YS(여수) · NIGHT(나이트트레일) · JA(진안).
특정 선수 바로 열기: 페이지 주소 뒤에 `#rr=search:홍길동`.

## 2022~2023 보충분

`★장수트레일레이스 전체 기록★` 엑셀의 2022~2023 시트(1회 38K-J, 프리 20K, 2회 20K·38K-J, 서바이벌 70K)는 업로드 양식이 없어서
`node scripts/legacy-jtr.cjs <전체기록.xlsx> <홈페이지 기록DB/보충 업로드(2022-2023)>` 로 업로드 양식을 만들어 씁니다(이미 만들어 둠).
생년월일이 없는 대회는 연락처·이름으로 다른 대회 기록과 맞춰 같은 선수로 연결합니다. 맞출 수 없으면 따로 남습니다.

## 기록 공개를 원하지 않는 참가자
업로드 엑셀에서 그 사람 줄의 memo 칸에 `비공개`를 적고 `기록올리기.cmd`를 실행합니다. 이름이 '비공개'로 바뀌고 내 기록 찾기·명예의 전당에서 빠집니다(출발·완주 인원 통계에는 남음). 기록 자체를 지우려면 그 줄을 삭제합니다.
