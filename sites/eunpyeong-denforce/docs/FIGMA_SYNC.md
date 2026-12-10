# FIGMA_SYNC.md — 피그마 ↔ 사이트 동기화 + 프로구단급 리디자인 (D-066, D-067)

> 총괄 세션이 관리하는 작업 계획서. 기능 세션과 디자인 세션은 이 문서를 기준으로 일하고, 바꿀 것이 있으면 총괄에게 보고한다.
> 사이트 규칙(AGENTS.md, docs/)이 먼저다 — 특히 토큰 밖 색 금지(tokens.css), 화면 글에 중간점(·) 금지(BR-024), 비밀 키 금지(SECURITY_GUIDELINES).

## 목표 (소유자 2026-11-09)

1. **디자인 시스템**: 사이트의 색/글꼴/간격/라운드와 부품(헤더, 푸터, 카드, 버튼, 표, 관리자 입력칸)을 피그마 변수와 컴포넌트로 만들고, 코드와 같은 값을 유지한다.
2. **화면(UX) 전체 — 프로구단급 리디자인 (D-067, 소유자 2026-11-09 "스포츠 프로구단 기준으로 홈페이지 구축")**: 지금 사이트를 1:1로 옮기는 것이 아니라, 아래 '리디자인 기준'(프로구단 사이트 레퍼런스)대로 공개 화면 새 시안을 PC 1280 / 휴대폰 390 으로 만든다. 소유자 승인 후 사이트 코드에 반영(별도 작업). 관리자 화면은 지금 화면을 옮기는 정도(우선순위 낮음).
3. **콘텐츠 → 포스터** (보관 — D-070, 구단 공식 그래픽을 그대로 쓴다): 사이트 데이터(다음 경기, 경기 결과, 영입/작별 선수, 스폰서)로 피그마 포스터 템플릿(MATCH DAY, 경기결과, WELCOME, GOOD LUCK)을 채운다.

## 피그마 파일

- 파일: https://www.figma.com/design/d7A7Hc34KQ9jR2sDFkFaXI (fileKey `d7A7Hc34KQ9jR2sDFkFaXI`, 팀 'mot mot의 팀' Pro)
- 페이지 구성 (디자인 세션이 만든다):
  - `00 안내` — 이 파일 사용법, 동기화 날짜, 코드 위치
  - `00 References` — 프로구단 사이트 레퍼런스 캡처와 메모 (리디자인 기준의 근거)
  - `01 Foundations` — 변수 컬렉션 `Color`, `Space`, `Radius`, `Layout` (+ `Mode: Desktop / Mobile`), 글꼴 스타일
  - `02 Components` — 사이트 부품 (이름 = 코드 컴포넌트 이름, 아래 '부품 지도')
  - `03 Screens — Site` — 공개 페이지 리디자인 시안 PC/휴대폰 (+ 비교용 '지금 사이트' 캡처)
  - `04 Screens — Admin` — 관리자 화면 PC/휴대폰
  - `05 Posters` — 포스터 템플릿 컴포넌트 (1080×1350, 1080×1080)

## 무료로 되는 것 / 안 되는 것 (Pro 플랜)

- 피그마 REST API 로 **파일을 쓰는 것은 안 된다** (변수 쓰기 API 는 Enterprise). 피그마 수정은 ① Claude 세션의 Figma 연결(use_figma) 또는 ② 피그마 플러그인(사람이 버튼 한 번)으로만.
- Code Connect(피그마 부품 ↔ 코드 연결 표시)는 Organization 이상일 수 있다 — 기능 세션이 확인하고, 안 되면 `docs/FIGMA_SYNC.md` 부품 지도 표로 대신한다.
- 사이트 → 피그마 자동 반영(사람 없이)은 불가. 대신 **사이트가 데이터를 공개 JSON 으로 내보내고**, 피그마 플러그인이 그걸 읽어 채운다.

## 역할

| 세션 | 맡는 것 | 작업 브랜치 |
|---|---|---|
| 총괄 (이 세션) | 계획, 기준 문서, 두 세션 결과 검토, 합치기, 운영 배포 승인 요청, 소유자 보고 | `claude/tender-keller-fd45tu` |
| 기능 | 토큰 내보내기/검사 스크립트, 포스터용 공개 JSON, 피그마 플러그인 코드, 테스트 | `claude/figma-sync-feature` |
| 디자인 | 피그마 파일 (Foundations, Components, Screens, Posters), 피그마 쪽 이름/구조 | `claude/figma-sync-design` (피그마 작업 기록만) |

두 세션 모두 `claude/tender-keller-fd45tu` 에서 출발한다 (사이트 코드가 아직 main 에 없다). 운영 배포/운영 DB 변경은 하지 않는다 — 총괄이 소유자 승인 받아서 한다.

## 맞물리는 약속 (두 세션이 같이 쓰는 것)

### A. 토큰 파일 — `sites/eunpyeong-denforce/design/tokens.json` (기능 세션이 만든다)
- 출처는 `src/styles/tokens.css` (코드가 기준). 스크립트가 tokens.css → tokens.json 을 만든다.
- 모양: W3C Design Tokens 형식. 그룹 `color`, `space`, `radius`, `layout`, `font`. 반응형 값(720px 이하)은 `$extensions.mobile`.
- 이름 규칙: CSS `--c-blue` → `color/blue`, `--radius-s` → `radius/s`, `--gutter` → `layout/gutter`. 디자인 세션은 피그마 변수 이름을 이 경로 그대로 쓴다.
- 검사: 피그마에서 내보낸 변수 JSON(플러그인 '토큰 내보내기')과 tokens.json 이 다르면 테스트가 실패해 알려 준다.

### B. 포스터 데이터 — 공개 JSON `GET https://eunpyeong-fs.com/api/figma/feed` (기능 세션이 만든다)
- 이미 홈페이지에 공개된 정보만 (비공개 글, 관리자 정보, 개인정보 없음). 캐시 1분.
- 내용: `nextMatch`, `lastResult`, `recentSignings`(WELCOME), `recentFarewells`, `sponsors`, `club`(이름, 엠블럼 주소).
- 디자인 세션의 포스터 템플릿 텍스트/이미지 레이어 이름 = JSON 필드 이름 (`#opponent`, `#kickoff`, `#venue`, `#round`, `#playerName`, `#playerNumber`, `#playerPhoto` …). 기능 세션이 확정해서 이 문서에 표로 적는다.

#### B-1. 응답 모양 (확정, `version: 1` — 코드 `src/lib/figma-feed.ts`, 라우트 `src/app/api/figma/feed/route.ts`)

```
{ version, generatedAt, club, nextMatch | null, lastResult | null, recentSignings[], recentFarewells[], sponsors[] }
```

- 다음 경기 = 상태 '예정' 경기 중 시작 시각이 가장 이른 것(홈/원정 모두, BR-003). 결과 = 상태 '종료'이고 점수가 있는 가장 최근 경기.
- 영입/작별 = 최근 180일 구단뉴스 제목에서 읽는다(관리자 알림과 같은 규칙, `parseRosterNews`). **소식 하나에 한 사람**(같은 이름도 합치지 않음 — 동명이인 BR-025), 최근 소식 먼저, 각 최대 10명. 명단 정보(등번호/포지션/사진)는 사람이 확실할 때만: 작별은 붙이지 않는다(남은 같은 이름 선수는 다른 사람), 선수 영입은 제목의 이름 바로 앞 포지션 낱말(골레이로/픽소/아라/피보)과 포지션이 같은 활동 선수가 딱 한 명일 때, 스태프 영입은 제목에 '이름 직책'이 있는 스태프가 딱 한 명일 때. 그 밖에는 이름과 소식 사진(`newsImage`)만.
- 주소는 모두 절대 주소. 값이 없으면 글자는 `""`, 이미지는 `null`. 개인정보(생년월일, 키), 비공개 글, 관리자 정보는 넣지 않는다.
- 응답 헤더: `Access-Control-Allow-Origin: *`(플러그인 iframe 출처가 null), `Cache-Control: public, max-age=60, s-maxage=60`.

#### B-2. 필드 = 레이어 이름 (텍스트 레이어는 글자, `이미지` 표시는 사각형/프레임에 이미지 채우기)

| 묶음 | 필드 (레이어 이름은 앞에 `#`) | 예 |
|---|---|---|
| club (모든 포스터) | `clubName`, `clubNameEn`, `clubEmblem`(이미지), `clubUrl` | 서울은평 덴포스 |
| nextMatch (MATCH DAY) | `opponent`, `homeTeam`, `awayTeam`, `homeAway`, `date`, `time`, `kickoff`(ISO 원본), `venue`, `competition`, `round`, `matchLabel` | 용인지솔FS / HOME / 2026-11-15 (일) / 15:00 / 은평다목적체육관 / 2026-27 FK1리그 / 3R |
| lastResult (경기결과) | nextMatch 필드 전부 + `score`(홈 먼저 '3 : 2'), `homeScore`, `awayScore`, `scoreUs`, `scoreThem`, `result`(W/D/L), `resultLabel`(승/무/패), `scorers` | 2 : 3 / 승 / 원해연 2, 김민성 |
| recentSignings[i] (WELCOME), recentFarewells[i] (GOOD LUCK) | `playerName`, `playerNumber`, `position`(GK/FIXO/ALA/PIVO), `positionLabel`(아라 등, 스태프면 직책), `playerPhoto`(이미지), `newsImage`(이미지), `newsTitle`, `newsDate`, `newsUrl` | 김선빈 / 7 / ALA / 아라 |
| sponsors[i] (모든 포스터) | `sponsorLogo`(이미지), `sponsorName`, `sponsorTierLabel`, `sponsorTier` | 같은 이름 레이어가 여러 개면 등급 순서대로 하나씩 채운다 |

- 참/거짓 값 `nextMatch.isHome`, `lastResult.isHome`, `recentSignings[i].isStaff` 는 JSON 에는 있지만 **레이어용이 아니다** (플러그인이 '모르는 필드'로 건너뜀). 홈/원정 글자는 `homeAway` 를 쓴다.

#### B-3. 포스터 템플릿 ↔ 데이터 (플러그인 '포스터 채우기')

| `05 Posters` 템플릿 이름 (컴포넌트 또는 프레임) | 채우는 데이터 |
|---|---|
| `MATCH DAY` | nextMatch + club + sponsors |
| `경기결과` | lastResult + club + sponsors |
| `WELCOME` | 고른 recentSignings 한 명 + club + sponsors |
| `GOOD LUCK` | 고른 recentFarewells 한 명 + club + sponsors |

- 이름은 앞부분이 같으면 된다: `MATCH DAY`, `MATCH DAY 1080x1350`, `MATCH DAY / 1080x1080` 모두 MATCH DAY 템플릿. 크기 2종(1080×1350, 1080×1080)을 따로 만들어도 된다 — 플러그인은 크기마다 하나씩 채운다.
- 레이어 이름은 `#필드` 로 시작하면 된다(`#opponent`, `#opponent 2` 둘 다 opponent). 이미지 필드는 사각형/프레임/원 같은 도형 레이어에 둔다(이미지 채우기 Fill). 템플릿에 없는 필드는 건너뛰고, 데이터가 비면 글자는 비우고 이미지는 템플릿 그대로 둔다.
- 플러그인은 템플릿을 복제(컴포넌트면 인스턴스를 만든 뒤 떼어 냄)해 템플릿 오른쪽에 놓고 채운다. 원본 템플릿은 건드리지 않는다.

### C. 피그마 플러그인 — `sites/eunpyeong-denforce/figma-plugin/` (기능 세션이 만든다)
- 버튼: '포스터 채우기'(B 를 읽어 `05 Posters` 템플릿을 복제해 채움), '토큰 내보내기'(변수 → JSON 복사), '토큰 가져오기'(tokens.json → 변수), 'KFA 글꼴 적용'(Noto Sans KR → KFAGothic TTF).
- 네트워크는 eunpyeong-fs.com 만 (manifest networkAccess). 비밀 키 없음.
- 설치: 피그마 데스크톱 › Plugins › Development › Import plugin from manifest (소유자 안내는 총괄이 한다).

## Code Connect 확인 (기능 세션, 2026-11-09)

- 계정은 'mot mot의 팀' **Pro + Full 좌석** (Figma 연결 whoami 로 확인).
- 피그마 현재 문서: Code Connect 는 Professional 에서도 된다 — 단 **활성 라이브러리 1개, 프레임워크 1개**(우리는 React 하나라 맞음). 예전 포럼 답(Organization 이상만)과 다르다.
- 실제 연결은 아직 시험하지 못했다: 파일에 컴포넌트가 없고(`get_code_connect_map` 결과 빈 값), 연결을 만드는 것은 피그마 파일을 고치는 일이라 디자인 세션 몫이다.
- 디자인 세션 시험(2026-11-09): Header 세트(39:36) ↔ src/components/layout/Header.tsx 를 add_code_connect_map 으로 연결 시도 → 거절 "Code connections can only be made in libraries that are in Organization or Enterprise plans." 지금 Pro 플랜에서는 안 된다. **부품 지도 표만 쓴다.**
- 결정: 아래 **부품 지도 표를 기준으로 계속 쓴다.** 디자인 세션이 Components 를 만든 뒤 한 개(Header)로 Code Connect 를 시험해 되면 그때 더하고, 안 되면 표만 쓴다.

## 리디자인 기준 (총괄, 2026-11-09 — D-067)

> 근거: 프로구단 사이트 18곳 조사(전북, 울산, K리그, Arsenal, Man City, Liverpool, Real Madrid, Barça 풋살, Palma Futsal, LG, SK 나이츠 등, PC 1280 / 휴대폰 390 캡처), 운영 데이터 확인, 초안 3개(경기 / 브랜드 / 휴대폰과 운영) 채점과 합치기, 비판 검토 2회. 소유자 결정 반영: 프로급 리디자인(D-067), 글꼴은 KFA고딕만, 선수 상세 관련 소식(D-068).

### 입장과 원칙
- **메인 프레임은 프로구단급 리디자인 그 자체**(D-067, 소유자 선택). 레퍼런스 구조를 우리 데이터에 맞추고 지금안/제안안 두 벌로 그리지 않는다.
- 지금 결정과 다른 곳은 시안 옆에 [변경 D-034: 경기 카드 2장 → 3칸 띠]처럼 전 → 후, 새 관리자 입력칸은 [관리자 칸 필요: 무엇](yellow 바탕, black 글자, kfa/caption). 소유자가 주석마다 승인/거절. 지금 사이트는 03 '현재 사이트 (2026-11-09)' 50프레임이 있어 안 그린다.
- **바꾸지 않는 것**: D-036 두 줄 문구 "대한민국 풋살의 중심 / 서울은평 덴포스"와 폭 맞춤, 구단 이름 표기, BR-002 홈팀 왼쪽, BR-003 히어로 카드는 다음 홈경기, BR-008 출처 줄, BR-012 순위 열 순서, BR-019, BR-024 중간점 금지, BR-025 등번호 비움과 동명이인, BR-031 관련 소식, 1차 메뉴 6개와 2차 구성(D-002, D-054), 지금 접근성 수준.
- 원칙: ① 경기와 숫자가 주인공. 첫째 시선 D-036 문구, 둘째 NextMatchHero. 히어로 아래는 경기(MatchStrip)와 순위가 먼저, 스폰서 띠만 D-029 때문에 그 사이(PC 순위는 소식 옆 sticky). ② 검정과 흰색이 면, 파랑은 핵심 부품, 노랑은 점(D-005 '푸르댕댕'). ③ 없는 것은 안 그린다(번호 칸, 상대 엠블럼). ④ 비어도 안 무너진다(가득 / 일부 / 없음, 개막 전 / 시즌 중 / 휴식기).

### 범위와 순서
1. 01 Foundations → 02 Components(홈 부품부터).
2. 03 Screens Site: **홈 PC 1280 → 홈 휴대폰 390 → 총괄에게 보고하고 멈춘다**(총괄 검토, 소유자 승인 뒤 다음). 이어서 경기일정/결과 → 선수/선수 상세 → 순위 → 구단소식/기사 → 나머지.
3. 05 Posters는 홈 승인 뒤. 04 Screens Admin은 지금 화면 옮기기만(D-056, BR-027 노랑 유지, 나중). 00 안내, Header로 Code Connect 1회 시험.
- 프레임 이름 예 `Home / PC 1280 / 개막 전`. 섹션은 auto layout 자식으로 따로(순서 주석 거절 시 옮기기만). 색 이름은 color/ 생략.

### 정보 구조
- NAV 그대로, 모양만 PC MegaMenu와 휴대폰 전체 화면 메뉴.
- TeamSwitcher는 02에 한 장: 선수단, 경기일정 2차 탭 아래 "1군 / 유소년" 알약과 팀 하나뿐인 기본(안 보임)을 나란히. 메모: 팀 구분 열(DB 변경) 필요 [확인 I-019, D-002] [관리자 칸 필요: 선수/경기 팀 구분].

### 홈 PC 1280
폭 layout/container 1200. 전폭 색 면(Hero, MatchStrip, 선수단, Footer)과 SponsorMarquee는 사이 0, 색 면 안쪽과 흰 면 섹션 위아래는 layout/section-gap(72, 겹치면 한 번).
1. **TopBar 44**(black, D-042, D-047) + **Header 80**(D-052, 영문 kfa/header-en). **MegaMenu**: 전폭 black-soft, 1차 kfa/label yellow, 2차 kfa/body on-dark('메뉴 열림' 프레임).
2. **Hero** 640(layout/hero-h): 관리자 사진 + 그라데이션(왼쪽 아래 overlay-strong → 오른쪽 위 overlay-faint). 왼쪽 아래 윗글씨(kfa/label, yellow), 윗줄 kfa/hero-lead, 아랫줄 구단 이름 kfa/display, 두 줄 폭 같게(D-036). 기본 문구는 kfa/hero-lead 그대로. 최대 길이 프레임은 윗줄 크기를 덮어써 폭을 맞추고(체크리스트 4 예외, 'HeroTitle이 화면에서 크기 계산' 주석), 윗줄과 이름은 각 2줄까지(긴 줄끼리 맞춤, 이름이 2줄을 넘으면 display 크기도 덮어씀) [확인 D-036], 휴대폰도 520 안에서 NextMatchHero와 안 겹침.
3. **NextMatchHero**(히어로 오른쪽 아래 space/2xl): 400(layout/match-hero-w), blue, radius/l, 패딩 space/l, 오른쪽 아래 사선 삼각형 96(line-on-dark). 기본 글자, 숫자, [경기일정] 테두리, 초점은 on-blue. 'NEXT HOME MATCH'(kfa/label, yellow) + CompetitionTag / TeamCrest 56 둘 + 아래 팀 이름(kfa/body-s, 2줄까지, 줄임 금지), 홈팀 왼쪽, 우리 엠블럼은 bg 원 받침 / '12월 5일 (토) 14:00'(kfa/h3), '은평다목적체육관' + HOME / 버튼 2개 높이 44: [오시는 길] bg 바탕 blue 글자, [경기일정] 테두리.
   - 상태: 있음 / 다음 홈경기 없음(숨김). 결과 입력 전까지는 킥오프가 지나도 그 경기가 남는다(BR-003). **카운트다운은 넣지 않는다** (소유자 2026-11-09 "이거까진 필요 없을듯").
4. **MatchStrip**(black-soft): 섹션 제목(관리자 값) + 링크(예정 있으면 '전체 일정' → 경기일정, 휴식기 '전체 결과' → 경기결과). [지난 경기 | 다음 경기(원정 포함) | 그다음 경기], 칸 사이 line-on-dark. 칸: 라벨, CompetitionTag, 날짜 / TeamCrest 40 + 아래 이름(2줄까지, 줄임 금지), 홈팀 왼쪽 / 스코어나 시각(kfa/number, on-dark) / 지난 경기는 ResultBadge, 득점 줄, 있을 때만 [하이라이트] [다시보기] 새 창 버튼. 대진 줄만 링크. '일부' 예: 8/25 인천ZD스포츠 3 : 3(다시보기만). 빈 칸은 숨기고 남은 칸이 폭을 나눔(3 / 2 / 1칸, 0이면 숨김). 휴식기(예정 0) 프레임은 최근 결과 3칸(라벨 '지난 경기') + '전체 결과'. [변경 D-034: 경기 카드 2장(휴식기 최근 2장) → 3칸 띠(휴식기 최근 결과 3칸)]
5. **SponsorMarquee**(bg, 높이 96, 로고 40, 10곳 등급순): 마우스, 초점, 움직임 줄이기에서 멈춤 + 멈춤 버튼 44. [변경 D-029: 히어로 바로 아래 → MatchStrip 아래] [변경 I-033: 멈춤 버튼 없음(보류) → 44 멈춤 버튼]
6. **HomeColumns** 888 + 280(layout/aside-w). 왼쪽 NewsTabs 5탭, 큰 NewsCard 1(520, 16:9) + 목록 행 4(썸네일 120x80) [변경 D-034: 구단 소식 3칸 x 2줄 → 큰 카드 1 + 목록 행 4]. 오른쪽 **StandingsWidget** sticky: 순위, 팀, 경기, 승점, 승, 무, 패, 우리 팀 행 blue-tint 바탕 + text 글자, '자료: 한국풋살연맹', '고양불스풋살클럽' 2줄 넘침 프레임, 개막 전은 순위 '-' + "개막 전 / 팀명 가나다순". [변경 D-034: 순위 위젯 4열 → 7열]
7. **선수단**(black): 포지션 탭(골레이로 / 픽소 / 아라 / 피보, 활성 밑줄 yellow 2px), PlayerCard 4장(폭 282, 사이 space/l), 화살표 44 + 점. [변경 D-005: 선수단 흰 면 → 검정 면]
8. **InstagramGrid**: 저장된 표지 6칸 정사각, 새 창. [변경 D-002: INSTAGRAM 섹션 추가] [관리자 칸 필요: 섹션 제목, 또는 코드 고정 'INSTAGRAM']
9. **QuickLinks**: 글 타일(bg-soft, radius/m), 6칸 줄, 최대 12, 문의 설명 '제휴/후원'(BR-026).
10. **Footer**(black): NAV 사이트맵 6칸 + 기존 정보 줄 전부(BR-028), '관리자' 맨 끝.

### 홈 휴대폰 390
- Header 60 → Hero 520 → MatchStrip → 스폰서 띠 → 리그 순위 → 구단 소식 → 선수단 → INSTAGRAM → 바로가기 → 푸터. gutter 16, section-gap 48, 간격 규칙은 PC와 같다. [변경 D-034: 휴대폰 리그 순위 구단 소식 뒤 → 스폰서 띠 바로 뒤]
- **첫 화면**: 60 + 520 = 580px, Safari 보이는 높이(약 660) 안. 히어로 위쪽에 윗글씨와 두 줄 제목, 아래쪽에 NextMatchHero 358(패딩 space/m, TeamCrest 40 + 팀 이름(PC 규칙), 일시 kfa/h4, 버튼 2개 나란히).
- MatchStrip과 선수단은 스와이프 + 점(옆 카드 24px, 1장이면 전폭). 소식은 ScrollRow 탭 + 썸네일 왼쪽 목록 4줄 + '더 보기'(PC의 D-034 주석). 순위 7열, INSTAGRAM 3x2, 바로가기 2열, 터치 44 이상.
- **메뉴 열림**: 전체 화면 black, NAV 1차와 2차, 맨 아래 SNS, MD스토어, 사이트맵(D-042).

### 하위 페이지
**PageHeader 기본 = black 면 + 엠블럼 사선**: PC 240 / 휴대폰 160, 1차 이름(kfa/label, yellow), 제목 kfa/h1, 2차 탭(활성 yellow 2px 밑줄). 오른쪽에 사선으로 잘린 black-soft 면 + 경계 blue 6px. 상세는 compact(120 / 96). [변경 D-005: PageHeader 흰 바탕 → 검정 면 + 사선]
1. **경기일정, 경기결과**: 대회별 MatchTable(BR-011), TeamCrest 24, HOME, 다음 경기 행 blue-tint, 득점 줄, 영상 버튼, 출처 줄, 휴대폰 3칸(D-012). 결과 스코어는 ResultBadge box 안 글자이고 D-013 색.
2. **선수**: 포지션 칩 + 묶음, 이름순, PC 5열 / 휴대폰 2열. 동명이인 프레임: 김대현 두 명(no-8, no-18, 둘 다 픽소)을 한 탭에 나란히, 구분안 둘 [확인 BR-025]. 1은 사진만. 2는 기록 있는 7명 모두 카드 아래 '2025-26 출전 N경기' 한 줄, 기록 없는 17명은 그 줄 높이만 비워 카드 높이를 맞추고, 목록 아래 '출전: 2025-26 기록 / 자료: 한국풋살연맹'. 김종호 두 명은 피보와 아라로 나뉜다.
   **선수 상세**(D-068, BR-031): PlayerHero(사진 FitImage 3:4 폭 400 / h1 이름, 포지션, '합류 2026-27 시즌' 또는 '13경기 / 1골'(kfa/number-l, 득점 0이면 '0골' 그대로), 도움은 0보다 클 때만, 출처 "출전/득점: 2025-26 기록 / 자료: 한국풋살연맹") → '관련 소식' NewsCard 격자(12개씩 더 보기, 없으면 숨김) → [선수 목록]. '영입 소식 보기' 없음.
3. **리그순위**: 10열, 우리 팀 blue-tint, '지난 리그'(BR-016, 0개면 숨김), 지난 시즌 화면, 두 화면 모두 '자료: 한국풋살연맹', 휴대폰은 순위와 팀 고정 + 가로 스크롤.
4. **구단소식, 기사**: NewsBanner(D-035, 1개면 넘김 숨김), 격자 + 더 보기, 구단영상 9:16 2 / 4 / 5칸(D-061). 기사는 h1, 사진 크게 보기, 공유, 이전/다음 글.
5. **나머지**: 구단소개, 연혁(성과 띠), 엠블럼/유니폼(D-045 구조), 오시는 길, 코칭스태프(BR-014) [변경 D-016: 사진 없는 스태프 카드 파랑 그라데이션 + 엠블럼 → black-soft + 엠블럼], 스폰서(네이밍 두 칸 폭), 문의, 포스팅(분류 탭 전체 / 구단 포스팅 / 뉴스 / 팬 포스팅 / FK리그, 출처 칩, PostingCard 격자 + 더 보기, D-032), 사이트맵, 404 두 종류.

### 부품
피그마 이름 = 코드 이름, 기존 부품은 변형만 더함.

|이름|변형|데이터|빈 상태|[변경]|
|---|---|---|---|---|
|Header, MegaMenu|pc, m, 메뉴 열림|NAV|-|-|
|Hero|사진 유무|관리자 값|black/black-soft 사선 면|-|
|NextMatchHero (새)|pc, m x 4상태|다음 홈경기|숨김|D-034|
|MatchStrip (새), MatchCard|3 / 2 / 1칸, 휴식기, 결과 / 예정|지난 1 + 예정 2|0칸 숨김|D-034|
|ResultBadge|badge(카드), box(표)|status, score|없음|-|
|HomeAwayBadge, CompetitionTag|HOME만 / 대회 + 라운드, 면별(시각 언어)|isHome, round|원정은 배지 없음|-|
|TeamCrest (새)|us, initial, image(수집 뒤)|팀 이름|bg-soft 원에 text 색 앞 2글자(56 kfa/pc/h4, 40 kfa/label, 24 kfa/m/header-en)|image [관리자 칸 필요: 상대팀 엠블럼 이미지, 또는 코드 고정 파일]|
|TeamSwitcher (새)|1팀(안 보임, 기본) / 1군, 유소년 알약|팀 구분(없음)|안 보임|[관리자 칸 필요]|
|SponsorMarquee, SponsorStrip|흐름, 멈춤 / 등급 묶음|로고, tier|이름 글자, 빈 등급 숨김|D-029, I-033|
|NewsTabs, NewsCard, NewsBanner|large, row, vertical / 1장|제목, 분류, 썸네일|안내 문구|D-034|
|StandingsWidget, StandingsTable|개막 전, 시즌 중, 넘침 / full|6팀, isUs|0팀 숨김|D-034|
|MatchTable|일정, 결과, m 3칸 / 득점 줄 유무, 영상 버튼 둘 / 하나 / 없음|BR-011|없는 줄 숨김, 0경기 대회 숨김|-|
|PlayersPreview, PlayerCard|촬영본, WELCOME, 사진 없음 x 번호 off(기본) / on|이름, 포지션|EmblemFallback|D-005|
|PlayerHero (새), 관련 소식|기록 / 합류|출전, 득점, BR-031|빈 칸 숨김|-|
|StaffCard|사진 유무|직책|black-soft + 엠블럼|[변경 D-016: 사진 없는 스태프 카드 파랑 그라데이션 + 엠블럼 → black-soft + 엠블럼]|
|PageHeader|default, compact, photo(부품만)|제목, 2차 탭|탭 줄 없음|D-005, photo [관리자 칸 필요]|
|QuickLinks, Footer|글 타일 / 사이트맵 칸|관리자 목록, NAV|숨김 / 관리자 버튼만|-|
|InstagramGrid (새)|6칸, 3x2|저장된 표지 145|숨김|D-002, [관리자 칸 필요]|

### 시각 언어
- **색**: 큰 면은 black, black-soft, bg, bg-soft. blue는 NextMatchHero, 결과 박스 없는 흰 면 위 큰 숫자(예: 선수 상세 기록), 주 버튼, 우리 팀 행과 다음 경기 행(blue-tint), PageHeader 띠, 초점 링에만. **파랑 큰 면은 화면 높이(800 / 844)당 1곳, 파랑 그라데이션과 그림자 없음.** 검정 면 위 스코어는 on-dark. yellow는 검정, 파랑 면 위 작은 라벨, 검정 면 활성 밑줄 2px, 제목 마크 24x4, TopBar와 휴대폰 메뉴의 MD스토어 버튼(D-047, 지금 그대로: 검정 면 위 yellow 1px 테두리 + yellow 글자, radius/pill, hover는 yellow 바탕 + black 글자)만. 흰 면 활성 탭은 text 글자 + text 2px 밑줄, 활성 칩(포지션, 출처)은 black 바탕 + on-dark 글자. [변경 D-005: 흰 면 + 구분선 → 검정 면 섹션, 노랑 라벨]
- **배지**: HOME은 흰 면, blue-tint 행에서 blue 바탕 + on-dark 글자, 검정 면에서 on-dark 1px 테두리 + 글자, 파랑 면에서 on-blue 1px 테두리 + 글자. kfa/label, radius/s, 패딩 space/2xs, space/xs. CompetitionTag는 kfa/caption 글자만: 흰 면 text-sub, blue-tint 행 text, 검정 면 on-dark-sub, 파랑 면 on-blue.
- **글꼴**: KFA고딕 Regular/Bold('KFAGothic TTF'). 피그마는 Noto Sans KR Regular, Bold만 쓰고 모든 글자를 kfa/ 스타일에 연결(소유자가 'KFA 글꼴 적용'으로 바꿈). Medium, SemiBold 금지, 숫자도 Bold.
  - 크기가 둘인 스타일은 kfa/pc/, kfa/m/ 두 벌(예: kfa/pc/display 76), 하나인 것(body-s, caption, label, badge)은 한 벌. 이 기준의 'kfa/display'는 그 프레임의 벌.
  - 크기(PC / 휴대폰). Bold, -0.02em, 줄 1.2: display 76 / 40, hero-lead 58 / 30.5(이름의 0.7625배, D-036, 기본 문구 기준), h1 48 / 32, h2 32 / 24, h3 24 / 20, h4 18 / 16, badge 20. Bold, -0.02em, 줄 1.0: number 32 / 24, number-l 56 / 40. Regular, 자간 0, 줄 1.6: body 16 / 15, body-s 14, caption 12. Bold, 0.08em, 줄 1.2: label 12(대문자), header-en 11 / 10(D-052).
- **간격, 라운드**: space/* 단계만, 카드 패딩과 격자 사이 space/l(휴대폰 space/m). radius/s 6 배지, radius/m 10 카드, radius/l 16 큰 카드, radius/pill 999 알약과 원.
- **사진**: WELCOME 포스터 17장과 파란 배경 촬영본 7장이 섞여 모든 사진 칸은 FitImage(D-050). 단 선수·코칭스태프 사진 3:4 칸은 늘 꽉 채움, 흐린 여백 없음(D-107, 2026-12-07). 첫 화면 큰 이미지 1장, 빈 칸은 black-soft + 엠블럼.
- **엠블럼 모티프**: 엠블럼 사선 각도(왼쪽 아래 → 오른쪽 위, SVG에서 잼)로 면을 자른다: PageHeader black/black-soft + blue 6px, NextMatchHero blue/line-on-dark(1.20:1인 blue-hover 대신), 포스터 black/blue, Hero 빈 상태 black/black-soft. 원본 엠블럼은 그대로, 사선은 엠블럼 바로 옆에 두지 않는다(두 파랑이 다름).
- **아이콘**: 24px, 선 2px, 누르는 영역 44.
- **대비**: 금지 blue/black 1.83, blue/black-soft 1.59, yellow/bg 1.64, text-sub/blue-tint 4.37. 노랑 라벨은 노랑 바탕 + black(11.67)이나 파랑(6.39), 또는 검정 면 위 노랑 글자. ResultBadge는 메인 프레임도 지금 D-013 색: badge(카드) 흰/win 3.29, 흰/draw 3.24, 흰/loss 4.62 / box(표) 흰/win 3.29, text-sub/draw-tint 4.32, loss/loss-tint 4.07, 둘 다 kfa/badge 20 Bold라 큰 글자 3:1. 초점 2px blue, 어두운 면(black, black-soft, blue 면, 사진 위)은 흰 초점(파랑 면 on-blue, 나머지 on-dark).

### 후보 토큰
- 기존 26개 변수는 design/tokens.json 경로 그대로(layout/section-gap, font/family 포함), 컬렉션 Color / Space / Radius / Layout / Font.
- **새 값은 새 컬렉션 `Candidates`(모드 Desktop, Mobile)에 토큰 경로 이름 그대로** 만들어 시안을 묶고, 견본은 01 Foundations에. 플러그인이 모르는 컬렉션이라 figma:check가 안 깨지고, 승인 뒤 tokens.css에 실제 값(별칭 아님)으로 더하면 같은 이름으로 옮긴다. radius/circle, color/blue-deep(= blue-hover, 1.20:1), 부품 고유 치수는 안 만든다.
- 글자 크기는 kfa/ 텍스트 스타일에만 두고 토큰으로 만들지 않는다(기능 세션이 font/size 경로를 정한 뒤 다시 정함).

|경로|Desktop / Mobile|쓰임|
|---|---|---|
|color/on-blue|#ffffff|파랑 면 글자, 테두리, 초점|
|color/overlay-strong, -mid, -weak, -faint|rgba(14,15,18) 0.9, 0.55, 0.35, 0.15|사진 위|
|color/win-strong, draw-strong, loss-strong|#15803d, #5f6472, #b42323|견본만, 이 짝으로(흰 글자/win-strong 5.02, 흰 글자/draw-strong 5.91, loss-strong 글자/loss-tint 5.78) [변경 D-013: win/draw/loss → win-strong/draw-strong/loss-strong]|
|color/emblem-blue, -gold, -black|#2B4FA2, #E3A33A, #1A1715|견본만, 포스터에도 안 씀 [확인 구단 색]|
|space/2xs, xs, s, m, ml, l, xl, 2xl, 3xl|4, 8, 12, 16, 20, 24, 32, 48, 64|모든 간격|
|radius/l, radius/pill|16, 999|큰 카드, 알약|
|layout/topbar-h, hero-h|44 / 0, 640 / 520|TopBar, Hero|
|layout/aside-w|280|순위 위젯|
|layout/match-hero-w|400 / 358|NextMatchHero|

### 05 Posters
- MATCH DAY, 경기결과, WELCOME, GOOD LUCK을 1080x1350(필요하면 1080x1080), 이름은 B-3 규칙(`MATCH DAY 1080x1350`). 이미 만든 8개도 이 기준으로 다듬는다.
- black 바탕, 사선으로 잘린 blue 면 하나(일시나 스코어), 노랑은 라벨만, 아래 bg 띠 180에 `#sponsorLogo` 4칸(등급순 네이밍 1 + 메인 3). 사이트 토큰(black, blue, yellow, bg)만, emblem-*는 안 쓴다.
- MATCH DAY, 경기결과: 왼쪽 `#homeTeam`, 오른쪽 `#awayTeam` 글자 레이어, 가운데 `#score`(홈 먼저)나 `#date`(BR-002, nextMatch는 원정 포함). `#clubEmblem`(bg 원 받침)은 팀 줄과 떨어진 위쪽 가운데. `#opponent`는 안 쓰거나 보조 문구에만, `#homeAway`는 안 넣는다(중립 경기장도 AWAY). 나머지도 B-2 이름(`#time`, `#venue`, `#round`, `#playerName` 등).
- **`#playerNumber` 빈 상태가 기본 프레임**: 이름과 같은 auto layout 줄이라 비면 접히고, 큰 배번 칸은 없다.
- `#playerPhoto`는 4:5 칸(720x900, Fill)이라 WELCOME 그래픽(1350x1688, 640x791)이 거의 안 잘리고, 뒤에 `#playerPhoto 2` 전폭 + 흐림 40(FitImage처럼). WELCOME 그래픽이 들어간 프레임도 그린다.
- GOOD LUCK 사진 칸은 `#newsImage`(소식 사진). WELCOME은 `#playerPhoto` 뒤에 `#newsImage`를 깔고 `#playerPhoto` 템플릿은 비워 둬서 사진이 없으면 소식 사진이 보인다. GOOD LUCK에는 `#position`, `#positionLabel`을 기본으로 두지 않는다(작별은 명단 정보 없음, B-1).

### 빼는 것
티켓, 로그인, 쇼핑, 입력 양식 / 팝업, 광고, 조회수, 작성자 / 매치센터, 패럴랙스, 영상과 소리 자동 재생(D-035 배너 5초 넘김, D-029 띠 흐름은 멈춤 조건과 함께 유지), 홈 외부 임베드 / ICS 구독, 결과 묶음(경기 기사 0건), 하단 고정 알약 / AWAY 배지 / 확정 전 배번, GK/DF/MF/FW 칩, 빈 생년과 키 칸 / 버튼이 든 카드의 카드 전체 링크(NextMatchHero, MatchStrip 칸. PlayerCard, NewsCard, QuickLinks 타일은 지금처럼 전체 링크), 파랑 그라데이션, 그림자, 디스플레이 서체(Barlow, Oswald) 비교 프레임.

### 기본값과 소유자 확인 항목
1. 구단 색은 사이트 토큰(D-005), 엠블럼 색은 견본만 [확인 구단 색].
2. 카운트다운 없음(소유자 결정), 일정은 대회별 표(월별 아님).
3. 동명이인은 **구분안 2** (소유자 2026-11-09) **→ D-106(2026-12-07)으로 출전 줄과 출처 줄 없앰, 동명이인은 등번호로 구분**: 선수 카드 아래 '2025-26 출전 N경기'(출전 1경기 이상만, 없으면 같은 높이 빈 줄) + 목록 아래 출처 줄. 번호는 확정 전까지 off.
4. 연혁 성과 띠 "SINCE 2012 / 2018-19 FK리그 2부 우승 / 국가대표 11명 배출". 우승은 1회(2부)뿐이라 '우승 n회'로 쓰지 않는다 [확인 BR-004, BR-019, I-016].
5. 시즌 중 예시는 2025-26 실제 자료(5위, 2승 3무 10패, 9점), 개막 전은 6팀 모두 0.

### 모아야 할 자료
- 2026-27 단체/경기 사진, 같은 배경 프로필 촬영본 17명, 코치 사진, 확정 등번호
- FK1 상대 5팀 엠블럼 원본과 사용 허락(지금 92px, 용인지솔FS 최신본 확인), 인천ZD스포츠는 경로 없음
- 구단 유튜브 채널 주소, KFA고딕 웹 사용 허락(I-007), FK컵 3위 연도(I-016)

### 검토 체크리스트
1. 390x844 첫 화면에 구단 이름, NextMatchHero 전체, 버튼 2개.
2. NextMatchHero 4상태, MatchStrip 3 / 2 / 1칸과 휴식기, 가득 / 일부 / 없음, 개막 전 / 시즌 중 / 휴식기, 메뉴 열림.
3. 최대 길이(구단 이름 30자, 영문 60자, 윗글씨 60자, 슬로건 40자, 섹션 제목 20자, 바로가기 12개)와 280px 순위 넘침.
4. 간격(padding, gap, 항목 사이), 라운드, 색은 맨 값 0, 부품 고유 치수(폭, 높이, 선 굵기)만 이 기준 숫자를 고정값으로 허용. 모든 글자 kfa/(Hero 최대 길이 프레임 크기 덮어쓰기만 예외), Noto Sans KR Regular/Bold만, 중간점 0(글, 레이어 이름, 대체 텍스트).
5. 파랑 큰 면 화면 높이당 1곳, 흰 바탕 노랑 글자 0, 노랑 밑줄은 검정 면만, 대비 통과, 링크 안 버튼 0, 초점 표시, 터치 44, 흐르는 요소 멈춤.
6. 다른 곳마다 [변경 D-xxx: 전 → 후], 새 입력칸마다 [관리자 칸 필요]. 번호 없는 PlayerCard, initial TeamCrest 기본, 동명이인 비교 프레임, 세로 포스터 안 깨짐.
7. '바꾸지 않는 것' 전부(BR-008은 구분안 2 포함), D-013(메인 프레임은 지금 결과색), D-042, D-045, D-047, D-052, D-053(전화와 메일 링크, 득점 줄, 하이라이트/다시보기, 기사 h1, 공유, 이전/다음 글, 사진 크게 보기, 휴대폰 탭 가로 스크롤과 더 보기, 네이밍 두 칸 폭), D-061, D-068. 부품 지도와 Code Connect 결과 기록.

### 레퍼런스
구조와 부품 형태만 참고, 복제 금지(PROJECT_CONTEXT §7). 00 References 캡처: jeonbuk-home-pc, jeonbuk-squad-m(메가메뉴, 3단 매치) / liverpool-home-pc(3칸 매치 띠) / mancity-fixtures-pc, mancity-home-m(숫자 박스 스코어, 뉴스 행) / barca-futsal-schedule-m, barca-futsal-squad-pc(일정 3열, 포지션 칩) / ulsan-home-pc, kleague-home-m(스와이프 + 점) / lgtwins-home-pc, sk-knights-home-pc(어두운 히어로, 결과 띠) / palma-home-pc.

**00 References 메모 정정**: REFERENCES.md를 그대로 옮기지 말고 중간점은 '/'로 바꾸고, 스폰서는 10곳 4등급(네이밍 1, 메인 3, 서브 0, 후원사 6), 배번은 0/24(BR-025), 히어로 다음 홈경기는 결함이 아니라 BR-003 설계, 선수 상세는 기존 7명에게 2025-26 출전 기록이 있다(그중 득점 4명)고 고쳐 쓴다.

## 부품 지도 (디자인 세션이 채운다)

> 기존 부품은 변형만 더했다: 세트마다 `버전=현재`(2026-11-09 사이트 캡처) / `버전=리디자인`(D-067). 새 부품은 02 섹션 `리디자인 (D-067)`.

| 피그마 컴포넌트 (변형) | 코드 |
|---|---|
| TopBar (Device=Desktop, 휴대폰은 숨김) | src/components/layout/TopBar.tsx |
| Header (Active × Device × State 기본/메뉴 열림 × 버전) | src/components/layout/Header.tsx |
| MegaMenu (새, PC 메뉴 열림) | src/components/layout/Header.tsx |
| Footer (Device × 버전) | src/components/layout/Footer.tsx |
| PageHeader (Type=Default/Compact × Device × 버전, 리디자인=검정 면 + 사선, 불린 '탭 4~6') | src/components/layout/PageHeader.tsx |
| Chip (새, State 기본/활성/초점) 130:716 | 새 탭/필터 칩 (PageHeader 2차 탭, 경기 필터) |
| TeamSwitcher (새, 02 한 장만, 기본 숨김) | 새 src/components/layout/TeamSwitcher.tsx |
| Hero (Device × 사진 있음/없음 × 버전, NextMatchHero 내장) | src/components/home/Hero.tsx, HeroTitle.tsx |
| NextMatchHero (새, Device pc/m × State 있음/없음/초점, 카운트다운 없음) | 새 src/components/home/NextMatchHero.tsx |
| MatchStrip (새, Device pc/m × Count 3/2/1/휴식기) | 새 src/components/home/MatchStrip.tsx |
| MatchCard (Kind 결과/예정 × Device × 버전, 글자/불린 속성) | src/components/match/MatchCard.tsx |
| ResultBadge (새, Type badge/box × Result W/D/L) | MatchCard.module.css .result, MatchTable.module.css .score |
| HomeAwayBadge (새, Surface white/blue-tint/dark/blue) | MatchCard, MatchTable 의 HOME 표시 |
| CompetitionTag (새, Surface 4종) | MatchCard, MatchTable 의 대회 줄 |
| TeamCrest (새, Type us/initial × Size 56/40/24) | 새 src/components/match/TeamCrest.tsx |
| MatchEmblem (새, Type 우리 팀/자리표시/대체 × Size 96/88/64/40/32, 원 받침 없음) 190:734 | NextMatchHero, MatchStrip 엠블럼 (2026-11-10 다시 그리기) |
| SponsorMarquee (Device × State 흐름/멈춤 × 버전) | src/components/home/SponsorMarquee.tsx |
| Section | src/components/ui/Section.tsx |
| NewsTabs (Device × 버전) | src/components/home/NewsTabs.tsx (+ Tabs.module.css) |
| NewsCard (Type large/row/vertical × 버전) | src/components/news/NewsCard.tsx |
| StandingsWidget (Device × State 개막 전/시즌 중 × 버전) | src/components/home/StandingsWidget.tsx |
| QuickLinks (Device × 버전) | src/components/home/QuickLinks.tsx |
| PlayersPreview (새 모양, Device pc/m) | src/components/home/PlayersPreview.tsx |
| PlayerCard (Type 촬영본/WELCOME/사진 없음 × 버전 × State × 면 검정/흰, 불린 '기록 줄' = 구분안 2) | src/components/player/PlayerCard.tsx |
| InstagramGrid (새, Device pc/m) | 새 src/components/home/InstagramGrid.tsx |
| MatchTable (Device) | src/components/match/MatchTable.tsx |
| MatchTable Row (새, Kind 머리/일정/일정 다음 경기/결과 × Device) 131:813 | src/components/match/MatchTable.tsx (행) |
| PlayerHero (새, Device × 합류/기록, 전폭 black-soft 면) 132:816 | src/app/(site)/players/[id] 머리 |
| StandingsTable (Device × 버전, 리디자인은 팀명 앞 TeamCrest 24) 132:2062 | src/components/match/StandingsTable.tsx |
| NewsBanner (버전 × Device × Count 여러 장/1장 × State) 145:782 | src/components/news/NewsBanner.tsx |
| VideoCard (새, Device × State, 9:16) 145:810 | NewsGrid vertical (구단영상, D-061) |
| SponsorTile (새, Type 네이밍/메인/후원사 × State) 146:712 | 스폰서 페이지 등급 타일 |
| AchievementStrip (새, Device, 연혁 성과 띠) 146:737 | 연혁 페이지 |
| NewsGallery | src/components/news/NewsGallery.tsx |
| ShareButton | src/components/news/ShareButton.tsx |
| article/Pager | src/app/(site)/news/[category]/[id]/page.tsx (article.module.css) |
| StaffCard (버전 × Device × Type 사진/사진 없음 × State) 145:881 | src/components/player/StaffCard.tsx |
| PostingBoard | src/components/posting/PostingBoard.tsx |
| PostingCard (버전 × Device × State) 145:847 | src/components/posting/PostingCard.tsx |
| MoreButton (버전 × State) 146:744 | src/components/ui/MoreButton.tsx |
| prose/Button | src/styles/prose.module.css .button |
| prose/Card | src/styles/prose.module.css .card |
| (관리자 부품: 04 단계 보류) | src/components/admin/** |

### NextMatchHero 가운데 정렬 (소유자 확정 2026-11-10, 기준 원본)

피그마: 섹션 `NextMatchHero 가운데 정렬 (2026-11-10 확정)` 200:20880. 레퍼런스: 인천유나이티드 'NEXT MATCH', 수원삼성 'NEXT / LAST MATCH' (위→아래 가운데). 이전 섹션 192:20163(A/B/C)은 '[보관]'.
상태 프레임: PC 엠블럼 있음(강원FS 12/12) 200:20882 / 없음(화성FS 방패 12/5) 200:20985 / 긴 이름(고양불스풋살클럽 12/26) 200:21089 / 다음 홈경기 없음(카드 숨김) 200:21193, 휴대폰 200:21267 / 200:21341 / 200:21416 / 200:21491. MatchStrip PC 200:21536 / 휴대폰 200:21621.

| NextMatchHero 카드 | PC 1280 | 휴대폰 390 | 토큰 / 스타일 |
|---|---|---|---|
| 자리 | 히어로(640) 사진 위 오른쪽 아래: 오른쪽 40, 아래 48 | 히어로(520) 사진 위, 문구 아래: 좌우 16, 아래 16 | - |
| 히어로 문구(D-036) | 원래 자리 그대로 | 그대로 | - |
| 카드 | 폭 456, 높이 내용(약 410), 안쪽 여백 32, 줄 간격 16, 모두 가운데 | 폭 358, 안쪽 여백 16, 줄 간격 12 | color/black, radius/l |
| 1 라벨 | 'NEXT HOME MATCH' | 같음 | kfa/label, color/yellow |
| 2 대진 줄 | [우리 칸 160 \| VS 칸 56 \| 상대 칸 160], 칸 사이 8(space/xs), 엠블럼 자리 160x96(아래 맞춤) | [128 \| 48 \| 128], 사이 8, 엠블럼 자리 128x64 | - |
| 엠블럼 | 96 (우리 = 흰 1px 바깥선, 상대 = 원본 선 없음, 없음 = 대체 방패) | 64 | MatchEmblem 190:734 |
| VS | 칸 가운데, 크게 Bold | 같음 | kfa/pc/vs (40 Bold) / kfa/m/vs (28 Bold), color/on-dark (새 스타일, Candidates 기록) |
| 3 팀 이름 | 각 엠블럼 아래 12(space/s), 가운데, 2줄까지, 줄임 없음, 낱말 경계 줄바꿈 | 같음 | kfa/pc/h3 (24 Bold) / kfa/m/h4 (16 Bold), color/on-dark |
| 4 대회명 | 예: '2026-27 FK1리그 / 5R' | 같음 | CompetitionTag Surface=dark |
| 5 날짜와 시각 | 예: '12월 12일 (토) 14:00' | 같음 | kfa/pc/match-date (28 Bold) / kfa/m/match-date (22 Bold), color/on-dark |
| 6 경기장 | '@은평다목적체육관' + HOME 배지, 간격 8 | 같음 | kfa/body-s color/on-dark-sub, HomeAwayBadge Surface=dark |
| 7 버튼 | [오시는 길] [경기일정] 각 160x44, 간격 8, 가운데 | 두 버튼 같은 폭(카드 폭 나눔), 높이 44 | 오시는 길: color/bg 바탕 + color/blue 글자, 경기일정: 1px color/on-dark 선 + 글자, radius/m, kfa/m/h4 |
| 파랑 사선 면 | 우리(왼쪽) 칸 뒤만: 카드 왼쪽 끝부터 우리 칸 오른쪽 + 12 까지, 엠블럼 위 12 부터 높이 120, 오른쪽 아래로 28 기울기 | 높이 80, 기울기 20, 여백 8 | color/blue, 그라데이션 없음, 파랑 1곳 |
| 큰 E 워터마크 | 없음(잘려서 깨진 선처럼 보여 뺌, 총괄 2026-11-10) | 없음 | - |
| 다음 홈경기 없음 | 카드 숨김, 문구 그대로 | 같음 | - |
| 빼는 것 | 카드 전체 링크, 카운트다운, 넘김 화살표, AWAY 배지, 원 받침 | 같음 | - |

| MatchStrip 칸 (수원식 가운데) | PC | 휴대폰 | 토큰 / 스타일 |
|---|---|---|---|
| 순서 | 칸 제목(노랑 라벨) → 대회 태그(바로 아래, 간격 4) → [홈 엠블럼 \| 스코어 또는 시각 \| 원정 엠블럼] + 각 아래 팀 이름 → 날짜 → @경기장 + HOME → (지난 경기만) 득점 줄 → 하이라이트/다시보기, 모두 가운데 | 같음 | 기존 MatchStrip 간격 그대로 |
| 엠블럼 | 56 | 40 | MatchEmblem (원 없음) |
| 홈팀 | 왼쪽(BR-002, 원정 경기는 상대가 왼쪽) | 같음 | - |
| 결과 배지 | 스코어 아래 가운데 | 같음 | ResultBadge |
| 팀 이름 | Bold, 2줄까지, 낱말 경계 | 같음 | kfa/m/h4 (16 Bold) |
| 경기장 | '@' + 이름 + HOME 배지(이름 옆) | 같음 | - |

### NextMatchHero C '와이드 매치데이 띠' (보관: 위 '가운데 정렬'로 대체됨)

피그마: 섹션 `NextMatchHero 다시 그리기 (2026-11-10)` 192:20163 의 'C 최종' 줄. A, B 는 '[보관: 선택 안 됨]'.
상태 프레임: PC 엠블럼 있음 197:20635 / 없음(방패) 197:20672 / 긴 이름 197:20709 / 다음 홈경기 없음 197:20886, 휴대폰 197:20746 / 197:20772 / 197:20798 / 197:20960.

| 부분 | PC 1280 | 휴대폰 390 | 토큰 / 스타일 |
|---|---|---|---|
| 띠 자리 | 히어로(640) 아래쪽 안, 전체 폭, 높이 208 고정, 히어로 아래 끝에 붙음 | 히어로(520) 아래쪽 안, 전체 폭, 높이 내용만큼(기본 274, 긴 이름 293), 아래 끝에 붙음 | 바탕 color/black |
| 히어로 문구(D-036) | 띠 때문에 위로: 히어로 안 y 200(원래 405), 문구 아래와 띠 위 사이 45 이상. 폭 맞춤 그대로 | 그대로(히어로 안 y 32, 높이 111, 띠와 103 떨어짐) | - |
| 사진 덮개 | 바꾸지 않음(Hero 의 그라데이션 그대로, 아래쪽 진한 덮개는 띠 뒤로 들어감) | 그대로 | color/overlay-* |
| 첫 화면 | TopBar 45 + Header 80 + Hero 640 = 765 ≤ 800 (1280x800 에서 띠 전체 + 버튼 2개 보임) | Header 60 + Hero 520 = 580 ≤ 약 660(Safari 390x844) | - |
| 홈 쪽 파랑 사선 면 | 꼭짓점 (0,0) (520,0) (460,208) (0,208), 엠블럼 사선 각도 | 팀 줄 뒤만: 위 폭 200, 아래 폭 172, 팀 줄 위아래 8 더 | color/blue (그라데이션 없음, 파랑 큰 면 1곳) |
| 사선 글자 | 'SEOUL EUNPYEONG FUTSAL TEAM', 사선 경계 따라 73도 | 없음 | kfa/caption, color/on-blue |
| 큰 E 워터마크 | 'E' 글자형, 외곽선 2px, 채움 없음, x 560 | 없음 | kfa/poster/score, color/line-on-dark |
| 홈 쪽 묶음 | x 40, y 24, 세로 간격 12: 라벨 줄(간격 12) + 팀 줄(간격 16) | 띠 안 세로 묶음(안쪽 여백 16, 간격 12): 라벨 줄(양끝) → 팀 줄(양끝) → 일시 → 버튼 | space/s, space/m |
| 라벨 'NEXT HOME MATCH' | 홈 쪽 묶음 맨 위 | 맨 위 왼쪽 | kfa/label, color/yellow |
| 대회 태그 | 라벨 옆 | 맨 위 오른쪽 | CompetitionTag (PC Surface=blue, 휴대폰 Surface=dark) |
| 우리 엠블럼 | 96, 이름 오른쪽 | 64, 이름 위 | MatchEmblem Type=우리 팀 (흰 1px 바깥선) |
| 우리 이름 | 폭 200, 2줄까지, 줄임 없음 | 폭 140, 가운데, 2줄까지 | kfa/pc/h3 (24 Bold) / kfa/m/h4 (16 Bold), color/on-blue |
| 가운데 일시 | 폭 290, x 500, 세로 가운데, 간격 4: 'VS' → 날짜 → 장소 + HOME | 'VS' 는 팀 사이, 일시는 팀 줄 아래 가운데(간격 4) | VS kfa/label on-dark-sub, 날짜 kfa/pc/match-date (28 Bold) / kfa/m/match-date (22 Bold) on-dark, 장소 kfa/body-s on-dark-sub, HomeAwayBadge Surface=dark |
| 상대 묶음 | 이름(폭 180, 오른쪽 맞춤, 2줄) + 엠블럼 96, 간격 16, 끝 x 1056 | 엠블럼 64 + 이름(폭 140, 가운데, 2줄) | kfa/pc/h3 / kfa/m/h4, color/on-dark |
| 상대 엠블럼 | 있으면 원본(선 없음), 없으면 방패 윤곽선 + 앞 2글자 | 같음 | MatchEmblem Type=상대 / Type=대체 |
| 버튼 | 세로 2개 160x44, 간격 8, x 1080(오른쪽 여백 40), 세로 가운데 | 가로 2개 같은 폭, 높이 44, 간격 8 | [오시는 길] color/bg 바탕 + color/blue 글자, [경기일정] 1px color/on-dark 선 + on-dark 글자, radius/m, 글자 kfa/m/h4 |
| 다음 홈경기 없음 | 띠 숨김, 문구 원래 자리(y 405) | 띠 숨김 | - |
| 빼는 것 | 카드 전체 링크, 카운트다운, AWAY 배지, 원 받침 | 같음 | - |

| MatchEmblem 190:734 | 크기(높이) | 모양 | 토큰 |
|---|---|---|---|
| Type=우리 팀 | 96 / 88 / 64 / 56 / 40 / 32, 폭 = 높이 x 600/829 | public/brand/emblem.png 원본 그대로(흰 바탕 사각형), 검정 바탕에서 테두리가 보이게 1px 바깥선 | 선 color/on-dark 1px OUTSIDE |
| Type=상대 | 같은 높이, 폭은 원본 비율(강원 256x264) | public/crests/*.png 투명 원본, 선 없음 | - |
| Type=대체 | 같은 높이, 폭 = 높이 x 0.84 | 방패 윤곽선(64 이상 2px, 그 밑 1.5px) + 팀 이름 앞 2글자 가운데 | 선과 글자 color/on-dark, 글자 96, 88 kfa/pc/h3, 64 kfa/m/h4, 56, 40 kfa/label, 32 kfa/caption |
| Type=자리표시 | 정사각 | 점선 상자(원본 받기 전 시안용, 사이트에는 안 씀) | color/on-dark-sub |
| Size=24 (표 전용, 2026-11-10 추가) | 우리 팀 211:24754 (17x24) / 대체 211:24756 (20x24) / 상대 211:24759 (폭은 원본 비율, 기본 23x24) | 경기일정/결과 표(MatchTable Row 131:813), 리그순위 표(StandingsTable 132:2062)의 팀 칸. 두 부품의 TeamCrest 24 를 이것으로 바꿨다. 흰 바탕이라 색이 다르다. | 우리 팀 바깥선 color/line 1px. 대체 방패 선 color/text-sub 1px, 글자 color/text |
| 대체 글자 기준 | 96, 88, 64, 56, 40, 32: 앞 2글자 / 24: 앞 1글자 | 2글자는 24 칸(방패 안쪽 약 16)에 들어가지 않아 1글자로 줄였다. 영문으로 시작하면 첫 대문자 1자(예: LBFS → L). 글자 크기는 24 에서 kfa/10 Bold, 가운데 정렬 | 56 글자 스타일이 빠져 있던 것을 kfa/14 Bold/lh auto 로 연결 |

상대 엠블럼 원본(투명 PNG, 기능 863f54b `public/crests/`): 화성FS hwaseong, 고양불스 goyang, 용인지솔FS yongin, 노원제너FS nowon, 전주시민 jeonju, 경기LBFS lbfs, 강원FS gangwon. 원본이 없는 팀(지금 인천ZD스포츠, 제주서귀포)은 대체 방패를 쓴다. 피그마의 03 Screens 표 행 284곳, 가운데 정렬 카드, MatchStrip 의 상대를 모두 원본으로 바꿨다. '엠블럼 없음' 상태 프레임(200:20985 / 200:21341)은 대체 방패 예시를 남기려고 상대를 인천ZD스포츠로 바꿨다.

| MatchStrip 3칸 카드 | PC | 휴대폰 | 비고 |
|---|---|---|---|
| 엠블럼 | 56 (원 없음, 대체 방패도 56) | 40 | MatchEmblem |
| 팀 이름 | Bold, 2줄까지, 낱말 경계 줄바꿈 | 같음 | kfa/m/h4 (16 Bold) |
| 경기장 줄 | 대진 바로 아래 가운데(HOME 배지는 이름 옆) | 같음 | 소유자 2026-11-10 |
| 프레임 | 194:20766 (비교: 날짜, 득점, 버튼도 가운데 198:17) | 194:20932 (비교 198:117) | 나머지(라벨, 스코어, 버튼)는 기존 MatchStrip 그대로, 비교안은 소유자가 고름 |

### UX 상태 표 (기능 3~6단계용, 2026-11-10)

피그마 섹션 `UX 상태 (기능 3~6단계용, 2026-11-10)` 208:21342 (03 Screens — Site). 새 시각 요소 없이 기존 부품만 썼다. 빈 상자는 경기일정 '없음'의 bg-soft 상자(136:10032)를 그대로 복제했다. 문구는 코드의 관리자 수정 글(`src/lib/content/fields.ts`) 기본값을 따랐고, 코드에 없는 것은 '제안'으로 표시했다.

**모든 페이지 공통**

| 상태 | 시안 | 규칙 |
| --- | --- | --- |
| 불러오는 중 | PC 208:21343 / 휴대폰 208:21408 | 머리, PageHeader, 탭은 바로 보이고 본문 자리에만 빈 상자 '불러오는 중입니다.'(링크 없음)를 둔다. 뼈대 화면이나 빙글이는 새로 만들지 않는다. 지금 코드에는 `loading.tsx` 가 없다(서버에서 다 그린 뒤 보냄). |
| 오류 | PC 208:21444 / 휴대폰 208:21509 | 같은 빈 상자에 '(무엇) 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'와 링크 '다시 시도 →'(같은 주소 새로 불러오기)를 둔다. 머리와 탭은 남겨 다른 페이지로 갈 수 있게 한다. 지금 코드에는 `(site)/error.tsx` 가 없다. |
| 없는 글이나 선수 | 404 '없는 글' PC 158:19896 / 휴대폰 158:20214 | 기존 시안 그대로. |
| 초점 | 각 부품의 State=초점 변형 + 홈 예시 126:9950 | 고리는 2px color/blue, 바깥 간격 2(코드 outline 2px + offset 2). 순서는 공통 머리(로고 → 메뉴 → MD스토어 → 사이트맵) → PageHeader 탭(왼쪽→오른쪽) → 본문 → 푸터. 제안: 맨 앞 '본문 바로가기' 링크(초점 받을 때만 보임). 지금 코드에 없다. |
| 휴대폰 가로 넘침 | 밀린 뒤 209:3222 / 비교(밀기 전) 209:3588 | PageHeader 탭 줄은 옆으로 넘치게 두고, 처음 열 때 고른 탭이 보이게 옆으로만 민다. 가려진 쪽 끝은 32 흐림(코드 `ScrollRow` 그대로). 포스팅 분류 탭과 출처 칩은 줄바꿈하고 가운데 정렬한다(코드 그대로). 원래 시안 150:17391 의 분류 탭 한 줄 잘림은 코드가 맞다. |

**페이지별**

| 페이지 | 빈 상태, 데이터 없음, 이미지 없음 | 긴 이름과 긴 제목 | 휴대폰 넘침 | 초점 순서(본문) |
| --- | --- | --- | --- | --- |
| 경기일정 | 136:9977 / 136:10528 (schedule.empty + '경기결과 보기 →'). 상대 엠블럼 없음은 대체 방패(MatchEmblem). | 결과와 같은 행 부품. 209:1503 / 209:2211 참고 | 탭 3개라 넘침 없음 | 탭 → 행마다 (하이라이트 → 다시보기) → 경기결과 보기 |
| 경기결과 | 136:11324 / 136:12108 (results.empty) | 209:1503 / 209:2211: 팀 이름과 경기장은 칸 안에서 낱말 경계로 줄바꿈하고 줄임은 없다. 점수 칸은 고정이다. | 같음 | 탭 → 대회별 행 (하이라이트 → 다시보기) |
| 리그순위 | 개막 전 138:13329 / 138:14414 (0경기, 가나다순). 팀이 없으면 standings.empty 빈 상자. | 휴대폰 긴 팀명은 낱말 경계 줄바꿈(StandingsTable 리디자인) | 표는 넘치지 않게 칸을 줄임 | 탭 → 지난 시즌 링크 |
| 선수 목록 | 없음 208:21545 / 208:21649 (제안 '등록된 선수가 없습니다.' 지금 코드는 빈 화면). 사진 없음은 PlayerCard Type=사진 없음(209:2827 / 209:3039 둘째 카드). | 209:2827 / 209:3039: 이름은 카드 폭 안에서 낱말 경계로 줄바꿈. PlayerCard 부품 고침(아래 기록). | 포지션 칩 5개는 한 줄에 들어감 | 탭 → 포지션 칩 → 카드(포지션 순, 왼쪽→오른쪽) |
| 선수 상세 | 사진 없음은 PlayerHero 합류형과 같은 면, 기록 없음은 합류 줄(137:13033 / 137:13313). 없는 선수는 404. | 이름은 display 2줄까지 | 없음 | 탭 → 관련 소식 → 이전 선수 / 선수 목록 / 다음 선수 |
| 구단소식 (전체, 분류) | 분류에 글 없음 208:21724 / 208:21812 (news.empty + '구단소식 전체 보기 →'). 배너 0장이면 배너 줄을 숨긴다. 사진 없는 카드는 썸네일 자리에 엠블럼 대체 그림(코드 EmblemFallback). | NewsCard 제목은 2줄에서 줄임(…, 코드 line-clamp 2), 배너 제목은 3줄 | 탭 6개 넘침, 209:3222 규칙 | 탭 → 배너(이전/다음) → 카드 → 더 보기(누르면 새로 보인 첫 카드로 초점, 코드 그대로) |
| 기사 상세 | 사진 없음 209:1346 / 209:1439: 사진 칸을 통째로 뺀다(빈 칸이나 대체 그림 없음, BR-015). | 같은 프레임: h1 은 줄임 없이 여러 줄, 이전/다음 글 제목은 줄바꿈 | 탭 넘침 같음 | 공유 → 사진 크게 보기 → 본문 링크 → 다음 글 → 이전 글 → 목록. 크게 보기는 닫기 버튼으로 초점, 닫으면 연 버튼으로 돌아감(코드 그대로) |
| 구단영상 | 208:21724 / 208:21812 와 같은 빈 상자 | VideoCard 제목 2줄 줄임 | 같음 | 탭 → 카드 → 더 보기 |
| 포스팅 | 고른 분류나 출처에 글 없음 208:21871 / 208:21985 (posting.empty + '전체 보기 →'). 분류 탭과 칩은 남긴다. | PostingCard 제목 2줄 줄임 | 분류 탭과 칩은 줄바꿈 가운데 | 탭 → 분류 탭 → 출처 칩 → 카드 → 더 보기 |
| 구단소개, 연혁, 엠블럼/유니폼, 오시는 길 | 내용이 없는 블록은 숨김(코드 그대로). 오시는 길 지도를 못 불러오면 주소 상자(코드 VenueMap fallback), 값이 없으면 '준비 중'. | 연혁 한 줄 글은 줄바꿈 | 탭 4개, 휴대폰에서 넘치면 209:3222 규칙 | 탭 → 본문 링크 → (엠블럼) 엠블럼/유니폼 탭 |
| 코칭스태프 | 없음 208:22070 / 208:22158 (제안. 지금 코드는 섹션째 숨겨 빈 화면). 사진 없음은 StaffCard Type=사진 없음(155:18888 / 155:19181). | 직함과 이름은 줄바꿈 | 탭 2개 | 탭 → 카드 순서 |
| 스폰서 | 없음 208:22217 / 208:22306 (제안 '등록된 스폰서가 없습니다.' + 스폰서십 문의 상자는 남김) | 이름이 길면 SponsorTile 아래 이름 줄바꿈 | 없음 | 로고(링크) 등급 순 → 스폰서십 문의 버튼 |
| 문의 | 값이 없으면 '준비 중'(코드 그대로) | 없음 | 없음 | 메일 → 전화 |
| 사이트맵 | 고정 | 없음 | 없음 | 묶음 순서, 위→아래 |
| 404 | 고정 | 없음 | 없음 | 구단소식 목록 → 메인으로 |

'제안'은 시안만 있고 코드에는 없는 동작이다. 넣을지는 기능 세션과 총괄이 정한다.

### NextMatchHero v2 ② 좌우 분할 (소유자 확정 2026-11-11, 기준 원본)

피그마 섹션 223:24706. 확정 프레임: PC 223:24911, PC 제천FS 대체 223:24989, PC 긴 이름 227:187, 휴대폰 223:25069, 휴대폰 긴 이름 227:263, 휴대폰 제천FS 227:310. ①, ③ 은 '[보관: 선택 안 됨]'. 캡처는 docs/figma-captures/nmh-v2/2-*.jpg. 아래에 없는 값(버튼, 대회 태그, 날짜, 장소 + HOME, 가운데 정렬 순서)은 위 '가운데 정렬' 표 그대로다.

| 부분 | PC (카드 456) | 휴대폰 (카드 358) | 토큰 |
|---|---|---|---|
| 카드 | 검정, 라운드 16, 안쪽 여백 32, 줄 간격 16. 히어로 아래 끝에서 32 위에 붙인다(아래 맞춤) | 안쪽 여백 16, 줄 간격 12. 화면 580 에서 12 위에 아래 맞춤(카드와 버튼이 첫 화면 안) | color/black, radius/l |
| 파랑 반쪽 | 카드 왼쪽, 전체 높이, 카드 라운드로 잘림. 경계 사선 위 x = 50% + 16, 아래 x = 50% - 40(VS 가운데를 지남) | 위 50% + 10, 아래 50% - 30 | color/blue, 그라데이션 없음, 카드에 딸린 면이라 '떠 있는 박스'가 아님 |
| 라벨 NEXT HOME MATCH | 20 Bold (12 에서 키움, 소유자 2026-11-11 '작게 두지 말고') | 16 Bold | kfa/m/h3 / kfa/m/h4, color/yellow |
| 대진 줄 | [160 \| 56 \| 160] 사이 8, 엠블럼 칸 높이 112 | [135 \| 40 \| 135] 사이 8, 칸 높이 72 | - |
| 우리 엠블럼 | MatchEmblem 우리 팀 112 (88x112) | 72 (56x72) | emblem-mark.png, 테두리 없음, 바탕 없음 |
| 상대 엠블럼 | MatchEmblem 상대 112 (원본 비율, 높이 112) / 원본 없으면 대체 112 | 72 | public/crests/*.png / 방패 선 color/on-dark |
| 팀 이름 | 24 Bold, 2줄까지, 낱말 경계 줄바꿈(word-break: keep-all) | 20 Bold (16 에서 키움) | kfa/pc/h3 / kfa/m/h3, color/on-dark |
| VS | 40 Bold | 28 Bold | kfa/pc/vs / kfa/m/vs, color/on-dark |

**좁은 휴대폰(390 미만, 기능 실측 2026-11-11: 320/360/375 에서 우리 이름 2줄, 히어로 602)**: 팀 이름 kfa/m/h4 16 Bold, 엠블럼 칸 64 로 줄인다(라벨, VS, 날짜, 버튼은 그대로). 360 에서는 칸 [120 | 40 | 120] 에 '서울은평 덴포스' 16 Bold(약 108)가 한 줄로 들어간다. 320 은 칸 100 이라 두 줄이 될 수 있는데, 그대로 두고 첫 화면을 조금 넘는 것은 받아들인다(카드 아래 맞춤, 버튼은 스크롤 한 번).

**PC 확정 추가 (소유자 2026-11-13: A 세로 압축 + C 한 줄 헤더 + D 넓은 내용 폭, 휴대폰과 메가메뉴 위치는 그대로)**
- A 카드(PC): 456 폭 그대로, 안쪽 여백 위아래 20(space/l) 좌우 32, 줄 간격 12(space/s), 엠블럼과 이름 사이 8(space/xs). 순서 라벨 → 대진 → 날짜 → [대회 태그, 간격 12, @장소 + HOME] 한 줄 → 버튼. 글자와 엠블럼 크기 그대로. 높이 368(긴 이름 2줄 397). 사선 +16/-40, (다) 질감, 아래 32 그대로.
- C 헤더: Header 39:36 에 버전=한 줄 (C) Desktop 9변형(247:2 등). 윗줄(TopBar) 없이 메뉴 오른쪽에 구분선(1x20, color/line-on-dark, 앞뒤 space/l 24, 2026-11-13 프레임 32 를 코드와 같은 24 로 정정) + 인스타, MD스토어, 사이트맵(사이 space/m 16). 높이 80(두 줄 124 에서 44 줄어 히어로가 위로).
- D 내용 폭: 피그마 변수 layout/container-wide 1480, layout/gutter-wide 40(1281px 이상, 내용 최대 1400). 1280 이하는 layout/container 1200, layout/gutter 20 그대로. 1440 내용 1360, 1720 내용 1400.
- 확정 프레임: 223:24911 / 223:24989 / 227:187(A + C), 기준 화면 섹션 홈 머리 + 히어로 + 경기 띠 PC 1280 247:3407 / 1440 247:3510 / 1720 247:3717.

**[대체됨 → 아래 '순서 바꿈' 표가 휴대폰 띠 기준] 휴대폰 작은 띠 A 가운데 3줄 (소유자 확정 2026-11-14, D-088, 720 이하만. PC 와 태블릿 카드는 위 표 그대로)** — 카드 폭, 여백, 파랑 반쪽, 대진, 화살표 값은 그대로 기준이고 줄 구성과 높이만 아래 표가 대신한다.
피그마 섹션 274:26714, 확정 프레임 360 274:26717 / 390 274:26795 / 430 274:26873 / 390 긴 이름 274:26951. 캡처 docs/figma-captures/phone-strip/.

| 부분 | 값 | 토큰 |
|---|---|---|
| 카드 | 폭 화면 - 32(좌우 16), 높이 내용대로(390 에서 138), 검정, 라운드 16, 그림자 없음, 히어로 아래 끝에서 12 위. 버튼 없음, 카드 전체가 /match/schedule 링크 | color/black, radius/l, space/s |
| 안쪽 여백, 줄 사이 | 위아래 12, 좌우 16, 줄 사이 8, 한 줄이 넘쳐 나뉠 때 줄 사이 4 | space/s, space/m, space/xs, space/2xs |
| 파랑 반쪽 + 질감 | 지금 카드와 같은 사선(위 50% + 10, 아래 50% - 30), (다) 질감은 히어로 사진 | color/blue |
| 줄 1 (2026-11-14 고침, I-062) | NEXT HOME MATCH(16 Bold yellow) + 날짜(16 Bold on-dark), 사이 8, 가운데, 넘치면 날짜가 다음 줄 | kfa/m/h4 |
| 줄 2 대진 | [우리 엠블럼 32 + 이름] VS [상대 이름 + 상대 엠블럼 32], 엠블럼과 이름 사이 8, 덩어리 사이 12, 이름과 VS 16 Bold on-dark, 세로 가운데. 긴 상대 이름은 낱말 경계에서만 2줄 | MatchEmblem Size=32, kfa/m/h4 |
| 줄 3 (2026-11-14 고침, I-062) | 대회/라운드 태그(caption 12) + [@장소(body-s on-dark-sub) + HOME 배지 + →] 한 덩어리, 사이 8, 가운데. 넘치면 덩어리째 다음 줄(KFA 폭 382 라 360 ~ 430 모두 두 줄: 태그 / 장소 덩어리) | kfa/caption, kfa/body-s |
| 화살표 | → 16 Bold on-dark, aria-hidden(사이트 '전체보기 →' 와 같은 방식) | kfa/m/h4 |
| 높이 (KFA고딕 폭 기준, 2026-11-14) | 줄 1 폭: 라벨 157.5 + 8 + 날짜 137.4(26일 147.0) = 302.9(312.5). 390 안쪽 326, 430 366 에 한 줄, 360 안쪽 296 에서만 두 줄. 줄 3: 태그 171.4 + 8 + 장소 덩어리 약 203 = 382 라 늘 두 줄. 예상 높이 360 약 162, 390 약 138, 430 약 138, 390 긴 이름 약 145(상대 이름 2줄). 피그마는 임시 글꼴 Noto Sans KR 이라 360 도 줄 1 한 줄로 그려짐(138) | - |

**휴대폰 작은 띠 A 순서 바꿈 [확정 2026-11-14, 휴대폰 띠 기준] (소유자 "리그/라운드를 vs 위에 작게, 기존 위치에 날짜와 시간")** — 위 띠 A 표에서 줄 구성, 줄 사이, 높이를 이 표로 바꾼다(나머지는 위 표 그대로). 피그마 확정 279:27004 / 279:27049 / 279:27094 / 279:27139, 위 띠 A 4장(274:26717 등)과 문구 내림 4장(277:26956 등)은 [대체됨 → 순서 바꿈]. 피그마 섹션 274:26714 다섯째 줄(제목 279:27002). 문구 내림(카드 위 space/m 16, 휴대폰만) 포함.

| 부분 | 값 | 토큰 |
|---|---|---|
| 줄 순서 | ① NEXT HOME MATCH / ② 대회/라운드 / ③ 대진 / ④ 날짜 / ⑤ @장소 + HOME + →. 모든 폭 같은 구조(줄 안 줄바꿈 없음: 가장 긴 줄 대진 266 이 360 안쪽 296 에 들어감, 긴 이름만 상대 이름 2줄) | - |
| 글자 | ① kfa/m/h4 yellow, ② kfa/caption on-dark-sub, ④ kfa/m/h4 on-dark(16 Bold 그대로, 날짜가 대진 다음으로 중요해서 낮추지 않음), ⑤ kfa/body-s + HOME 배지 + → | - |
| 줄 사이 | 모두 4. 카드 줄 사이 space/xs 8 을 space/2xs 4 로 줄임(8 이면 161.6, +23). ②+③, ④+⑤ 는 한 묶음 | space/2xs |
| 안쪽 여백 | 위아래 12, 좌우 16 그대로 | space/s, space/m |
| 높이 (KFA고딕, 줄 높이 라벨/날짜 19.2, 태그 19.2, 대진 32, 장소 24) | 12 + 19.2 + 4 + 19.2 + 4 + 32 + 4 + 19.2 + 4 + 24 + 12 = 153.6. 360 / 390 / 430 모두 153.6, 390 긴 이름 160(상대 이름 2줄 38.4) | - |
| 지금 배포본 대비 | 390 138.4 → 153.6(+15), 430 138.4 → 153.6(+15), 360 161.6 → 153.6(-8) | - |
| 문구 위 끝 y (머리 60 포함, 문구 높이 111, 카드 위 16, 카드 아래 12) | 441 - 카드 높이 = 287(360 / 390 / 430), 긴 이름 281. 지금 배포 예정 360 279 / 390 302 / 430 302 | - |
| 430 에서 ①+② 한 줄 | 라벨 157.5 + 8 + 대회 171.4 = 336.9 라 430 안쪽 366 에는 들어가지만 제안하지 않음(모든 폭 같은 구조, 대회는 VS 바로 위라는 소유자 뜻) | - |

**경기 영상 (소유자 확정 2026-11-14 "추천대로")** — 피그마 섹션 283:27104. 확정: ② H1 구단영상 맨 위 PC 283:27105 / 휴대폰 283:27295, H2 홈 HIGHLIGHTS PC 284:28825 / 휴대폰 284:29003, ③ L1 홈 경기 띠 PC 285:29009 / 휴대폰 289:29275, L2 경기일정 표 PC 285:29461 / 휴대폰 285:29545, L3 다음 홈경기 카드 PC 285:29280, L4 (가) 휴대폰 띠 285:29363. 보관: H3 경기결과 맨 위(283:27457 / 283:27651), L4 (나)(285:29413). 홈 프레임은 운영 구조(D-085 경기 띠 제목 줄 없음, 휴대폰 히어로 띠 순서 바꿈 D-089).

| 부분 | 값 | 토큰 |
|---|---|---|
| HighlightCard | 구단영상 VideoCard 짜임. 폭 PC 285(내용 1200, 4칸, 사이 20), 휴대폰 280 가로 넘김(사이 12, 다음 카드 살짝 보임). 썸네일과 글자 사이 12. 카드 전체가 유튜브 새 창 링크, 최신순 4개(경기마다 1개) | space/ml, space/s |
| 썸네일 | 16:9(285 x 160, 280 x 158), 라운드 10, 유튜브 썸네일 cover, PlayMark 36 왼쪽 아래 12(VideoCard 와 같음) | radius/m |
| 글자 3줄 (사이 4) | 분류 '하이라이트 ↗' kfa/caption color/blue / 제목 '홈팀 스코어 원정팀'(홈팀 왼쪽 BR-002, 스코어만 color/blue) kfa/m/h4 color/text, 2줄까지 / '날짜(2026.11.29) + 공백 2칸 + 대회/라운드' kfa/caption color/text-sub | space/2xs |
| H1 구단영상 | 본문 inner 맨 위 '경기 하이라이트' 칸(인스타 칸과 같은 머리: 노랑 마크 + 제목, 오른쪽 링크 없음), 칸 안 머리와 카드 사이 24, 아래 기존 영상 격자 그대로(칸 사이 inner 간격 그대로) | space/l |
| H2 홈 | 경기 띠(MatchStrip) 바로 아래, 스폰서 띠 위. 머리 'HIGHLIGHTS' + 오른쪽 '전체보기 →'(/news/video). 바탕과 여백은 INSTAGRAM 칸과 같음(PC 위아래 72 / 휴대폰 48, 좌우 내용 폭) | - |
| LIVE 배지 | 높이 18, 좌우 8, 위아래 2, 사이 4. color/yellow 바탕 + 점 6(color/black) + 'LIVE' kfa/label color/black, radius/pill, 깜빡임 없음 | space/xs, space/2xs, radius/pill |
| 생중계 보기 ↗ 버튼 | 높이 44, 새 창. 어두운 면(홈 경기 띠): 좌우 16, line-on-dark 1px, radius/m, kfa/body-s on-dark(하이라이트 ↗ 버튼과 같음). 밝은 표(경기일정): 좌우 12, line 1px, radius/s, kfa/caption text, bg. 다음 홈경기 카드 PC: '경기일정' 버튼 모양 그대로(on-dark 1px, radius/m, kfa/m/h4) 두 버튼 아래 한 줄 폭 328, 카드 368 → 424 | space/m, space/s, radius/m, radius/s |
| 놓는 자리 | L1 다음 경기 칸 라벨 오른쪽 LIVE(사이 8) + 칸 맨 아래 버튼. L2 PC 경기일정 칸(날짜, 시간 아래) LIVE + 결과 칸에 버튼, 휴대폰 일시 칸 LIVE + 대진표 칸 장소 아래 버튼. L3 라벨 오른쪽 LIVE. L4 (가) 라벨 오른쪽 LIVE, 띠 전체 링크가 생중계 새 창으로 바뀌고 → 대신 ↗ (높이 그대로) | space/xs |
| 표시 시간 | 킥오프 2시간 전부터 결과 입력(종료) 전까지, 결과가 늦어도 킥오프 4시간 뒤에는 끔. replay_url 없으면 LIVE 와 버튼 모두 숨김. 종료 뒤에는 지금처럼 하이라이트 / 다시보기 | - |

**매치데이 포스터 팝업 (소유자 확정 2026-11-14, P3 포스터만 크게 + X 없음 + 버튼 줄 없음, 운영 임시판 85e57d4 와 같음)** — 피그마 섹션 295:29579 넷째 줄(제목 '제목 확정'): PC 1280x800 MATCH DAY 297:29767 / 390x844 MATCH DAY 297:29874 / 360x640 MATCH DAY 297:30031 / 390x844 FULL TIME 297:30141. P1, P2 는 [보관: 선택 안 됨], 앞 P3 6장은 [대체됨 → 확정 줄]. 캡처 docs/figma-captures/matchday-popup/confirmed-p3.jpg.

| 부분 | 값 | 토큰 |
|---|---|---|
| 덮개 | ::backdrop 단색 반투명, 누르면 닫힘, Esc 도 닫힘 | color/overlay-strong |
| 포스터 | 3:4, 라운드 10, 바탕 black-soft. 누르면 그 경기 구단 인스타그램 게시물 새 창. MATCH DAY = 경기 당일 0시 ~ 경기 끝, FULL TIME = 드라이브에 올라온 포스터 그림 그대로 23:59 까지(결과 템플릿 안 씀) | radius/m, color/black-soft |
| 아래 줄 | 포스터 아래 12 띄워 [오늘 하루 보지 않기 | 닫기] 양끝, 각 높이 44 좌우 8, kfa/body-s color/on-dark. X 없음, 다른 버튼 없음 | space/s, space/xs |
| 휴대폰 (720 이하) | 화면 가운데, 가장자리 16. 폭 = max(240, min(화면 - 32, (화면 높이 - 32 - 12 - 44) x 3/4)). 390x844 → 358x477(팝업 533, 위 156), 360x640 → 328x437(팝업 493, 위 74) | space/m |
| PC (721 이상) | 오른쪽 아래 32. 폭 = max(240, min(360, (화면 높이 - 64 - 12 - 44) x 3/4)). 1280x800 → 360x480(팝업 536, x 888, y 232) | space/xl |
| 넘침 | 높이가 모자라 폭이 240 이 되면 더 줄이지 않고 팝업 안을 세로로 넘김 | - |
| 초점 | 열릴 때 대화 상자 자체(테두리 안 보임), Tab 으로 포스터 링크와 두 버튼에 on-dark 2px 바깥 2 | color/on-dark |

**선수 기록 줄 (소유자 확정 2026-11-16, 안A 큰 줄 + 작은 줄)** — 피그마 섹션 302:29926, 확정 PC 필드 302:29939 / PC 골레이로 302:29971 / 휴대폰 필드 302:30006 / 휴대폰 골레이로 302:30038 / 휴대폰 0경기 302:30073. 안B, 안C 는 [보관: 선택 안 됨]. 선수 상세 PlayerHero '정보' 칸(줄 사이 space/m 16)에서 기록 줄만 바뀜. 캡처 docs/figma-captures/player-record/optA-big-line-plus-small.jpg.

| 부분 | 값 | 토큰 |
|---|---|---|
| 큰 줄 | **(D-106 2026-12-07: 출전 수 뺌 → 필드 'N골', 골레이로 '실점 N')** 필드 'N경기 / N골', 골레이로 'N경기 / 실점 N'. kfa/pc/number-l 56(휴대폰 kfa/m/number-l 40, 태블릿 44 그대로) on-dark, 지금 '12경기 / 10골' 자리 그대로 | kfa/pc/number-l, kfa/m/number-l |
| 작은 줄 | 큰 줄 바로 아래(정보 칸 줄 사이 16). 필드 [선발 N] [경고 N] [퇴장 N], 골레이로 [선발 N] [득점 N] [경고 N] [퇴장 N]. 항목 사이 16, 항목 안 사이 4 | space/m, space/2xs |
| 작은 줄 항목 | (카드 표시) + 이름 kfa/body-s 14 on-dark-sub + 숫자 kfa/pc/h3 24 Bold(휴대폰 kfa/m/h3 20) on-dark. 값 0 도 그대로 보임 | kfa/body-s, kfa/pc/h3, kfa/m/h3 |
| 카드 표시 | 이름 앞 8x11 사각(모서리 1.5, 꾸밈이라 낭독 숨김). 경고 color/yellow, 퇴장 color/loss | color/yellow, color/loss |
| 출처 줄 | kfa/caption on-dark-sub. 필드 '선발/득점/경고/퇴장: 2026-27 FK1리그 기록지 / 자료: 한국풋살연맹'(D-106 전 '출장/…'), 골레이로는 끝에 ' / 실점: 구단 입력' | kfa/caption |
| 0경기 | 큰 줄 숨김(D-106, 전 '0경기'), 작은 줄 숨김, 출처 줄 자리에 '2026-27 시즌 출장 기록이 아직 없습니다'(kfa/caption on-dark-sub) | - |
| 실점 | 골레이로만, 관리자가 경기마다 입력(기록지에 없음, 소유자 2026-11-16) | - |

**구단영상 롱폼 줄 (소유자 확정 2026-11-20, 안 A: 썸네일 16:9 + 작은 제목 '유튜브 영상' + 휴대폰 넘김)** — 피그마 섹션 307:29926. 확정: PC 1280 307:29928(1개) / 307:30143(4개), 태블릿 960 308:33051(1개) / 308:33267(4개), 휴대폰 390 넘김 307:31315(1개) / 307:31503(4개). 나머지 변형은 [보관: 선택 안 됨]. 3:2 잘림 비교 308:33965. 캡처 docs/figma-captures/video-longform/confirmed-16x9.jpg.

| 부분 | 값 | 토큰 / 코드 |
|---|---|---|
| 자리 | /news/video 본문 맨 위. 순서 롱폼 줄 → 경기 하이라이트(H1) → 릴스 세로 칸(D-061 그대로). 줄 사이는 지금 칸 사이 간격 그대로(하이라이트 묶음 아래 section-gap) | --section-gap |
| 머리 | 경기 하이라이트와 같은 Section 머리(노랑 마크 + 제목, 오른쪽 링크 없음), 제목 '유튜브 영상'. 머리와 카드 사이 24 | Section contained={false}, space/l |
| 카드 | 기존 NewsCard 그대로(분류 / 제목 / 날짜). 롱폼 줄만 썸네일 비율 16:9(기본 3:2 대신), 사진 cover, 바탕 black-soft, 라운드 10, 썸네일과 글 사이 12, 글 사이 4 | radius/m, space/s, space/2xs |
| 글 | 분류 '구단영상' kfa/caption color/blue, 제목 kfa/m/h4 16 Bold 2줄까지, 날짜 kfa/caption color/text-sub(2026.11.19) | kfa/caption, kfa/m/h4 |
| 재생 표시 | PlayMark 36, **오른쪽 아래 12** (모든 폭. 소유자 2026-11-20 — 썸네일 왼쪽 아래 글자와 겹치지 않게. 경기 하이라이트 카드는 왼쪽 아래 그대로라 다름) | PlayMark place="end", NewsCard LONGFORM_PLAY_PLACE |
| PC (961 이상) | NewsGrid 4칸, 칸 사이 24, 줄 사이 32. 1200 내용에서 카드 282, 썸네일 282x159. 1개면 왼쪽 첫 칸만 | space/l, space/xl |
| 태블릿 (721~960) | 2칸(NewsGrid 960 이하 규칙), 920 내용에서 카드 448, 썸네일 448x252 | - |
| 휴대폰 (720 이하) | NewsGrid scroll: 카드 폭 78%(390 → 279, 썸네일 279x157), 카드 사이 14(기존 scroll 코드 값), 화면 끝까지 넘김, 처음 위치 맞춤(scroll-snap). 목록 행(120x80)으로 바꾸지 않음 | NewsGrid scroll |
| 대상 | 유튜브 '덴포스 DENFORCE SPORTS' 롱폼 중 제목에 '은평', 쇼츠 제외, 최신순. 썸네일 maxresdefault 1280x720 | - |

해결(2026-11-20): 왼쪽 아래 PlayMark(282 기준 x 12~48, y 111~147)가 썸네일 글자 'EP.01 새로운 시작'(x 17~138, y 112~147)과 겹쳐 롱폼 줄만 오른쪽 아래로 옮김(282 기준 x 234~270, y 111~147).

**우리 엠블럼 규칙(모든 곳 공통, 17ddf61 의 흰 바탕을 대신함)**: public/brand/emblem-mark.png(SINCE 2012 줄 없음)를 테두리와 바탕 없이 그대로 쓴다. 깃발의 검은 외곽선이 어두운 면, 파랑 면, 흰 면 모두에서 경계가 된다. MatchEmblem 190:734 우리 팀 9크기(112, 96, 88, 72, 64, 56, 40, 32, 24)를 이 파일로 바꾸고 바깥선을 지웠다. 그래서 경기 3칸 띠(200:21536 / 200:21621)와 경기표, 순위표 24 에도 그대로 이어진다. 파랑 반쪽은 이 카드에만 쓰고, 띠와 표 바탕은 지금 그대로다.

## 기능 세션 결정 (총괄이 합칠 때 DECISION_LOG 로 옮겨 주세요)

- 새 의존성 없음: 피그마 타입은 `figma-plugin/src/figma.d.ts`(쓰는 API 만), 플러그인 묶기는 저장소 typescript 로(`scripts/figma/plugin-bundle.ts`). `@figma/plugin-typings`/esbuild 는 DEPENDENCY_POLICY 승인 대상이라 넣지 않았다.
- 이미지 중계 `GET /api/figma/image?src=…` 추가: 플러그인 화면 출처가 null 이라 CORS 가 필요하고, networkAccess 가 eunpyeong-fs.com 하나라 Supabase 저장소에 직접 닿지 못한다. 허용 목록은 사이트 public 파일 + Supabase 공개 `media` 버킷만(SSRF 방지), PNG/JPEG/GIF, 10MB.
- `figma-plugin/dist/` 는 커밋한다 (소유자가 빌드 없이 설치). 테스트가 최신인지 확인.
- 피그마 변수 이름 = 토큰 경로(`color/blue`), 컬렉션 = Color/Space/Radius/Layout/Font, 모드 Desktop(+휴대폰 값이 있는 컬렉션만 Mobile). 플러그인은 앞부분을 뺀 이름(`blue`)도 같은 변수로 읽는다.
- 글꼴 토큰은 글꼴 파일 안 이름 `KFAGothic TTF` (피그마 변수에는 첫 글꼴만, 비교도 첫 글꼴만).
- 두 공개 API(`/api/figma/feed`, `/api/figma/image`)는 `Access-Control-Allow-Origin: *` — SECURITY_GUIDELINES 5항('`*` 금지')의 예외. 피그마 플러그인 화면은 출처가 `null` 이라 특정 오리진을 적을 수 없고, 둘 다 쿠키/로그인 없는 공개 읽기 전용이다. 자격 증명 헤더(`Access-Control-Allow-Credentials`)는 보내지 않는다. 다른 API 에는 쓰지 않는다.
- 'KFA 글꼴 적용' 버튼(총괄 전달, 소유자 결정 "기본적으로 KFA 폰트로"): 디자인 세션이 원격 작업에서 쓴 임시 글꼴 Noto Sans KR 을 소유자 데스크톱에서 KFAGothic TTF 로 바꾼다 (Medium 이하 Regular, SemiBold 이상 Bold). Regular/Bold 둘 중 하나라도 설치되어 있지 않으면 아무것도 바꾸지 않는다. 글꼴 파일은 저장소/플러그인에 넣지 않는다(KFA 라이선스, I-007).
- 토큰 가져오기는 별칭(다른 변수 참조) 값을 덮지 않는다 — 참조 값이 토큰과 다르면 알려만 준다.

## 단계와 완료 기준

| 단계 | 기능 | 디자인 | 완료 기준 |
|---|---|---|---|
| 1 | tokens.css → tokens.json 스크립트 + 테스트 | Foundations 변수/글꼴 (tokens.css 값 그대로) | 피그마 변수 값 = tokens.json (총괄이 대조) |
| 2 | `/api/figma/feed` + 테스트 (배포는 총괄) | References + Components(리디자인 부품, 부품 지도 채움) + Screens Site 시안 PC/휴대폰 (홈 먼저) | 리디자인 기준 체크리스트 통과 → 총괄 검토 → 소유자 승인 |
| 3 | 피그마 플러그인 (포스터 채우기, 토큰 내보내기/가져오기) | Posters 템플릿 4종 (레이어 이름 = B 필드) | 플러그인으로 다음 경기 MATCH DAY 포스터가 채워짐 |
| 4 | 토큰 어긋남 검사(테스트) + 사용법 문서 | 00 안내 페이지 | 소유자가 혼자 써 볼 수 있음 |

## 보고

- 각 세션은 단계마다 브랜치에 커밋/푸시하고, 이 문서 '진행 기록'에 한 줄 남긴다.
- 막히면(권한, 플랜 한계, 판단 필요) 바로 멈추고 기록에 적는다 — 총괄이 확인해 소유자에게 묻는다.

## 진행 기록

- 2026-11-09 총괄: 피그마 파일 생성, 이 계획서 작성, 기능/디자인 세션 시작.
- 2026-11-09 디자인: 1단계 01 Foundations — 페이지 6개(00~05) 생성, 변수 컬렉션 `Color`(19개, 모드 Value) · `Radius`(s 6, m 10) · `Layout`(container/gutter/header-h/section-gap, 모드 Desktop/Mobile) 값은 tokens.css 그대로, 이름은 약속 A 경로, WEB 코드 문법 `var(--…)`. 글꼴 스타일 `kfa/<크기> Regular|Bold` 34개. 견본 시트 노드 3:69 (페이지 3:2), 스크린샷 확인. 참고: ① tokens.css 에 간격(space) 토큰이 없어 `Space` 컬렉션은 만들지 않음(값 발명 금지) — tokens.json 에 생기면 추가. ② KFA고딕은 피그마 글꼴 목록에 없음(사이트 로컬 글꼴, Pro 플랜은 팀 글꼴 업로드 불가) → CSS 대체 순서의 `Noto Sans KR` 로 스타일을 만듦. 소유자가 데스크톱 앱에 KFA고딕을 설치하면 스타일 글꼴만 바꾸면 된다(총괄 확인 필요).
- 2026-11-09 디자인: 2단계 02 Components (사이트 부품) — 실제 사이트(eunpyeong-fs.com)를 Playwright 로 렌더한 DOM 을 html_to_figma 로 옮겨 1:1 재현, 컴포넌트로 변환. 색은 Color 변수에 자동 결합(채움/선 584 중 562, 나머지 22개는 코드 CSS 의 rgba 리터럴 오버레이로 토큰에 없음), 글자는 kfa 스타일, 라운드 6/10 은 radius 변수. 세트: Header(Active 없음/구단/구단소식/선수단/경기/스폰서/문의 × Device) 39:36, TopBar 39:35(휴대폰은 사이트에서 숨김), Hero 39:37, Footer 39:38, PageHeader(Default/Compact × Device) 39:39, MatchTable 39:40, MatchCard(Result/Upcoming) 39:41 외 단일 18종. 페이지 3:3, 스크린샷 확인.
- 2026-11-09 디자인: 3단계 03 Screens — Site — 공개 페이지 25개 × PC 1280 / Mobile 390 = 프레임 50개 (페이지 3:4, PC 47:2~71:2, Mobile 72:2~96:2). 사이트 캡처와 스크린샷 대조 확인. TopBar/Header/Footer 는 02 컴포넌트 인스턴스. 남은 차이: ① 영상 글의 인스타그램/유튜브 임베드와 오시는 길 네이버 지도는 iframe/스크립트라 빈 자리 상자 ② 글꼴은 Noto Sans KR 대체. 변환기 보정: 표 셀 max-width:0(말줄임) 폭, 휴대폰 홈 가로 스크롤 카드 폭을 사이트 값으로 맞춤.
- 2026-11-09 디자인: 5단계 05 Posters — 템플릿 컴포넌트 8개 (페이지 3:6): `MATCH DAY / 1080x1350` 98:2, `경기결과 / 1080x1350` 98:34, `WELCOME / 1080x1350` 98:64, `GOOD LUCK / 1080x1350` 98:81, 같은 이름의 `/ 1080x1080` 98:95, 98:127, 98:157, 98:174. 레이어 이름은 기능 세션이 확정한 B-2 필드 그대로(`#clubName` `#clubNameEn` `#clubEmblem` `#clubUrl` `#competition` `#round` `#matchLabel` `#homeTeam` `#awayTeam` `#homeAway` `#date` `#time` `#venue` `#score` `#resultLabel` `#scorers` `#playerName` `#playerNumber` `#positionLabel` `#playerPhoto` `#sponsorLogo`×5). 이미지 필드는 사각형(채우기 color/bg-soft). 색은 Color 변수만. 형식은 구단 인스타 WELCOME/GOOD LUCK 이미지를 참고. 스크린샷 확인. 참고: 경기결과 배지는 승(color/win) 색으로 만들어 둠 — 무/패 색 자동 전환은 플러그인 쪽 판단(기능 세션).
- 2026-11-09 디자인: 총괄 멈춤 지시 받음 (02:58 발송, 이 세션에는 03:40 도착 — 그 전에 03 Screens Site 와 05 Posters, 00 안내는 이미 만들어 둠). 지시에 따라 04 Screens Admin 은 시작 전에 중단(관리자 화면 구조 명세만 세션 임시 폴더에 있음, 파일에는 없음). 이미 만든 03/05/00 은 지우지 않고 그대로 둠 — 방향 확정 뒤 유지/삭제/수정은 총괄 판단. 01 Foundations, 02 Components 는 완료 상태. 다음 지시 대기.
- 2026-11-09 디자인: 글꼴 결정(KFA고딕 하나) 반영 — `listAvailableFontsAsync` 에 'KFAGothic TTF' 없음(피그마 클라우드는 이 컨테이너에서 글꼴을 설치할 수 없고, Pro 플랜은 팀 글꼴 업로드 불가). 그래서 Noto Sans KR Regular/Bold 두 굵기만 임시로 쓰고, 파일 안의 모든 글자(02 365, 03 2460, 05 76, 00, 01 구간)를 글꼴 스타일에 연결함(스타일 없는 글자 0, Black/Medium 굵기 제거). 사이트 줄간격/자간을 지키려고 스타일 이름에 `/lh 숫자`, `/ls 숫자` 꼬리를 붙인 변형 스타일이 있음(총 112개, 모두 kfa/ 로 시작). 이전 단계에서 줄간격을 덮어써 스타일 연결이 풀렸던 문제도 이것으로 바로잡음. 소유자 지시 "KFA고딕 받아서 진행": 저장소 src/fonts 의 woff2 를 TTF 로 바꿔(패밀리 'KFAGothic TTF') 소유자에게 전달 — 소유자 PC 에 설치하고 피그마 데스크톱 앱에서 이 파일을 연 뒤 알려 주면 112개 스타일의 글꼴을 한 번에 KFAGothic TTF 로 바꾼다(또는 플러그인 'KFA 글꼴 적용'). TTF 는 사용 조건 미확인(I-007)이라 저장소에 커밋하지 않음.
- 2026-11-09 디자인: 총괄 결정 반영 — 기존 결과물 모두 유지. 03 페이지의 50프레임을 섹션 `현재 사이트 (2026-11-09)`(104:3931, 기준선)로 묶고, 그 오른쪽에 빈 섹션 `리디자인 시안`(104:3932)을 만들어 둠. 02 부품 25종, 부품 지도, 05 포스터, 00 안내 유지. 04 Admin 보류. 리디자인 기준(FIGMA_SYNC.md) 대기.
- 2026-11-09 기능: 1단계 토큰 — `scripts/figma/tokens.ts`(변환/비교 순수 함수) + `build-tokens.ts`(`npm run figma:tokens`, `--check`) + `check-figma.ts`(`npm run figma:check <내보낸 JSON>`) → `design/tokens.json` 생성, 테스트 `tests/figma-tokens.test.ts`. tokens.css 에 `--space-*` 가 없어 `space` 그룹은 비어 있음(만들지 않음). 글꼴 이름은 파일 안 이름 `KFAGothic TTF`.
- 2026-11-09 기능: 2단계 포스터 데이터 — `GET /api/figma/feed`(`src/app/api/figma/feed/route.ts`, 변환 `src/lib/figma-feed.ts`, 테스트 `tests/figma-feed.test.ts`). 응답 모양/필드 이름/템플릿 규칙을 위 B-1~B-3 표로 확정. 로컬 정적 데이터 모드 빌드/응답 확인. **운영 배포 전이라 eunpyeong-fs.com 에는 아직 없음 — 총괄 배포 필요.**
- 2026-11-09 기능: 3단계 피그마 플러그인 — `figma-plugin/`(manifest, `src/code.ts`, `src/poster.ts`, `src/variables.ts`, `ui.html`, `README.md` 빌드/설치) + 이미지 중계 `/api/figma/image`. `npm run figma:plugin` 으로 `dist/` 생성, 테스트 `tests/figma-plugin.test.ts`. 가짜 피그마 API 로 dist/code.js 를 돌려 가져오기(26개)→다시 가져오기(그대로 26)→내보내기→`figma:check` 차이 0, 포스터 채우기(템플릿 그대로, 복제본 오른쪽) 확인. 실제 피그마 앱 실행은 소유자/총괄 몫(데스크톱 앱 필요).
- 2026-11-09 기능: 4단계 — 토큰 어긋남 검사는 1단계에 포함(`design/figma-variables.json` 이 생기면 `npm test` 가 비교, `npm run figma:check <파일>`). Code Connect 확인 결과는 위 'Code Connect 확인'. **멈춤/총괄 확인 필요: ① `/api/figma/feed`, `/api/figma/image` 운영 배포 ② 디자인 세션 템플릿 레이어 이름을 B-2 표에 맞춤 ③ 위 '기능 세션 결정' DECISION_LOG 반영.**
- 2026-11-09 총괄: 소유자 방향 변경 — 화면은 프로구단급 리디자인 시안 (D-067). 디자인 세션에 Foundations/Components 까지만 하고 대기하라고 전달. 레퍼런스 조사 시작.
- 2026-11-09 기능: 총괄 검토 9건 반영 — ① 루트 .gitignore 예외로 `figma-plugin/dist` 커밋 ② 동명이인: 작별엔 명단 정보 안 붙임, 영입은 제목 포지션 일치 시만, 열쇠는 소식 id (테스트 4개 추가) ③ 이미지 주소 잘못된 %-인코딩 → 400 ④ tokens.css 마지막 선언 세미콜론 없어도 읽음 ⑤ 토큰 가져오기 별칭 덮지 않음 ⑥ B-2 표에서 `isStaff` 빼고 불리언은 레이어용 아님 명시 ⑦ `npm run lint` 에 플러그인 타입 검사 ⑧ CORS `*` 예외를 SECURITY_GUIDELINES/기능 세션 결정에 기록 ⑨ 플러그인 'KFA 글꼴 적용' 버튼 + README 설치 안내.
- 2026-11-09 총괄: 기능 브랜치 검토(9건 수정) 후 합침(8be8d50). 운영 배포 dpl_B2SXftVcpb7RqwB9j51rzrjoLy9X 로 `/api/figma/feed`, `/api/figma/image` 공개(소유자 승인). 운영 피드 확인: 다음 경기 노원제너FS 11/15, 영입 10, 작별 5, 스폰서 10, 개인정보 없음.
- 2026-11-09 총괄: '리디자인 기준' 확정(위 섹션). 디자인 세션에 홈 PC 1280 / 휴대폰 390 시안 시작 지시 — 끝나면 보고하고 멈춤.
- 2026-11-09 디자인: 리디자인 기준 1차(홈) — 01: `Candidates` 컬렉션(Desktop/Mobile, 후보 표 값 그대로 27개: color/on-blue, overlay 4, win/draw/loss-strong, emblem 3, space 9, radius/l, pill, layout 4) + `Font` 컬렉션 font/family='KFAGothic TTF', 글자 단계 kfa/pc/*, kfa/m/* 각 10 + kfa/badge, body-s, caption, label, 견본 110:55. 02: 섹션 `리디자인 (D-067)` 111:2 에 새 부품 TeamCrest 111:15, ResultBadge 111:28, HomeAwayBadge 111:37, CompetitionTag 111:46, NextMatchHero 112:194(8변형), MatchStrip 114:602(8변형), MegaMenu 115:729, PlayersPreview 118:776, InstagramGrid 119:720, 기존 세트에 `버전=리디자인` 변형 추가: Header 39:36, Hero 39:37, Footer 39:38, MatchCard 113:141, SponsorMarquee 119:893, NewsTabs 119:894, NewsCard 116:736, StandingsWidget 119:895, PlayerCard 118:654, QuickLinks 119:896(03 현재 사이트 인스턴스 125개 연결 유지 확인). 03 섹션 `리디자인 시안` 104:3932: PC 1280 — 개막 전 121:3931, 시즌 중 (가득) 121:4619, 휴식기 121:5191, 일부 121:5837, 없음 122:6094, 메뉴 열림 122:6374, 최대 길이 122:6487 / Mobile 390 — 개막 전 124:6888, 시즌 중 (가득) 124:7524, 휴식기 124:8044, 일부 124:8638, 없음 124:9149, 메뉴 열림 124:9397, 최대 길이 124:9449. 데이터는 공개 피드와 사이트 화면(지난 경기 8/25 컵 3:3 다시보기만, 다음 11/15 1R, 11/21 2R 원정, 다음 홈 12/5 화성FS, 2025-26 5위 2승 3무 10패 9점). 주석 115개(프레임 오른쪽 노랑 바탕). 감사: 맨 색/간격/라운드 0, 스타일 없는 글자 0(최대 길이 히어로 4개만 예외), 글꼴 Noto Sans KR Regular/Bold 만, 중간점 0. get_screenshot 확인. 총괄 보고 후 멈춤.
- 2026-11-09 디자인: 총괄 검토 반영 — ① 초점 변형 18개(State 가 있는 세트는 State=초점, 없는 세트는 새 속성 상태=초점): NextMatchHero, Header, SponsorMarquee(멈춤 버튼), MatchCard(영상 버튼), NewsTabs, NewsCard, PlayerCard, QuickLinks. 2px 선, 바깥 2px 간격, 밝은 면 blue / 어두운 면 on-dark / 파랑 면 on-blue. 초점 예시 한 장 126:9950(PC 개막 전 프레임 아래). ② 순위 위젯 숫자 칸 축소(PC 22, 휴대폰 32), PC 는 넘치는 팀 이름을 낱말 경계에서 줄바꿈(서울은평 / 덴포스, 고양불스 / 풋살클럽, 전주시민 / 풋살구단), 휴대폰은 한 줄. 기본 프레임 12개의 여러 줄 글자 27곳과 부품 기본값을 낱말 경계로 줄바꿈(사이트 keep-all 과 같게). ③ 흰 섹션이 이어지는 곳(INSTAGRAM → 바로가기, 휴대폰 리그 순위 → 구단 소식)은 뒤 섹션 위 여백 0 으로 layout/section-gap 한 번만. 인스턴스 396개 연결 정상, 주석 위치 다시 맞춤, get_screenshot 확인.
- 2026-11-09 디자인: 소유자 "KFA고딕 설치됨, 반영" — 원격 use_figma 환경의 글꼴 목록(1,938 패밀리, 구글 글꼴만)에 'KFAGothic TTF' 없음, loadFontAsync 도 실패. 원격 작업은 소유자 PC 의 로컬 글꼴을 쓸 수 없다. 반영은 소유자 PC 피그마 데스크톱에서 플러그인 'KFA 글꼴 적용'으로 한다(figma-plugin/README.md). 모든 글자가 kfa/ 스타일에 연결돼 있어 버튼 한 번에 바뀐다. 적용 뒤 원격에서 스타일 글꼴 이름으로 결과를 확인할 수 있다(화면 렌더는 원격에서 대체 글꼴).
- 2026-11-09 총괄: 소유자 홈 1차 검토 — NextMatchHero 카운트다운 빼고 나머지(경기 3칸 띠, 스폰서 띠 위치, 소식 큰 카드+목록, 순위 7열, 선수단 검정 면, INSTAGRAM, 하위 페이지 머리 검정 면) **모두 승인**. 기준의 카운트다운 부분 삭제.
- 2026-11-09 디자인: 카운트다운 제거 — NextMatchHero 112:194 상태를 있음/없음(+초점)만 남김(남은 시간/당일/킥오프 지남 변형 삭제). 홈 14프레임의 인스턴스를 State=있음으로 바꾸고 히어로 안 위치 다시 맞춤, 관련 [변경] 주석 정리. 휴대폰 히어로 높이 안에 들어감 확인.
- 2026-11-09 디자인: 리디자인 2차(하위 페이지) — 02: PageHeader 39:39 에 버전=리디자인(검정 면 + 사선, Default/Compact × pc/m) 130:654, 130:668, 130:682, 130:696, Chip 130:716, TeamSwitcher 130:725(02 한 장만), MatchTable Row 131:813, PlayerHero 132:816, StandingsTable 리디자인 132:2062, PlayerCard 면=흰, Header 활성 메뉴 리디자인 변형 133:2~133:102. 03 섹션 `리디자인 시안 2차` 136:9513 (20프레임): 경기일정 PC 가득 136:9514, 없음 136:9977 / M 가득 136:10098, 없음 136:10528. 경기결과 PC 가득 136:10620, 없음 136:11324 / M 가득 136:11445, 없음 136:12108. 선수 목록 PC 가득(구분안 1) 137:11897, 동명이인 비교 137:12278 / M 137:12494, 137:12846. 선수 상세 PC 합류(임우성) 137:13033, 기록(김영록) 137:13176 / M 137:13313, 137:13427. 리그순위 PC 지금 시즌 138:13329, 지난 시즌 138:13604 / M 138:14414, 138:14661. 실제 데이터, [변경]/[관리자 칸 필요] 주석. 감사: 맨 색/간격/라운드 0, 스타일 없는 글자 0, 글꼴 Noto Sans KR Regular/Bold 만, 중간점 0, 인스턴스 578개 연결 정상. get_screenshot 확인. 총괄 보고 후 멈춤.
- 2026-11-09 디자인: 총괄 2차 검토 반영 — ① MatchTable Row 131:813 PC 3변형: 대진 칸을 홈팀 칸(이름 + 엠블럼, 오른쪽 정렬) / vs 칸(고정 48) / 원정팀 칸(엠블럼 + 이름, 왼쪽 정렬)으로 나눠 모든 행의 vs 가 같은 세로선, HOME 배지는 경기장소 칸 장소 이름 앞(휴대폰 그대로). ② PlayerHero 132:816 를 전폭 black-soft 면으로 다시 만듦(포지션 라벨 kfa/label yellow, 이름 display on-dark, 합류 줄 또는 기록 number-l on-dark '12경기 / 10골' + 출처 줄 on-dark-sub). 선수 상세 4프레임(137:13033, 137:13176, 137:13313, 137:13427)에서 PageHeader 바로 아래로 옮기고, 관련 소식 아래 '이전 선수 / 선수 목록 / 다음 선수' 줄 추가(목록 순서, 이름 + 포지션, 처음/끝은 빈 칸). ③ StandingsTable 리디자인 4변형 팀명 앞 TeamCrest 24(상대 initial, 우리 엠블럼), 휴대폰 긴 팀명 낱말 경계 줄바꿈. ④ 초점 속성 이름 State 로 통일(NewsCard, PlayerCard, NewsTabs, QuickLinks 의 '상태' → State). ⑤ 구분안 2 주석: 출전 1경기 이상만 출전 줄. [변경] 주석 추가. 감사: 맨 색/간격/라운드 0, 스타일 없는 글자 0, 글꼴 Noto Sans KR Regular/Bold 만, 중간점 0, 인스턴스 646개 연결 정상, 프레임 겹침 0. get_screenshot 확인(경기결과 PC, 선수 상세 PC/휴대폰, 순위 표 PC/휴대폰). 총괄 보고 후 멈춤.
- 2026-11-09 디자인: 총괄 답 반영 — PlayerHero 132:816 합류 줄을 '합류 2026-27 시즌'만으로(포지션은 위 라벨 하나), 선수 상세 합류 2프레임(137:13033, 137:13313) 반영. 기록 선수(김영록)는 라벨 + 이름 + 기록 숫자 + 출처로 포지션 중복 없음 확인. get_screenshot 확인. 멈춤(동명이인 구분안과 2차 승인은 소유자 답 대기).
- 2026-11-09 총괄: 소유자 2차 묶음(경기일정/결과, 선수 목록/상세, 리그순위, 하위 페이지 머리) **승인**, 동명이인 표시는 **구분안 2**. 디자인 세션에 3차 묶음 지시.
- 2026-11-09 디자인: 동명이인 구분안 2 적용 — PlayerCard 118:654 에 불린 '기록 줄'(기본 끔, 홈 카드 그대로). 선수 목록 PC 137:11897 / 휴대폰 137:12494 를 구분안 2로(카드 아래 '2025-26 출전 N경기' 출전 1경기 이상 7명, 나머지 같은 높이 빈 줄, 목록 아래 출처 줄), 프레임 이름 '(구분안 2)'. 비교 프레임 137:12278, 137:12846 은 '결정: 구분안 2' 주석만 달고 남김.
- 2026-11-09 디자인: 리디자인 3차(하위 페이지 4, 5번) — 02 새/변형 부품: NewsBanner 145:782(Count 여러 장/1장, 넘김 44 + 점 + 쪽수 + 멈춤), VideoCard 145:810(9:16), PostingCard 145:847, StaffCard 145:881(사진 없음 = black-soft + 엠블럼), SponsorTile 146:712, AchievementStrip 146:737, MoreButton 146:744, PageHeader 탭 4~6 불린. 03 섹션 `리디자인 시안 3차 (하위 페이지)` 148:15483 (33프레임): 구단소식 전체 PC 배너 여러 장 148:15484, 1장 148:15763 / M 148:16027, 148:16277. 구단영상 PC 149:16417 / M 149:16726. 포스팅 PC 150:16947 / M 150:17391. 기사 상세 PC 151:17695 / M 151:17850 / 사진 크게 보기 열림 151:17976. 구단소개 PC 152:17901 / M 152:18356. 연혁 PC 152:18164 / M 152:18590. 엠블럼/유니폼 PC 엠블럼 탭 154:18327, 유니폼 탭 154:18504 / M 154:18646, 154:18794. 오시는 길 PC 155:18731 / M 155:19053. 코칭스태프 PC 155:18888 / M 155:19181. 스폰서 PC 157:19165 / M 157:19509. 문의 PC 157:19356 / M 157:19671. 사이트맵 PC 158:19633 / M 158:20009. 404 없는 주소 PC 158:19785 / M 158:20132, 없는 글 PC 158:19896 / M 158:20214. 실제 데이터(사이트 캡처의 글과 사진, 유니폼 사진은 사이트 원본을 올림). [변경]/[확인] 주석. 감사: 맨 색/간격/라운드 0, 스타일 없는 글자 0, 글꼴 Noto Sans KR Regular/Bold 만, 중간점 0, 인스턴스 310개 연결 정상, 프레임 겹침 0, 낱말 경계 줄바꿈 68곳. get_screenshot 확인. 총괄 보고 후 멈춤.
- 2026-11-09 디자인: 3차 검토 답 반영 — 구단소식 격자 주석 [변경: 12개씩 → 16개씩], 'PARTNERSHIP' [소유자 확인], 사이트 안 404 '구단소식 목록' 버튼 [변경](총괄 승인) 주석 정리.
- 2026-11-09 디자인: 4차 — ① 05 Posters: 섹션 `포스터 (리디자인 D-067)` 에 새 템플릿 8개(MATCH DAY 161:18 / 161:38, 경기결과 161:58 / 161:82, WELCOME 162:2 / 162:22, GOOD LUCK 162:42 / 162:60, 각 1080x1350 / 1080x1080). black 바탕, 사선 blue 면 하나(일시/스코어/이름), 노랑은 라벨만, 아래 bg 띠 180 에 #sponsorLogo 4칸, #clubEmblem 은 bg 원 받침, #homeAway 없음, #playerNumber 빈 값 기본(이름과 같은 줄), WELCOME 은 #playerPhoto 2(흐림) + #newsImage + #playerPhoto(빈 템플릿). 글자 스타일 kfa/poster/* 14개 새로 만듦. 공개 피드 값 예시 5장(163:22 MATCH DAY 1R 노원제너FS, 163:66 FK CUP 3R 인천ZD스포츠 3:3, 163:110 WELCOME 김남석(사진 없음 → 소식 사진), 163:150 WELCOME 임우성(그래픽이 #playerPhoto), 163:188 GOOD LUCK 박영완). 옛 8개는 섹션 `이전 (1차 템플릿)` 으로 옮기고 이름 앞에 '이전 /'(플러그인이 템플릿으로 안 씀). ② 04 Screens Admin: 섹션 164:2 에 지금 관리자 화면 그대로 8프레임 — 대시보드 165:2 / 169:2, 구단소식 목록 166:2 / 170:2, 경기 수정 167:2 / 171:2, 인스타 자동 반영 168:2 / 172:2 (PC / 휴대폰). 로그인 없이 코드 마크업(admin 명세) + 실제 admin CSS 로 그려 html_to_figma 로 옮김. 공개 데이터는 실제 값, 알림과 인스타 기록 일부는 [예시 값] 주석. 코드에 있는 토큰 밖 값(휴대폰 메뉴 버튼 테두리 rgba(255,255,255,0.24), 라운드 4px, px 간격)은 지금 화면 그대로 둠. ③ 00 안내 새로 씀(175:2, 옛 안내는 옆에 '이전 안내'): 파일 구성, 승인 상태, 주석 읽는 법, KFA 글꼴 적용, 포스터 만들기, 코드 위치, 동기화 날짜. ④ Code Connect: Pro 플랜이라 거절(위 'Code Connect 확인'). 감사: 포스터와 안내는 맨 색/간격/라운드 0, 스타일 없는 글자 0, 중간점 0, 글꼴 Noto Sans KR Regular/Bold 만. get_screenshot 확인. 총괄 보고 후 멈춤.
- 2026-11-09 디자인: 총괄 4차 검토 반영 — 경기결과(FULL TIME) 템플릿 161:58 / 161:82 와 예시 163:66: 결과 글자를 대회 줄에서 빼서 스코어 바로 아래(득점 줄 위) '결과 배지'(yellow 바탕 + black 글자, radius/s, 파랑 면 위, 가운데 줄)로 옮김. 레이어 이름 #resultLabel 그대로, 템플릿 글자 '무승부'. **기능 세션 확인 필요**: 피드 resultLabel 은 '승/무/패' — 포스터에 '승리/무승부/패배'로 보이려면 피드에 새 필드를 더하거나 플러그인이 바꿔야 함. get_screenshot 확인. 멈춤.
- 2026-11-10 디자인: NextMatchHero 다시 그리기(총괄 전달, 소유자 피드백) — 02: 새 부품 MatchEmblem 190:734(원 받침 없음: 우리 팀 = emblem.png 원본 사각형, 자리표시 = 상대 원본 받기 전 [엠블럼 교체 예정] 점선 상자, 대체 = 엠블럼 없는 상대 방패 윤곽선 + 앞 2글자), 글자 스타일 kfa/pc/match-date 28 / kfa/m/match-date 22 Bold. 03 섹션 `NextMatchHero 다시 그리기 (2026-11-10)` 192:20163: 시안 A '사선 분할' PC 192:20165 / M 192:20268 / 대체 카드 192:20342, 시안 B '이중 테두리' PC 194:20239 / M 194:20347 / 대체 194:20426, 시안 C '와이드 매치데이 띠' PC 194:20464 / M 194:20577 / 대체 194:20650, MatchStrip 엠블럼 원 없음 PC 194:20766(40) / M 194:20932(32, 팀 이름 Bold). 3안 공통: 엠블럼 88 / 64(C 96), 팀 이름 24 / 16 Bold, 날짜 28 / 22 Bold, 파랑은 사선 면/띠 한 곳, 그라데이션 없음, 버튼 2개, 카운트다운 없음. 다음 홈경기 상대 화성FS 는 자리표시 [엠블럼 교체 예정]. 감사: 맨 색/간격/라운드 0, 스타일 없는 글자 0, Noto Sans KR Regular/Bold 만, 중간점 0. get_screenshot 확인. 총괄 보고 후 대기.
- 2026-11-10 디자인: NextMatchHero 시안에 엠블럼 있음/없음 두 상태 — MatchEmblem 190:734 에 Type=상대(받은 투명 원본, 비율 그대로) 5크기 추가(강원FS gangwon.png 256x264, 기능 a353898). 3안의 화성FS 는 '엠블럼 없음(대체 모양: 방패 윤곽선 + 앞 2글자 Bold)'으로 바꿈(A 192:20165 / 192:20268, B 194:20239 / 194:20347, C 194:20464 / 194:20577), 같은 3안을 '강원FS 엠블럼 있음(5R 12월 12일)' 예시로 복제(A 195:20475 / 195:20555, B 195:20606 / 195:20691, C 195:20747 / 195:20828). MatchStrip 194:20766 / 194:20932 상대도 대체 모양. get_screenshot 확인. 총괄 보고 후 대기.
- 2026-11-10 디자인: NextMatchHero C 확정(소유자 선택) 마무리 — 우리 엠블럼 흰 1px 바깥선(MatchEmblem 우리 팀), MatchEmblem Size=56 추가, MatchStrip 엠블럼 PC 56 / 휴대폰 40(194:20766 / 194:20932), A/B '[보관: 선택 안 됨]', C 상태 프레임 8개(PC 197:20635 / 197:20672 / 197:20709 / 197:20886, 휴대폰 197:20746 / 197:20772 / 197:20798 / 197:20960), 띠는 히어로 아래 끝에 붙임, 첫 화면 PC 765 ≤ 800 / 휴대폰 580 확인. 부품 지도에 C 띠 / MatchEmblem / MatchStrip 표 추가. get_screenshot 확인.
- 2026-11-10 디자인: MatchStrip 경기장 줄 가운데(소유자 피드백) — 194:20766 / 194:20932 의 '장소' 줄을 대진 바로 아래 가운데로(HOME 배지 이름 옆). 비교 프레임 198:17 / 198:117: 날짜, 득점 줄, 하이라이트/다시보기 버튼까지 가운데. NextMatchHero 히어로 배치(문구 위치, 띠 높이, 상태 프레임)는 총괄 지시로 소유자 확인까지 멈춤. get_screenshot 확인.
- 2026-11-10 디자인: NextMatchHero 가운데 정렬 확정(소유자, 인천/수원 레퍼런스) — 새 섹션 200:20880. 히어로 사진 위 카드(PC 오른쪽 아래, 휴대폰 문구 아래), 위→아래 가운데: 라벨 → 엠블럼 96/64 + VS → 팀 이름 24/16 Bold → 대회명 → 날짜 28/22 Bold → @경기장 + HOME → 버튼 2개. 검정 카드 + 우리 엠블럼 뒤 파랑 사선 면 + 큰 E 워터마크. 상태 프레임 8개(PC 200:20882 / 200:20985 / 200:21089 / 200:21193, 휴대폰 200:21267 / 200:21341 / 200:21416 / 200:21491). MatchStrip 칸마다 가운데(PC 200:21536, 휴대폰 200:21621). 이전 섹션 '[보관]'. 부품 지도에 표 추가, C 띠 표는 보관 표시. get_screenshot 확인.
- 2026-11-10 디자인: 가운데 정렬 NextMatchHero 카드에서 큰 E 워터마크 뺌(6장, 노드 ID 그대로). 은평 요소는 우리 엠블럼 뒤 파랑 사선 면 하나. get_screenshot 확인.
- 2026-11-10 디자인: 소유자 피드백 반영 — VS 를 크게(kfa/pc/vs 40 Bold, kfa/m/vs 28 Bold, color/on-dark, 새 스타일), 대진 줄 PC [160 | 56 | 160] 사이 8 로 다시 나눔('서울은평 덴포스' 24 Bold 폭 157 이 156 칸에서 2줄로 꺾이던 것 고침, PC 3장 + 비교 3장). 파랑 사선 면 질감 비교 3장(PC, 강원FS 엠블럼 있음): (가) 사선 핀스트라이프 202:363 — blue-hover 1px, 8 간격, 면 기울기 그대로, 면 모양으로 마스크 + 검정 쪽 black-soft 1px 14 간격 아주 약한 사선 줄(이 안에만) / (나) 깊이감 202:535 — 면을 blue → blue-hover 선형 그라데이션(양 끝 변수 연결, 면적 그대로) / (다) 구단 사진 듀오톤 202:607 — 히어로 사진 흑백 + 대비 0.2 를 면 모양으로 마스크해 파랑 위에 곱하기. 휴대폰 추천안 (가) 203:370(blue-hover 1px 6 간격, 검정 쪽 14 간격). 감사: 맨 색 0, 스타일 없는 글자 0, Noto Sans KR 만, 중간점 0. get_screenshot 확인. 소유자 선택 대기.
- 2026-11-10 디자인: 가운데 정렬 표 '팀 이름은 엠블럼 아래 8' 을 노드 값 12(space/s)로 고침(기능 지적, PC/휴대폰 모두 12).
- 2026-11-10 디자인: 우선순위 변경(총괄): 질감 3안은 나중에(그려 둔 202:363 / 202:535 / 202:607 / 203:370 은 그대로 둠). UX 상태 표를 부품 지도에 추가하고, 새 섹션 208:21342 에 빠진 상태 22프레임(불러오는 중, 오류, 선수/구단소식 분류/포스팅/코칭스태프/스폰서 없음, 기사 사진 없음 + 긴 제목, 경기결과 긴 팀 이름, 선수 긴 이름 + 사진 없음, 휴대폰 탭 넘침 전후)을 기존 부품만으로 그림. 찾아서 고친 것: PlayerCard 리디자인 9변형의 이름이 한 줄 고정이라 긴 이름이 옆 카드를 덮던 것을 카드 폭 줄바꿈으로 고침(다른 화면 64장 이름 높이 그대로 확인). 코드 확인 메모(고치지 않음): (site) 에 loading.tsx, error.tsx, 본문 바로가기 링크가 없음. 선수, 코칭스태프, 스폰서 목록은 빈 상태 글이 없음. 포스팅 분류 탭은 휴대폰 시안(한 줄 잘림)과 코드(줄바꿈 가운데)가 다른데, 코드가 맞음. 감사: 맨 색 0, 스타일 없는 글자 0, Noto Sans KR 만, 중간점 0, 깨진 인스턴스 0. get_screenshot 확인.
- 2026-11-10 디자인: 총괄 요청 2건. ① MatchEmblem Size=24 추가: 우리 팀 211:24754, 대체 211:24756, 상대 211:24759. 표의 흰 바탕용으로 바깥선 color/line, 방패 color/text-sub, 글자 color/text. 대체 글자는 24 에서 앞 1글자, kfa/10 Bold. MatchTable Row(8변형)와 StandingsTable 의 TeamCrest 24 를 MatchEmblem 24 로 바꾸고, 03 Screens 의 표 행마다 팀 이름에 맞춰 원본 엠블럼을 넣음(TeamCrest 24 남은 것 0). 상대 엠블럼 원본 6개(기능 863f54b)를 피그마에 올려 가운데 정렬 카드와 MatchStrip 의 대체 방패를 원본으로 바꿈. '엠블럼 없음' 상태는 인천ZD스포츠로 바꿔 대체 방패 예시를 남김. ② D-072 대회명: '2026-27 FK1리그' 를 '키움증권 2026-27 FK리그1' 로, 스폰서 줄을 '키움증권 2026-27 FK리그1(1부) 참가' 로 바꿈(부품, 리디자인 화면, 포스터 템플릿과 예시, 글자 38곳, 레이어 이름 2곳). '현재 사이트' 캡처, '[보관]', 포스터 '이전' 섹션은 그대로 둠. 지난 시즌 '2025-26 FK1리그' 표기는 그대로 둠. 대회 태그 폭이 162 로 늘었지만 넘치는 곳은 없음(카드, 띠, 표 제목, 홈 위젯 넓이 확인). MatchEmblem 56 글자 스타일 빠짐을 고치고, 직접 만든 벡터 38개에 남아 있던 기본 검정 선을 지움. 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0, 깨진 인스턴스 0. get_screenshot 확인(경기결과 PC, 휴대폰 카드, MatchStrip).
- 2026-11-10 디자인: TeamCrest 이니셜 원을 모두 없앰(총괄 요청). MatchCard 113:141 과 이전 NextMatchHero 112:194 부품 안의 TeamCrest 40/56 20개, 화면에서 덮어쓴 인스턴스까지 140개를 MatchEmblem 으로 바꿈. 우리 팀은 우리 팀, 상대는 팀 이름(카드의 홈팀/원정팀 속성 또는 같은 칸 글자)에 맞는 원본, 원본이 없는 팀(인천ZD스포츠, 제주서귀포)은 대체 방패. 부품 TeamCrest 111:15 는 지우지 않고 '[보관] TeamCrest' 로 이름과 설명을 바꿈. 남은 TeamCrest 인스턴스 0(전체 페이지). 감사: MatchCard, NextMatchHero, MatchStrip, 포스터 맨 색 0, 스타일 없는 글자 0, 깨진 인스턴스 0. get_screenshot 확인(MatchStrip 부품). 별도 메모: 리디자인 시안의 '최대 길이' Hero(떼어 낸 것) 글자 4개 123:6923, 123:6924, 124:9939, 124:9940 에 글자 스타일이 없음(이번 변경 전부터, 고치지 않음).
- 2026-11-09 총괄: 소유자 3차, 4차 묶음 **승인** — 시안 전체 승인. 코드 반영은 단계별 운영 배포(D-069). 기능 세션에 1단계(공통) 지시.
- 2026-11-09 기능: 리디자인 1단계(공통, D-069) — 토큰(on-blue, overlay 4, space 9단계, radius l/pill, topbar-h/hero-h/aside-w/match-hero-w) tokens.css 반영 + tokens.json 갱신, TopBar/Header(활성 노란 2px 밑줄)/PC MegaMenu/휴대폰 전체 화면 메뉴/Footer(사이트맵 6칸 + 정보 줄)/PageHeader(검정 면 + 사선 black-soft + blue 6px, 240/160, compact 120/96)/공통 초점 표시(공개 화면만)/Section 제목/버튼 기본형(Button.tsx). 운영 데이터(공개 키, 읽기만)로 빌드해 PC 1280/휴대폰 390 캡처 비교, 가로 넘침 0, 중간점 0. 판단 필요: container 폭(피그마 내용 1200 vs 사이트 1160), 721~960px 구간 기준.
- 2026-11-09 총괄: 소유자 결정 — 포스터는 구단 공식 그래픽을 쓰므로 피그마 포스터 템플릿과 '포스터 만들기'는 보관, 더 다듬지 않음(D-070). 기능 1단계(공통) 받음(ebb45aa), 미리보기 배포 dpl_7a6E4BtBsD2u8cRrLBzkqEYPSQsE, 총괄 검토 중.
- 2026-11-09 기능: 1단계 총괄 검토 9건 반영 — Hero/NewsBanner 어두운 면 초점, 메가메뉴 열림을 상태로(마우스는 헤더 바 + 메가 안, 200ms 닫힘 지연, 터치는 hover 로 안 열림, 페이지 바뀌면 닫힘, 키보드는 focus-visible 일 때), Esc 초점 복귀(PC 1차 / 휴대폰 메뉴 버튼), 메가 1차 라벨은 글자, 탭 초점 링 안쪽, 메가 '지금 페이지' 가장 긴 일치 하나, 휴대폰 메뉴 링크 44x44, 아이콘 선 간격 5, 움직임 줄이기. Playwright (a)~(f) 통과(공개 25페이지 x 1280/390 넘침 0, 중간점 0).
- 2026-11-09 기능: 1단계 재검증 10건 반영 — 주소가 바뀌면(뒤로/앞으로 포함) 메뉴/메가 닫힘, 초점이 헤더 안이면 포인터 이탈로 안 닫힘, 탭 좌우 padding + 안쪽 box-shadow 초점 링(밑줄 유지), 휴대폰 2차 간격 16 고르게(누르는 영역은 padding), 배너 링크 초점 안쪽, Esc 는 어디서든 메가 닫힘, ScrollRow 초점 항목 보이게, 로고 44, scroll-padding-top, 휴대폰 메뉴 아래 줄 줄바꿈.
- 2026-11-09 기능: 1단계 2차 재검증 7건 반영 — 메가 상태를 마우스 열림/키보드 열림/Esc 닫음 3가지로(초점 위치에 기대지 않음), ScrollRow 는 키보드 초점일 때만 옮김, 탭/배너 초점 링 투명 outline(강제 색 모드), 배너 링은 사진 위 ::after, scroll-padding 은 공개 레이아웃이 보일 때만(SiteRootMarker).
- 2026-11-10 총괄: 코드 1단계(공통) 운영 배포 dpl_rDRWRV69389ePaerpWMYrhzeWhGf (36b566c), 운영 확인 완료. 기능 세션에 2단계(홈) 지시.
- 2026-11-10 기능: 리디자인 2단계(홈, D-069) — Hero 그라데이션 + NextMatchHero(카드 전체 링크 아님, 버튼 둘), MatchStrip(지난/다음/그다음 3칸, 휴식기 최근 결과 3칸, 휴대폰 스와이프 + 점), 스폰서 띠를 경기 띠 아래로 + 44 멈춤 버튼(I-033 해결), 구단 소식 큰 카드 1 + 목록 행 4(휴대폰 목록 + 더 보기), 순위 위젯 7열, 선수단 검정 면(포지션 탭 + 4장 + 화살표/점), INSTAGRAM 6칸(구단 인스타그램 포스팅 표지, 새 창), 바로가기 글 타일. 새 부품: TeamCrest, HomeAwayBadge/CompetitionTag, ResultBadge, SwipeRow, Section band. 홈 탭/가로 카드 줄 초점 링 잘림 해결.
- 2026-11-10 기능: 상대팀 엠블럼 자료 모으기(모양 변경 없음) — `src/config/team-crests.ts`(이름, 별칭, 파일, 출처, 받은 날짜, 상태) + `crestFor`(띄어쓰기/대소문자 무시, 별칭) + 테스트. 강원FS 1팀만 공식 투명 원본(강원FC 홈페이지 256x264), 나머지 7팀 못 구함(이유 기록). 관리자 업로드 칸은 I-048.
- 2026-11-10 기능: C 결정 1단계 — TeamCrest 를 원 없는 엠블럼 부품으로(피그마 MatchEmblem 190:734): 우리 팀 emblem.png 원본, 상대 crestFor 원본, 없으면 대체 방패(선 2px + 앞 2글자). 크기 96/88/64/56/40/32(높이 기준, 가로는 원본 비율). 지금 쓰는 곳은 홈 MatchStrip, NextMatchHero 뿐. NextMatchHero 띠 재작성은 디자인 마무리 표 대기.
- 2026-11-10 기능: 디자인 부품 지도(77c14fb/46e19e7) 반영 — MatchEmblem 크기별 방패 선(64 이상 2px, 밑 1.5px)과 글자 스타일(96/88 pc/h3, 64 m/h4, 56/40 label, 32 caption), 우리 엠블럼 on-dark 1px 바깥선, MatchStrip 엠블럼 PC 56 / 휴대폰 40 + 팀 이름 16 Bold(낱말 경계 줄바꿈), 경기장 줄 대진 아래 가운데(소유자 피드백). MatchCard 는 홈 MatchStrip 에서만 쓰임(경기일정/결과는 표 MatchTable 의 경기장소 칸이라 해당 없음). NextMatchHero C 띠는 총괄 지시로 멈춤.
- 2026-11-10 기능: 소유자 확정(총괄 전달) MatchStrip 칸마다 가운데 정렬 — 날짜, 득점, 영상 버튼 가운데(피그마 198:17 / 198:117 구조, 위 줄 라벨/대회만 양 끝). NextMatchHero 는 '히어로 위 가운데 정렬 카드'로 확정, 디자인 표 대기.
- 2026-11-10 기능: NextMatchHero 가운데 정렬 카드(디자인 2bb7ab3, 피그마 200:20880) — 검정 카드 456/358, 라벨 → [엠블럼 96/64 | VS | 엠블럼] + 이름 24/16 Bold → 대회 → 날짜 28/22 Bold → @경기장 + HOME → 버튼 160x44(휴대폰 폭 나눔), 홈팀 엠블럼 뒤 파랑 사선 면(200x120 기울기 28 / 159x80 기울기 20), 큰 E 외곽선(꾸밈, 읽지 않음). match-hero-w 400 → 456(tokens.json, 플러그인 dist 다시 만듦). MatchStrip 순서 라벨 → 대회(간격 4) → 대진 → 날짜 → @경기장 + HOME → 득점 → 영상, 모두 가운데.
- 2026-11-10 기능: NextMatchHero 소유자 피드백 — 큰 E 워터마크 뺌(디자인 485fff7), VS 크게 40 / 28 Bold(대략값, 디자인 표 오면 맞춤). 띄어쓰기 없는 긴 팀 이름은 뒷말(풋살클럽, 풋살구단, 스포츠, FS, FC) 앞 <wbr> 로 낱말 경계 줄바꿈(teamNameSegments + TeamName, NextMatchHero/MatchStrip). 4상태 확인: 엠블럼 있음(강원 원본), 없음(방패), 긴 이름(고양불스 / 풋살클럽 2줄), 다음 홈경기 없음(카드 숨김).
- 2026-11-10 기능: 디자인 a2f9253 반영 — VS kfa/pc/vs 40 / kfa/m/vs 28 Bold(lh 1, on-dark), 대진 칸 PC [160 | 56 | 160] / 휴대폰 [128 | 48 | 128], 사이 8. 파랑 면 질감은 소유자 선택 대기(평면 blue).
- 2026-11-10 기능: 2단계 검토 12묶음(G1~G12) 반영 — 순위 위젯(긴 이름 줄바꿈, 순위 24 / 숫자 22, 휴대폰 32, 머리 34 + 링크 44), 경기 띠 721~900 은 2칸 + 스와이프(PC 901 이상 고정, 고정이면 점 없음), SwipeRow 점 개수/넘김 다시 계산(src/lib/swipe.ts + 테스트, 휴대폰 칸마다 점, PC 페이지), 점 버튼 44 / 8px / 켜진 점 20 길이, 꺼진 점 on-dark-sub / text-sub, 휴대폰 줄 화면 오른쪽 끝까지, 화살표 끝에서 aria-disabled(초점 유지), 스폰서 멈춤 이름 고정 + 링크 초점에만 펼침 + 560 이하 오른쪽 여백 + 움직임 줄이기에서 숨김, 위젯 DOM 먼저(order 지움, PC grid 자리), Section 머리 줄바꿈, homeMatchItems 예정 최대 2, 홈 탭 글자 제목 왼쪽 맞춤 + 밑줄 ::after + 휴대폰 간격 0, 휴대폰 소식 행 16 / 바로가기 8, 화살표 앞 gap. 덤: 320 에서 헤더 영문 줄 넘침(1단계 부품) — 휴대폰 로고와 버튼 사이 8 + 좁으면 영문 줄 두 줄.
- 2026-11-10 기능: 리디자인 3단계(경기일정/결과/순위, 2차 시안 136:9513 / 131:813 / 132:1618) — MatchTable PC 5칸(라운드 64, 일정 168 날짜 + 시각, 대진 [홈 이름 + 엠블럼 24 | vs 48 | 엠블럼 + 원정] 같은 세로선, 장소 200 HOME 배지 + 장소, 결과 96 상자 20 Bold D-013), 휴대폰 3칸(일시 84: 라운드/월-일/시각, 대진: 홈 줄/원정 줄/장소 + HOME/득점/영상, 결과 64), 다음 경기 행 blue-tint(+ 화면 읽기 '다음 경기'), 영상 버튼 44, 경기일정에도 출처 줄. StandingsTable 10열(순위 64, 팀 엠블럼 24 + 이름, 숫자 80), 우리 팀 blue-tint, 휴대폰 순위/팀 고정 + 가로 스크롤(키보드로 넘김, 표 caption). 리그순위 화면: 지난 리그 칩, 지난 시즌 화면 맨 위 '← 지금 시즌 순위', 경기 결과 대회 제목 h3. TeamCrest 24 추가, 대체 방패 색은 놓인 면 글자색.
- 2026-11-10 기능: 리디자인 4단계(선수 목록/상세, 2차 시안 137:11897 / 137:13033 / 137:13176 / 132:816, 구분안 2) — 목록: 포지션 칩(전체 + 포지션, aria-pressed, 선수 없는 포지션 숨김) + 포지션 묶음, 카드 아래 '2025-26 출전 N경기'(1경기 이상만, 없으면 높이만), 목록 아래 출처. 상세: PlayerHero 전폭 black-soft(사진 FitImage 3:4 폭 400, 포지션 라벨, h1 이름(번호 확정 때만 No.), '12경기 / 10골'(도움은 있을 때만) + 출처 또는 '합류 2026-27 시즌'), 관련 소식, 이전 선수 / 선수 목록 / 다음 선수(목록 순서). PageHeader flush(아래 여백 0). 함수 playerRecordLine / playerAppsLine / playerNeighbors + 테스트. 공용 Chip.module.css. 덤: 스폰서 띠 로고 링크 누름 영역 44, 리그순위/선수 목록 위 여백 두 번 들어가던 것 고침.
- 2026-11-10 기능: 리디자인 5단계(구단소식/기사/영상/포스팅, 3차 시안 148:15483~151:17976) — NewsBanner(PC 글 칸 400 + 사진 16:9 높이 450, 휴대폰 사진 위, 넘김 44 원 + 점(보기용) + '1 / 5' + 멈춤(이름 고정 + aria-pressed), 초점 링 I-047 해결), 구단소식 격자 16개씩, 더 보기 'N개 남음' 44. 기사 상세 가운데 800 칸(h1 40/24, 분류/날짜/공유, 사진 한 장은 16:9 FitImage + '크게 보기 ↗', 프로필 문단 상자(isProfileBlock + 테스트), 다음 글 → 이전 글('없습니다'), 목록 버튼 가운데). 포스팅 분류 탭 글자 + 밑줄, 출처 칩 알약 44 켜짐 black. 공유 버튼 44.
- 2026-11-10 기능: 리디자인 6단계(구단/스태프/스폰서/문의/사이트맵/404, 3차 시안 152:17901~158:20214) — 문의: 연락처 2 x 2 카드(링크는 카드 전체, 값 18 Bold blue) + 문의 분야 bg-soft 카드 '메일 쓰기 →'. 코칭스태프: 사진 없는 카드 black-soft + 엠블럼([변경 D-016]), 프런트 3열 격자(dl). 스폰서: 4열 칸(bg + line, 칸 전체 링크, 이름 ↗), 네이밍 두 칸 폭, 휴대폰 2열. 연혁: 성과 띠(achievementItems — 창단 연도 / 최근 리그 우승(연혁) / 국가대표 배출 수, 없는 칸 숨김 + 테스트). 404: 큰 404 + 제목 + 안내 + 버튼, 없는 구단소식 글은 [구단소식 목록] [메인으로](news/[category]/[id]/not-found.tsx). 그대로 둔 것: 구단소개/엠블럼/오시는 길/사이트맵은 기능 같고 시각 세부만 다름, 스폰서 PARTNERSHIP 검정 판은 [소유자 확인] 대기.
- 2026-11-10 기능: 디자인 UX 상태 표(a9f8c00) 중 확정 항목 반영 — 구단소식 분류 빈 상태에 '전체 보기 →', 선수 카드 긴 이름 카드 폭 안 줄바꿈. 나머지(불러오는 중/오류 상자, 선수/스태프/스폰서 없음 문구 제안)는 총괄 확인 대기.
- 2026-11-10 총괄: 기능 2단계(홈) 받음(7a4e8b9), 미리보기 dpl_EbiqJ97TgYQohujr2quJMyMkdi6c, 검토 워크플로 진행. 소유자 피드백(NextMatchHero) — 은평다움/고급스러움 없음(단색 파랑), 상대 로고 안 보임, 원 안 로고 어색, 로고 작고 팀 이름 글자 힘 부족. **2단계 배포 보류.** 디자인 세션: NextMatchHero 3안(엠블럼 요소에서 은평다움, 검정 바탕 + 파랑 일부, 원 없는 엠블럼 PC 88+/휴대폰 64+, 팀 이름 Bold 20+/16+, MatchStrip 엠블럼 원 없이 40). 기능 세션: 상대 8팀 엠블럼 공식 원본(투명, 256px+) 모아 public/crests + team-crests.ts + crestFor(), 관리자 업로드 칸은 다음 단계. 연맹 구단 소개 이미지는 92px 흰 원 박힘이라 쓰지 않음.
- 2026-11-10 총괄: 디자인 3안(A 사선 분할 / B 이중 테두리 / C 와이드 띠, 엠블럼 있음/없음) → 소유자 **C 선택**(D-071). 소유자 추가: MatchStrip 경기장 줄 가운데. 디자인 세션 C 마무리(우리 엠블럼 바깥선, MatchStrip 엠블럼 56/40, 히어로 문구 위치, 상태 4개, 부품 지도 표) → 기능 세션 코드. 상대 엠블럼은 기능 세션이 강원FS 1개(a353898), 나머지 7팀은 총괄이 연맹(KFL) 채널 포함 다시 찾는 중.
- 2026-11-10 총괄: 소유자가 인천유나이티드 NEXT MATCH, 수원삼성 NEXT/LAST MATCH를 레퍼런스로 "중앙에 최대한 정렬" → 확인 질문에 '히어로 사진 위 카드'. C 가로 띠는 보관, NextMatchHero는 지금 자리의 가운데 정렬 카드(C의 은평 요소), MatchStrip 3칸도 칸마다 가운데 정렬. 카운트다운/넘김 화살표 없음(D-071 갱신).
- 2026-11-10 기능: claude/tender-keller-fd45tu merge(D-072 대회명 '키움증권 2026-27 FK리그1', 상대 엠블럼 6개 863f54b). team-crests 7팀 연결(화성/고양/용인/노원/전주/경기LBFS + 강원, 별칭 포함), 인천ZD스포츠는 대체 방패. 긴 대회명 확인: 다음 홈경기 카드, 경기 띠 대회 태그, 순위 위젯 시즌 줄 모두 320~1280 한 줄, 넘침 0. 덤: 320 에서 다음 홈경기 카드 홈팀 이름이 잘리던 것(칸 128 x 2 + 48 고정) — 칸이 줄어들게, 파랑 사선 면 폭도 칸 따라(390 159, PC 200 그대로).
- 2026-11-10 기능: 총괄 기본값 반영 — (site)/error.tsx(머리/바닥 그대로, bg-soft 상자 + [다시 시도](reset) + [메인으로], loading.tsx 없음, not-found 와 따로), 선수/코칭스태프/스폰서 빈 상태 고정 문구(스폰서는 문의 상자 위, I-052 관리자 칸 후보(번호 겹쳐 049 → 052)), '본문 바로가기'(머리 맨 앞, 초점 때만 보임, main#main tabIndex -1, 루트 404 에도). 표 대진 721~1080 vs 칸 32 + 사이 8(새 엠블럼으로 721 에서 2px 넘침). 긴 대회명 홈/경기일정/결과/순위 320~1440 넘침 0.
- 2026-11-10 기능: MatchEmblem 24 스펙(디자인 a17af68) — 표 대체 방패 선 1px text-sub + 글자 1자(crestInitialShort, 영문은 첫 대문자) kfa/10 Bold text, 우리 팀 바깥선 line, 상대 원본 그대로. 실측 우리 17x24 / 대체 20x24.
- 2026-11-10 기능: 총괄 2~6단계 전체 검토 20묶음 반영(fa4a672 기준) — 태블릿 표(721~900 라운드 칸 숨김/장소 136/결과 80, 순위 1080 이하 숫자 56 + min-width 0, 팀 이름 글자 단위 끊김 없앰), 오류 화면 retry + h1 초점, SwipeRow 키보드 초점 칸 보이게, 포스팅 탭 휴대폰 왼쪽부터 + 누른 탭 보이게 + 더 보기 초점, 기사 사진 한 장 PC 4:3 / 휴대폰 358:430, 동명이인 영입(slug 주소), 지난 리그 칩 최종 성적, 출전 시즌 seasonYear, 성과 띠 조각 단위, 휴대폰 결과 상자 20, 순위 표 넘칠 때만 Tab/낭독(ScrollRegion), 인스타 수학 굵은 문자 NFKC(plainText), 기사 이전/다음 링크 방향, 배너 hover/focus 따로 + 카운터 live + 움직임 줄이기 멈춤 숨김, 스폰서 띠 펼침 초점 링, 홈 소식 721~900 쌓기 / 1081~1150 썸네일 96, 휴대폰 44(푸터/사이트맵/영상 링크/2차 탭/스폰서 링크/프로필 링크), 바닥 여백 한 번, 지난 시즌 대회 제목 18/16. 테스트 268.
- 2026-11-10 기능: claude/tender-keller-fd45tu 58ed10d merge(KNOWN_ISSUES 번호 겹침 정리, 내 I-049 → I-052). team-crests FK리그2 4팀 추가(구미FS gumi 262x303, 대구FS daegu 493x493, 드림허브군산FS gunsan 277x367 + 별칭 군산FS, 청주팔라시오FS cheongju 371x475 + 별칭 청주풋살클럽, 받은 날짜 2026-11-10, 총괄 반박 검증). 제천FS는 대체 방패(I-051). 청주는 출처 주소가 없어 설명으로 적음 — 테스트는 출처가 비어 있지 않고 http 로 시작하면 https 만 확인. crestFor 테스트 12팀 + 별칭.
- 2026-11-10 기능: 청주팔라시오FS 출처를 총괄이 준 https 이미지 주소(오송 팔라시오 축구 아카데미 네이버 플레이스)로 바꾸고, 엠블럼 출처 테스트를 원래대로(https 주소 필수) 되돌림.
- 2026-11-10 기능: 총괄 e100ac6 재검증 10건 — (1) plainText NFKC 를 수학 영숫자 블록에만('ㅣ' '③' '…' 그대로, 테스트), (2) 배너 초점 멈춤은 키보드 초점(:focus-visible)일 때만, (3) 휴대폰 푸터 SNS 링크 column-gap(↗ 띄어쓰기), (4) 푸터 문단 안 메일/전화 링크는 inline 그대로 + ::after 가운데 높이 44 누름 영역(줄 간격 27 고르게), (5) FitImage contain prop — 기사 사진 한 장 칸은 늘 전체, (6) FitImage 판정 로직을 lib/fit-image.ts(shouldFill, 테스트)로 빼고 ResizeObserver 로 칸이 바뀌면 다시 판정, (7) 포스팅 분류 탭을 ScrollRow(끝 흐림 + 키보드/누른 탭 보이기, aria-pressed 도 고른 탭) + 끝 여백 8, (8) 선수 상세 이전/다음 줄 아래 padding 없앰 → 푸터 margin 72/48 한 번, (9) 역사 성과 띠 dd margin 0(같은 원인인 코칭스태프 프런트 dd 도 40 → 0), (10) 경기 표 장소 VenueName(끝말 체육관/경기장/풋살장/트레이닝센터/센터 앞 <wbr>). Edge Function plainText 도 같은 문제라 I-053 기록(배포 필요). 테스트 270.
- 2026-11-11 기능: 총괄 b24a2d5 재검증 6건 — (1) ScrollRow fade prop, 포스팅 분류 끝 흐림 64(390 에서 '팬 포스팅 61' 끝이 흐림에 걸려 넘김 단서 보임, 캡처 확인), (2) 배너 hoverHold 는 pointerType mouse 일 때만(터치 탭으로 멈춘 채 남지 않음), (3) 배너 onKeyDown(배너 안 :focus-visible 이면 멈춤) + onPointerDown(초점 멈춤 풀기) — 마우스/키보드/터치 조합 7경우 확인, (4) 휴대폰 푸터 .sns a z-index 1 + 문단과 SNS 사이 16(Instagram 칸 elementFromPoint 겹침 0), (5) VenueName 띄어쓰기 있으면 나누지 않음(단양군 국민체육센터), (6) plainText 에 Letterlike 수학 빈자리 글자(ℎ ℂ 등) 더함, ℃ № ™ 그대로. I-053 저장소 코드(Edge Function plainText)도 같은 규칙으로 고침 — 재배포는 소유자 승인 대기.
- 2026-11-11 기능: 배포 전 3건 — (1) Edge Function plainText: NFC → 수학 글자(MATH_ALNUM) NFKC → 전각(U+FF01~FF5E) NFKC, 이모지 빼기에서 ™ ℹ 제외. parseWelcome 등번호 No/№. 테스트 '№10' 'No.１０' NFD 한글 'FUTSAL™' + I-053 경우. (2) 배너 focusHold 해제를 onPointerDown → onClick(detail > 0, 실제로 누른 경우만) — 키보드 초점 + 손가락 스크롤에도 멈춤 유지, A~E 그대로. (3) ScrollRow 주석 64. 테스트 271.
- 2026-11-11 기능: 운영 이미지 402 대응(D-073) — next.config.ts images.unoptimized true(원본 그대로). 운영 데이터 빌드에서 홈, /news, /news/posting, /team/players, 기사 상세, 선수 상세 1280/390: /_next/image 요청 0, 깨진 사진 0, FitImage 판정 어긋남 0, 가로 넘침 0. 22페이지 x 12폭 전수 ALL CLEAN.
- 2026-11-11 총괄: 2~6단계 + D-072 대회명 + D-073 이미지 운영 배포 — dpl_J1ZZ5urgzfJoLrEazDXXrVKtuXKy(커밋 34221cc), instagram-sync 버전 5. 운영 20쪽 x 1280/390 전부 정상(200, 넘침/중간점/깨진 사진/402 0). 디자인 다듬기는 I-050, I-054, 파랑 면 질감 후보 202:363/202:535/202:607 로 남김.
- 2026-11-11 디자인: tender-keller 17ddf61 merge(진행 기록 충돌은 양쪽 줄 모두 남김). Next Home Match v2 시안(소유자 '박스' 지적: 우리 쪽에만 붙은 파랑 사선 면 + 엠블럼 흰 1px 테두리). 새 섹션 223:24706, 기존 승인 프레임은 그대로. 공통: 우리 엠블럼은 emblem-mark.png(SINCE 줄 없음)를 테두리와 바탕 없이, 상대 원본도 같은 칸 높이(PC 112 / 휴대폰 72)로 같은 무게, 휴대폰 이름 kfa/m/h3 20 Bold(칸 [135 | 40 | 135]), 데이터 화성FS / 12월 5일 (토) 14:00 / 키움증권 2026-27 FK리그1 / 4R / 은평다목적체육관 / HOME, 대체 방패 예시는 제천FS. ① 무테 대칭(검정 카드, 장식 없음) PC 223:24707 / 제천 223:24784 / 휴대폰 223:24863. ② 좌우 분할(카드 왼쪽 반 color/blue 전체 높이, VS 를 지나는 사선) 223:24911 / 223:24989 / 223:25069. ③ 밝은 카드(color/bg, 라벨과 VS blue, 버튼 blue 면 + line 테두리) 223:25118 / 223:25198 / 223:25280. 캡처 docs/figma-captures/nmh-v2/*.jpg. PC 카드 아래 끝 733 ≤ 히어로 765, 휴대폰 카드와 버튼 580 안. 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0. get_screenshot 확인. 소유자 선택 대기.
- 2026-11-11 디자인: 소유자 ② 좌우 분할 확정, 'NEXT HOME MATCH 도 작게 두지 말고' 반영. MatchEmblem: 우리 팀 9크기를 emblem-mark.png, 테두리 없음으로 바꾸고 Size=112, 72(우리 팀, 상대, 대체) 추가. ② 프레임 3장의 엠블럼을 부품 인스턴스로 바꾸고 라벨을 PC 20 / 휴대폰 16 Bold 로 키움. 카드는 아래 맞춤(PC 아래 32, 휴대폰 아래 12). 긴 이름 PC 227:187 / 휴대폰 227:263, 휴대폰 제천FS 227:310 추가. ①, ③ 은 '[보관: 선택 안 됨]'. 부품 지도에 '### NextMatchHero v2 ② 좌우 분할' 표. 캡처 2-*.jpg 6장. 감사: ② 프레임과 MatchEmblem 맨 색 0, 스타일 없는 글자 0(보관 ①, ③ 의 크기 바꾼 대체 방패 글자 2개는 그대로), 중간점 0. get_screenshot 확인(PC, 휴대폰 긴 이름, 휴대폰 제천FS, 경기 3칸 띠).
- 2026-11-11 디자인: 기능 22c50c0 실측(320/360 에서 우리 이름 2줄) 답: 375 미만은 팀 이름 16 Bold, 엠블럼 칸 64. 320 의 두 줄은 받아들임. ② 표에 적음.
- 2026-11-11 디자인: 기능 0d88a4b 실측 답: 375(아이폰 SE/mini)에서도 20 이 두 줄이 되어 경계를 '390 미만'으로 올림.
- 2026-11-11 기능: NextMatchHero v2 ② 좌우 분할(소유자 'ㄱㄱ', 디자인 09ede90 merge) — 카드 ::before 왼쪽 반 blue 전체 높이, 사선 위 50%+16 / 아래 50%-40(휴대폰 +10 / -30), 카드 안 내용은 모두 위로(대회 태그가 가려지던 것 확인 후 고침). 라벨 20/16 Bold yellow, 엠블럼 칸 112/72(TeamCrest 112, 72, m72 추가), 대진 [160|56|160] / [135|40|135], 휴대폰 이름 20. 우리 엠블럼은 모든 곳 emblem-mark.png(600x766) 테두리와 바탕 없이 — 17ddf61 흰 바탕과 --crest-line 제거. 히어로 아래 맞춤: PC 카드 아래 32(문구는 48 그대로), 휴대폰 12. 실측: PC 456x439, 엠블럼 88x112 / 112x112, 아래 32, 390 358x331 아래 12(첫 화면 580 안), 320/360 은 이름 두 줄로 히어로 602. 22페이지 x 12폭 ALL CLEAN.
- 2026-11-11 기능: 카드 v2 좁은 휴대폰(디자인 d162b69) — 375 미만 팀 이름 16, 엠블럼 칸 64. 히어로: 360 580(한 줄), 374 580, 320 584(두 줄, 받아들임). 375 는 규칙 밖이라 20 그대로 두 줄, 히어로 602.
- 2026-11-11 기능: 카드 v2 좁은 휴대폰 경계 390 미만으로(디자인 768831c). 히어로: 389/375/360 580(한 줄), 390 580(20 한 줄), 320 584(두 줄, 받아들임).
- 2026-11-11 기능: 구단영상 원본 링크(D-074) — NewsLink(영상이면 원본 새 창, 아니면 상세)를 NewsCard, 홈 NewsTabs, NewsBanner 에 씀. 영상 표지 FitImage fit cover(contain prop 은 fit 으로 합침). 상세는 VideoEmbed(iframe) 를 지우고 VideoCover(표지 꽉 채움 + 원본 재생 버튼). lib/video externalPlay + 테스트, embedSrc 삭제. 실측 1280/390: 영상 카드 20/20 새 창 + noopener, 클릭/Enter 모두 instagram.com/p/… 새 창, 초점 링 blue 2px, 상세 iframe 0 / 표지 360x640, 358x636 cover / 버튼 44. 22페이지 x 12폭 ALL CLEAN. 테스트 272.
- 2026-11-11 기능: 총괄 검토 — 휴대폰(720 이하) 히어로 .inner gap space/xs(8). 상대 이름이 두 줄이어도 카드가 위로 올라가 580 안. 피그마 227:263 은 문구와 카드 사이 11 — 코드는 토큰 space/xs 8 을 씀(디자인 세션이 맞춰 주세요). 실측 390/375/360/320 x 화성FS/고양불스풋살클럽 8조합 모두 히어로 580, 카드 아래 568, 버튼 아래 552(320 도 580 으로 줄어듦).
- 2026-11-11 기능: 총괄 최종 확인 3건 — (1) PlayMark 부품(aria-hidden, 36 / 작은 칸 28)을 NewsCard, 홈 소식 탭(큰 카드 + 행), 배너에 같이 씀. 표지 맞춤은 홈/배너 auto 그대로. (2) lib/video videoCardPlay: 구단영상 분류만 원본 새 창, 공지/구단뉴스는 영상 주소가 있어도 상세(테스트). (3) 관리자 영상 주소 안내, actions.ts, types 주석을 '카드는 원본 새 창'으로. 실측 1280/390: 배너 영상 3장, 홈 탭 영상 3개 모두 재생 표시 + 새 창, 일반 글은 상세. 22페이지 x 12폭 ALL CLEAN. 테스트 273.
- 2026-11-11 총괄: 다음 홈경기 카드 v2 ② 좌우 분할 + 우리 엠블럼 emblem-mark 무테(모든 곳) + 구단영상 원본 링크 운영 배포 — dpl_E65BLFfMKfgoZAcQV8yRU9AqpXua(78e2fc4), D-075 / D-074. 운영 전수 통과.
- 2026-11-11 디자인: tender-keller 162f7d9 merge(진행 기록 충돌 양쪽 남김). 운영 배포(78e2fc4, D-074, D-075)에 맞춤: (1) 227:263 휴대폰 긴 이름 카드를 문구 아래 8(space/xs, 코드 720 이하 최소 간격)로, 카드 위 211 아래 565. (2) VideoCard 145:810 재생 표시를 코드 PlayMark 대로 36 원, 왼쪽 아래 12, color/black 70%, on-dark 세모(구단영상 목록 149:16417 / 149:16726 은 인스턴스라 같이 바뀜). 카드는 누르면 원본(인스타그램)을 새 창으로 연다(부품 설명에 적음). (3) 구단영상 상세 새 프레임 PC 233:585 / 휴대폰 233:767: iframe 없이 표지(세로 9:16, PC 폭 360, 휴대폰 칸 폭, radius/m, 검정 바탕, 꽉 채움) + 가운데 재생 64 + 아래 16 에 primary 버튼 '인스타그램에서 재생 ↗'(새 창). 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0. get_screenshot 확인.
- 2026-11-12 기능: tender-keller 6986a22 merge. (1) 인스타 제목 앞뒤 구분자 떼기 — Edge Function plan.ts trimTitleSeparators(| ｜ ㅣ / ／ · • ・ : - – — 와 공백, 맨 앞/끝만, 맨 앞 이모지는 남김), reelNews/postingDraft 제목에 적용, 테스트('| 2026/27 SQUAD NUMBERS', 'ㅣ제목ㅣ', 'GOALㅣflex', '2026/27'). 사이트(src)에는 캡션으로 제목을 만드는 곳이 없음. Edge Function 재배포 필요. (2) 인천ZD스포츠 엠블럼(소유자 지정 '仁川 無缺點') — team-crests fileOnLight, crestImageFor(name, surface), TeamCrest surface(기본 24 는 흰 면). 실측: 띠 68x56 / 49x40(흰 글씨), 결과표 29x24(검정 글씨), 카드 바꿔 끼우기 137x112(칸 160) / 88x72(칸 135) 넘침 없음. I-051 인천ZD 해결. 22페이지 x 12폭 ALL CLEAN. 테스트 275.
- 2026-11-12 기능: 총괄 확인 2건(Edge Function 재배포 전) — 맨 앞 ':' '-' 는 뒤에 공백/구분자/끝일 때만 뗌(':) 좋아요', '-5℃ 한파 속 훈련' 그대로, ': 경기 결과' → '경기 결과'), LEAD_SEP/TRAIL_SEP 를 정규식 리터럴로. 같은 이유로 240행 new RegExp 도 String.raw 로 바꿔 plan.ts 안 겹친 역슬래시 0. 테스트 275.
- 2026-11-12 기능: 저장소를 instagram-sync v6 배포본에 맞춤 — plan.ts FULLWIDTH 를 글자 그대로 /[！-～]/g(배포 도구가 \u 이스케이프를 풀기 때문). KNOWN_ISSUES I-055 해결, I-053 '배포 파일 = 저장소' 문구 정리. 테스트 275, 배포 없음.
- 2026-11-12 기능: 디자인 다듬기 ① — I-050 10건 + I-054 를 3차(148~158)/2차(136/138) 시안 값으로 맞춤. 포스팅 카드(배지 사진 아래, 16 Regular, 휴대폰 2열), 소식/영상 격자(3:2 썸네일, 16 Bold, 휴대폰 목록 행, 영상 24/32), 선수/코칭스태프(18, 4열, 프런트 14/18), 기사(48/32, lh 1.6, 프로필 상자 줄), 문의(값 24, 패딩 24), 404(76/40, 위 64), 연혁(띠 48/32, 연도 24/160), 스폰서(칸 196/160/136, PARTNERSHIP 검정 판), 경기표(휴대폰 머리 가운데, 라운드 '-', 일시 줄 4), 순위표 넘칠 때만 '가로로 밀어 더 보기 →'. 공용 MoreButton 위 48/32, ScrollRegion hint prop. 320 에서 경기표 양 끝 12 는 영상 버튼이 2px 넘쳐 361 이상만. 전/후 표와 캡처 docs/figma-captures/i050/. 22페이지 x 12폭 ALL CLEAN, 테스트 275.
- 2026-11-12 디자인: tender-keller 3a6a6d3 merge(진행 기록 충돌 양쪽 남김). ② 파란 면 질감 비교: 새 섹션 240:25342, 확정 프레임은 그대로. 운영 카드(223:24911 / 223:25069)를 복제해 파랑 반쪽 모양 마스크 안에만 질감. 평면 PC 240:25343 / 휴대폰 240:25416, (가) 사선 핀스트라이프(color/blue-hover 1px, PC 8 / 휴대폰 6 간격, 경계와 같은 기울기) 240:25461 / 240:25538, (다) 구단 사진 듀오톤(히어로 사진 흑백, 대비 0.2, 곱하기 28%) 240:25587 / 240:25664. (나) 그라데이션은 D-005 로 뺌. 대비(가장 밝은 바탕 = 평면 blue 기준): 노랑 6.39, 흰 10.49, 흰 64% 5.23. (가)는 blue-hover 줄 위에서 7.70 / 12.63 / 6.03. (다)는 곱하기라 blue 보다 밝아지지 않아 최저값이 평면과 같고 가장 어두운 곳은 8.38 / 13.76 / 6.44. 우리 엠블럼(emblem-mark 무테)은 세 안 모두 깃발 외곽선으로 또렷함. 캡처 docs/figma-captures/nmh-v2-texture/*.jpg(비교 compare-pc / compare-m 포함). get_screenshot 확인.
- 2026-11-12 디자인: 소유자 질감 (다) 구단 사진 듀오톤 선택(총괄 전달). 240:25587 / 240:25664 [확정], 평면과 (가) 4장은 '[보관: 선택 안 됨]'. ② 확정 프레임 6장(223:24911, 223:24989, 223:25069, 227:187, 227:263, 227:310)의 파랑 반쪽 위에 같은 질감(히어로 사진 흑백, 대비 0.2, 곱하기 28%, 반쪽 모양 마스크). get_screenshot 확인.
- 2026-11-12 디자인: 소유자 '박스 너무 큰거 아닌가' — 카드 크기 비교 새 섹션 242:25547(피그마만). 기준 456x439 PC 1280 242:25548 / 1720 242:25791. A 세로 압축 456x368(안쪽 여백 위아래 20, 줄 간격 12, 이름 간격 8, 대회명 + 장소 + HOME 한 줄, 날짜를 대진 바로 아래로, 글자와 엠블럼 크기 그대로) 242:25580 / 242:25914. B 전체 85% 400x390(여백 24, 줄 간격 12, 라벨 kfa/pc/h4 18, 엠블럼 96, 이름 kfa/m/match-date 22, VS 새 스타일 kfa/pc/vs-s 36, 날짜 kfa/m/h2 24, 칸 [146 | 44 | 146], 사선 +14/-34) 242:25660 / 242:26038. 공통: 아래 32 맞춤, 오른쪽 40(1720 은 container 1200 가운데라 오른쪽 260), (다) 질감, 대비 그대로. 카드 면적 A -16.2%, B -22.1%. 1720 프레임은 머리, 히어로를 떼어 1200 container 가운데로 맞춤. 캡처 docs/figma-captures/nmh-v2-size/compare-1280.jpg, compare-1720.jpg. 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0.
- 2026-11-12 기능: 디자인 다듬기 ② '(다) 구단 사진 듀오톤'(디자인 be0917e, 240:25587 / 240:25664) — 다음 홈경기 카드 .textured::after 에 히어로 사진(같은 주소, 요청 1번) center 30% / cover, grayscale(1) contrast(1.2), multiply, 0.28, 파란 반쪽과 같은 clip-path. 카드 isolation, 내용 z-index 1. 사진 없으면 평면 파랑. 실측 최저 대비(파란 반쪽 가장 밝은 픽셀): 노랑 라벨 6.67, 흰 글자 10.49, 흰 64% 5.23 (1280/390/360). 22페이지 x 12폭 ALL CLEAN. 캡처 docs/figma-captures/nmh-v2-texture/code/.
- 2026-11-12 기능: 선수단 › 유스(/team/youth, 소유자 '이름 + 엠블럼만') — src/config/youth.ts YOUTH_TEAMS(서울은평 아카데미컬 FC, public/brand/academy/academical-fc-emblem.png 600x827, 팀이 늘면 한 줄 추가), YouthCard(코칭스태프 카드 모양: black-soft 사진 칸 + 엠블럼 60% + 이름 18, 4열/휴대폰 2열), 대체 글 '서울은평 아카데미컬 FC 엠블럼'. NAV(메가메뉴/휴대폰 메뉴/푸터/사이트맵/PageHeader 탭), STATIC_PATHS(sitemap.xml), 페이지 설명 추가. 소개 글 'youth.intro'(관리자 › 홈페이지 내용 › 선수단, multiline) — 기본값 없음, 비우면 숨김: FieldDef optional 새 규칙(기본값 빈 글 허용, 관리자 안내 '비우고 저장하면 화면에 보이지 않습니다') + 테스트. 문의 연락처 없음(BR-026 취지). 실측 카드 272x396 / 171x259, 22페이지(+유스) x 12폭 ALL CLEAN, 테스트 276. 캡처 docs/figma-captures/youth/.
- 2026-11-13 기능: ① 총괄 검토 5건 — 휴대폰 경기표 칸 사이 12(대진 162), 포스팅 제목 넘침(align-self stretch + anywhere, 끝까지 펼친 전체/FK리그/유튜브 0), 연혁 dl margin 0(64/48), 네이밍 로고 96 + 패딩 32, 기사 h1 text-wrap pretty(한 글자 줄 0/426). 22페이지 x 12폭 ALL CLEAN. README 수치 갱신, 캡처 i050/fix/.
- 2026-11-13 총괄: e76d59b(디자인 다듬기 ① + 검토 5건, ② 듀오톤, 선수단 › 유스) 운영 배포 dpl_27riJAfvad9JDyowVHvKmfXyfPYU. 운영 확인 236회 열기 오류 0, 듀오톤 파란 반쪽만, /team/youth 200. DECISION_LOG D-077(다음 단계 A 세로 압축, C 머리 한 줄, D 내용 폭 1480 / 양옆 40, 드라이브 자료함 방향 함께 기록).
- 2026-11-13 총괄: 선수단 32명 드라이브 '프로필' 대로 운영 DB 정리(D-078) — 사진 = 배경 있는 프로필 카드(1080x1350, media/players/<slug>-2627-card.jpg), 등번호 공개. 선수 카드/상세 사진 칸(3:4, black-soft)에 4:5 사진이 cover 로 들어가 양옆 약 3% 잘림(카드 속 이름/번호 글자는 안쪽이라 보임). 주장단 표식은 시안 필요(I-056).
- 2026-11-13 총괄: 구단소개 '팀 조직' 유스 카드 내용을 소유자 지시("유스는 서울은평 아카데미컬")로 운영 데이터에서 바꿈 — content_items club.organization '유스' body 'U-18 (고등부) / U-15 (중등부) / U-12 (초등부)' → '서울은평 아카데미컬 FC'(관리자 › 홈페이지 내용 › 구단에서도 고칠 수 있음). 운영 /club 반영 확인. 홈 INSTAGRAM 아래 릴스 6칸 줄은 디자인 세션에 시안 요청.
- 2026-11-13 총괄: 홈 맨 위 큰 사진 = 26-27 단체 사진 합성본(소유자 요청 "중앙에 크게 주장, 양 옆 부주장, 남은 자리 선수", "누끼 테두리 다시", "검정 그라데이션", "뒤 선수 얼굴도 보여야"). media/content/hero-2627-squad-v3.jpg 3200x1500. 누끼 32장 테두리 다시 따기 + 얼굴 가림 계산 배치(scripts/squad-photo/). 운영 site_content home.hero.image 교체, 소유자가 올린 원본(content/175cd690-...png)은 저장소에 남김. 히어로 코드 변경 없음.
- 2026-11-12 디자인: 같은 비교 섹션 242:25547 에 C 한 줄 헤더와 D 넓은 내용 폭 추가. C + 카드 B: PC 1280 245:1414 / 1720 245:1546(윗줄 없앰, 인스타, MD스토어, 사이트맵을 메뉴 오른쪽에 구분선 1px line-on-dark 과 함께, 사이 24 / 16, 머리 125 → 80 으로 45(36%) 줄어 히어로가 45 위로). D 1720: 지금 홈 머리 + 히어로 + 경기 띠 245:2 / D 245:238, 지금 구단소식 245:444 / D 245:847(격자 4열 그대로, 카드 282 → 332), C + B + D 245:1640. D 제안 값: 1281 이상에서 --container 1480, --gutter 40(내용 최대 1400). 1280 이하는 그대로. 캡처 docs/figma-captures/nmh-v2-size/compare-1280.jpg, compare-1720.jpg(지금 / A / B / C+B), compare-width-home-1720.jpg(지금 / D / C+B+D), compare-width-news-1720.jpg(지금 / D). 피그마 1280 은 내용 1200(코드는 1160) 기준이라 1720 지금 프레임은 좌우 260(코드 280).

- 2026-11-13 디자인: 소유자 확정 A 세로 압축 + C 한 줄 헤더 + D 넓은 내용 폭 반영. 비교 섹션 242:25547 에 [확정: A / C / D] 와 '[보관: 선택 안 됨]' 표시. Header 39:36 버전=한 줄 (C) 9변형, TopBar 부품 설명에 '보관 예정'(기존 화면 프레임의 윗줄은 아직 그대로). 변수 layout/container-wide 1480, layout/gutter-wide 40. 확정 카드 PC 3장 A + C 반영(카드 456x368, 프레임 720). 새 섹션 '확정 기준 화면' PC 1280 247:3407 / 1440 247:3510 / 1720 247:3717. design/tokens.json 은 tokens.css 에서 만드는 파일이라 건드리지 않음(기능 세션 몫). get_screenshot 확인(227:187, 247:3510).
- 2026-11-13 디자인: 주장단 표식 시안(총괄 요청, 소유자 '카드 C/VC + 상세 글자'). 새 섹션 252:26194. 사진은 운영 공개 사진 no-7-2627(최진규 7, 주장), no-8-2627(김대현 6, 부주장)을 그대로 씀. 카드 이름 옆 배지 세 안(선수 목록 PC 282 / 휴대폰 171 / 홈 미리보기 면=검정): ① 채운 배지(color/blue 면 + on-dark 글자, HomeAwayBadge white 문법, radius 6, 패딩 8/4, kfa/label) PC 252:26196 / 휴대폰 252:26241 / 홈 252:26286, ② 테두리 배지(흰 면은 color/blue 1px + blue 글자, 검정 면은 HomeAwayBadge dark: on-dark 테두리 + 글자) 252:26328 / 252:26373 / 252:26418, ③ 원형 배지(지름 22, color/blue 면, C kfa/11 Bold, VC kfa/10 Bold, on-blue 글자) 252:26460 / 252:26505 / 252:26550. 상세(세 안 공통): 포지션 라벨 옆 12 간격에 '주장' / '부주장'(포지션 라벨과 같은 kfa/label, color/yellow) PC 252:26616(최진규) / 252:26638(김대현) / 휴대폰 252:26660. 대비: 흰 글자/blue 10.49, blue 글자/흰 10.49, 흰/black-soft 16.66, 노랑/black-soft 10.15. 검정 면 위 blue 면 배지(①, ③)의 모양 대비는 1.59 라 글자로만 읽힘(②는 테두리 16.66). 캡처 docs/figma-captures/captain/1-filled.jpg, 2-outline.jpg, 3-circle.jpg, detail.jpg. 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0.
- 2026-11-13 기능: [3] 카드 A 세로 압축(D-077) — PC 패딩 위아래 space/l 20 좌우 32, 줄 사이 space/s, 엠블럼-이름 space/xs, 순서 라벨 → 대진 → 날짜 → [대회 + @장소 + HOME] 한 줄(.meta) → 버튼. 휴대폰은 .meta display contents + order 로 이전 순서와 값 그대로. 실측 PC 456x368(1280/1440/1720), 휴대폰 358x331 / 328x318 그대로. 22페이지 x 12폭 ALL CLEAN. 캡처 acd/A-home-*.png.
- 2026-11-13 기능: [3] 헤더 C 한 줄(D-079) — PC TopBar 44 삭제, 메뉴 오른쪽에 구분선 1x20(앞뒤 24) + SNS / MD스토어 / 사이트맵(사이 16), 머리 125 → 80. 휴대폰 헤더, 메가메뉴 위치, 로고 두 줄 그대로. 실측 961~1720 높이 80 넘침 0, 메가 top 80. 22페이지 x 12폭 ALL CLEAN. 캡처 acd/C-home-*.png.
- 2026-11-13 기능: [3] 폭 D(D-080) — tokens.css --container-wide 1480 / --gutter-wide 40, 1281 이상에서 --container / --gutter 로. figma:tokens + figma:plugin 다시 생성(layout/container-wide, layout/gutter-wide 추가). 1440 내용 1360, 1720 내용 1400, 1280 이하 그대로. 22페이지 x 8폭 ALL CLEAN. 캡처 acd/D-*.
- 2026-11-13 기능: 드라이브 자료함(D-081) — 마이그레이션 drive_library(파일만), 함수 drive-library(list/import, verify_jwt, 키는 함수 비밀값), 관리자 설정 연결 칸(최고 관리자), 메뉴 '드라이브 자료함'(미디어 포함), 구단소식 썸네일/사진, 선수 사진, 구단영상 선택창. 테스트 292 통과(가짜 Drive 응답). 캡처 docs/figma-captures/drive/ (로컬 가짜 Supabase).
- 2026-11-13 총괄: 구단소개 '팀 조직' 유스 카드 내용을 소유자 지시("유스는 서울은평 아카데미컬")로 운영 데이터에서 바꿈 — content_items club.organization '유스' body 'U-18 (고등부) / U-15 (중등부) / U-12 (초등부)' → '서울은평 아카데미컬 FC'(관리자 › 홈페이지 내용 › 구단에서도 고칠 수 있음). 운영 /club 반영 확인. 홈 INSTAGRAM 아래 릴스 6칸 줄은 디자인 세션에 시안 요청.
- 2026-11-13 총괄: 홈 맨 위 큰 사진 = 26-27 단체 사진 합성본(소유자 요청 "중앙에 크게 주장, 양 옆 부주장, 남은 자리 선수", "누끼 테두리 다시", "검정 그라데이션", "뒤 선수 얼굴도 보여야"). media/content/hero-2627-squad-v3.jpg 3200x1500. 누끼 32장 테두리 다시 따기 + 얼굴 가림 계산 배치(scripts/squad-photo/). 운영 site_content home.hero.image 교체, 소유자가 올린 원본(content/175cd690-...png)은 저장소에 남김. 히어로 코드 변경 없음.
- 2026-11-13 기능: 헤더 C 보완(디자인 6e081ad) — 로고 묶음 안 줄임, 961~1099 영문 줄 숨김 + 메뉴 간격 24, 구분선 24, 유틸 Tab 순서(메뉴 다음), 유틸 위 메가 닫힘, --topbar-h 삭제(I-057). 961~1720 1px 단위 겹침 0, 22페이지 x 12폭 ALL CLEAN. 캡처 acd/header-mid/code-961/1024/1100/1280.png.
- 2026-11-13 디자인: 소유자 선택 주장단 ① 채운 배지 + 상세 공통. [확정] 252:26196 / 252:26241 / 252:26286, 상세 252:26616 / 252:26638 / 252:26660. ②③ 6장은 '[보관: 선택 안 됨]'. 확정 프레임 사진을 운영 프로필 카드(players/no-7-2627-card.jpg, no-8-2627-card.jpg, 배경 있는 카드)로 바꿈(사진 칸 18곳). 배지 값은 그대로.
- 2026-11-13 디자인: 홈 INSTAGRAM 릴스 줄 시안(총괄 요청, 소유자 '게시물 6칸 그대로, 그 아래 릴스 6칸 한 줄'). 새 섹션 254:26206. 릴스 표지는 운영 /news/video 최신 6개(reel-Dfl_gSbT06w, DfgeO2GzuGc, DWlRVxrjznK, DWlRIQGoPdC, DWlQ51YjkyV, DWlQtKdmiaF, 640x1138 세로)를 그대로 씀. 게시물 줄 아래 같은 간격(PC 24, 휴대폰 8)에 릴스 6칸, 표지 꽉 채움 + PlayMark(PC 36 왼쪽 아래 12, 휴대폰 28 왼쪽 아래 8, color/black 70% + on-dark 세모), radius/m, 바탕 bg-soft. ① 정사각 1280 254:26222 / 1440(D 내용 1360, 칸 207) 254:26275 / 휴대폰(3열 2줄, 114) 254:26328. ② 세로 3:4 254:26382 / 254:26435 / 254:26488. ③ 세로 3:4 + 줄 사이 'REELS' 라벨(kfa/label, color/text-sub) 254:26542 / 254:26596 / 254:26650. 대비: REELS text-sub/흰 4.94, 재생 세모 흰/검정 70%(가장 밝은 표지 위) 7.23. 캡처 docs/figma-captures/insta-reels/1-square.jpg, 2-portrait.jpg, 3-portrait-label.jpg. 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0.
- 2026-11-13 디자인: 경기 기록 새 화면 시안 N1~N4(총괄 요청, 소유자 결정: 연맹 결과기록지 자동 수집). 새 섹션 256:26146. 표 문법은 순위표 그대로(머리 kfa/caption text-sub + 아래 선 color/text, 줄 위아래 16 + 아래 선 color/line, 리스트는 클린). N2+N3 선수 경기별/시즌별(김영록 2025-26 실데이터 15경기, 결과는 '우리 : 상대'로 보고 판정): 안1 위아래(시즌별 표 위, 경기별 표 아래, 명단 없는 3R, 10R, 12R 은 흐린 줄 '명단 없음') PC 1280 256:26148 / 1440 256:26521 / 휴대폰 256:26894, 안2 탭([경기별 | 시즌별] Chip + 시즌 칩, 명단 없는 경기는 빼고 아래 '명단에 없던 경기 3: 3R, 10R, 12R') 256:27127 / 256:27413 / 256:27699. 휴대폰 경기별은 두 줄(라운드 날짜 구분 엠블럼 24 상대 스코어 결과배지 / 출전 골 경고). N1 라운드별 순위(순위는 예시 값, 승점은 2025-26 결과로 계산): 안1 표(라운드 x 순위, 승점, 마지막 라운드 blue) 257:3 / 257:107 / 257:211(휴대폰 세로 표), 안2 선 그래프(1위 위, color/line 가로줄, color/blue 2px 선과 점, 마지막 점 채움 + 'N위 (15R)') 257:329 / 257:378 / 257:427. N4 경기 명단(15R 전주 7:5, 김영록 골 15' 36' 40' 실데이터, 나머지 명단은 예시): 안1 이어진 패널(행 아래 bg-soft 면 + 아래 선, 선발 5 / 교체 두 칸) 258:3 / 258:879 / 258:1083, 안2 소프트 카드(radius/l, 머리 '출전 명단 15R 전주시민풋살구단 7 : 5', 아래 '명단 접기') 258:1853 / 258:2061 / 258:2269. 행의 하이라이트/다시보기 옆에 '명단 보기 ▾' / '명단 접기 ▴' 버튼(같은 버튼 문법). 대비: text-sub/흰 4.94, text-sub/bg-soft 4.56, blue/흰 10.49, blue/bg-soft 9.70, text/bg-soft 17.72. 캡처 docs/figma-captures/records/n2n3-1.jpg, n2n3-2.jpg, n1-1.jpg, n1-2.jpg, n4-1.jpg, n4-2.jpg(PC 1280 + 휴대폰 나란히). 감사: 맨 색 0, 스타일 없는 글자 0, 중간점 0.
- 2026-11-13 디자인: 릴스 줄 ① 정사각 + 재생 표시 [확정](254:26222 / 254:26275 / 254:26328), ②③ 6장 '[보관: 선택 안 됨]'. 헤더 C 중간 폭 규칙(배포 전 검증 961~1060 겹침): 새 섹션의 PC 961 259:26453 / 1024 259:26529 / 1100 259:26605 / 1280 259:26681. 규칙: 로고 묶음은 줄이지 않음(flex none). 1100 미만은 영문 작은 줄(SEOUL EUNPYEONG DENFORCE FUTSAL TEAM) 숨김 + 메뉴 간격 32 → 24(space/l). 1100 이상은 그대로(메뉴 32). 구분선 앞뒤는 모든 폭 24(space/l): 코드 24 가 맞고, Header 버전=한 줄 (C) 9변형의 32(space/xl)를 24 로 고침. 남는 폭 961: 81, 1024: 144, 1100: 60, 1280: 200(내용 W - 40, 1280 은 피그마 1200). 960 이하는 지금처럼 휴대폰 헤더. 캡처 docs/figma-captures/acd/header-mid/header-961.png 등 4장.
- 2026-11-13 디자인: 소유자 선택(기록 화면) [확정]: N2+N3 안1 위아래 256:26148 / 256:26521 / 256:26894, N1 안1 표 257:3 / 257:107 / 257:211, N4 안1 이어진 패널 258:3 / 258:879 / 258:1083. 안2 9장은 '[보관: 선택 안 됨]'. 헤더 C 중간 폭은 기능 ff8566b 반영(배포 전 검증 중).
- 2026-11-13 디자인: 소유자 요청 홈 '경기' 제목 줄('경기' + '전체 일정 →') 없앰. 확정 홈 247:3407 / 247:3510 / 247:3717 와 MatchStrip 기준 200:21536(PC) / 200:21621(휴대폰)에서 head 지움. 띠(black-soft) 위아래 여백 PC 48(space/2xl, 전 72), 휴대폰 32(space/xl, 전 48). 칸 사이 구분선과 칸 안 값은 그대로. 각 칸의 대진 링크가 경기결과/경기일정으로 이어짐(MatchCard.tsx href 확인).
- 2026-11-13 기능: 홈 경기 띠(D-085, 디자인 fed2959) — 제목 줄 삭제, MatchBand 위아래 space/2xl 48 / 휴대폰 space/xl 32, 관리자 칸 retired. 캡처 acd/band-home-1280/1440/1720/390.png.
- 2026-11-13 디자인: 총괄 통보 수신 — 헤더 C(961~1099 규칙 포함), 폭 D, 홈 경기 띠가 운영 배포됨(886c1b2, Vercel Pro 팀 이전 D-086). 피그마 '배포됨' 표시 갱신은 다음 작업 묶음에 포함 예정.
- 2026-11-13 기능: 헤더 C Tab 회귀 수정 — 유틸을 메가메뉴 뒤로(운영과 같은 DOM 순서), 메가 2단계 16개 Tab 도달 확인, 유틸 초점/마우스 때 메가 닫힘 유지. 22페이지 x 12폭 ALL CLEAN.
- 2026-11-13 총괄: 886c1b2(헤더 C 한 줄 + 961~1099 보완 + Tab 회귀 수정 018e496, 폭 D 1480/내용 1400, 홈 경기 띠 D-085) 운영 배포 dpl_CD4HVxATEbunvVmnYYGrpyt4E647 — Vercel Pro 팀 motmot4384 로 옮긴 뒤 첫 배포(D-086). 운영 확인: Tab 메가 16/16(1024/1280/1920), Shift+Tab·Esc·마우스 유틸 닫힘, 961~1920 7px 간격 138폭 헤더 겹침 0, 휴대폰 메뉴 Esc 초점 복귀, 22페이지 x 6폭(390~1920) 132회 열기 상태·콘솔 오류·가로 넘침 0, /_next/image 0, 홈 '전체 일정' 없음·숨김 h2 '경기', 1920 컨테이너 1480.
- 2026-11-14 디자인: tender-keller 3db1e8d merge(진행 기록 충돌은 양쪽 줄 모두 남김). 총괄 요청(소유자 "휴대폰 전용 카드 디자인 해보자") 휴대폰 전용 다음 홈경기 카드 시안 3안. 새 섹션 271:26414, 확정 프레임은 그대로. 안마다 360 / 390 / 430 / 390 긴 이름(고양불스풋살클럽) / 태블릿 768. 머리 60 + 히어로 520(태블릿 640) 그대로, 문구 아래 끝 y203. 안1 바닥 시트 271:26417 / 271:26465 / 271:26513 / 271:26561 / 271:26609: 카드를 히어로 아래 끝에 붙여 가로 전체, 위 두 모서리만 radius/l, 버튼 줄 내용 폭(화면 - 32 최대 398, 태블릿 456) 가운데, 대진 칸 폭 따라 늘어(최대 160) 360 에서도 20 Bold / 엠블럼 72, 파랑 +10/-30 + (다) 질감. 카드 위 y250(긴 이름 226). 안2 왼쪽 정렬 세로 대진 271:26659 / 271:26713 / 271:26767 / 271:26821 / 271:26875: 폭 화면 - 32, 내용 왼쪽, 우리 / VS(kfa/m/h4 + 구분선 color/line-on-dark) / 상대를 세로로, 엠블럼 40 옆 이름 20 Bold 라 긴 이름도 한 줄(그래서 높이 337 같음), 파랑 +10/-30 + (다) 질감, 태블릿 456 왼쪽 20. 카드 위 y231. 안3 위아래 분할 271:26931 / 271:26985 / 271:27035 / 271:27085 / 271:27135: 폭 화면 - 32, 위 파랑 띠(라벨 + 대진 가운데) / 아래 검정(대회, 날짜, 장소 + HOME, 버튼, 사이 space/xs), 경계 사선 +8/-8, 평면 파랑(질감 없음), 칸 120~160, 390 미만 16 Bold / 엠블럼 64 규칙 그대로, 태블릿 456 가운데. 카드 위 y234(긴 이름 210, 문구와 7 띄움으로 빠듯). 그림자는 확정 카드처럼 없음(사진 위 검정 카드, 그림자 토큰 없음). 안2, 안3 은 폭이 화면 - 32 라 D-087 의 버린 대안 ① 과 폭은 같지만 내용 배치가 휴대폰용으로 다름. 캡처 docs/figma-captures/phone-card/(안별 3장 + compare-390, compare-430). 감사: 맨 색 0, 스타일 없는 글자 0, 가운뎃점 0.
- 2026-11-14 디자인: 휴대폰 카드 3안 섹션 271:26414 와 그 안 프레임에 '[보관: 선택 안 됨]'(소유자: 정렬이 아니라 카드 면적이 커서 단체 사진을 가림). 방향 A '작은 띠 카드' 시안 3안, 새 섹션 274:26714. 히어로 사진은 운영 단체 사진 hero-2627-squad-v3(Supabase 공개 media, 피그마 이미지 43dd7fa6…)로 바꿈(채움, 가운데). 버튼 없음, 카드 전체가 /match/schedule 링크, 화살표 → 는 눌림 표시(aria-hidden), 사이트의 '전체보기 →' 와 같은 글자 화살표. 공통: 라벨 kfa/m/h4 yellow, 이름/VS/날짜 kfa/m/h4, 대회 태그와 @장소 + HOME 은 기존 부품, 안쪽 여백 위아래 space/s 좌우 space/m, 줄 사이 space/xs, 줄바꿈 줄 사이 space/2xs, 긴 상대 이름은 낱말 경계(고양불스 / 풋살클럽)에서만 줄바꿈. 프레임 순서 360 / 390 / 430 / 390 긴 이름. 띠 A 가운데 3줄 274:26717 / 274:26795 / 274:26873 / 274:26951: 폭 화면 - 32, 가운데, [라벨 + 대회] / [엠블럼 32 + 이름, VS] / [날짜 + (@장소 + HOME + → 한 덩어리)], 파랑 반쪽 +10/-30 + (다) 질감(단체 사진), 아래 space/s. 높이 161 / 138 / 115 / 144, 사진 보이는 높이(히어로 520 중) 347 / 370 / 393 / 364. 띠 B 왼쪽 정렬 + 화살표 칸 274:27031 / 274:27106 / 274:27181 / 274:27256: 폭 화면 - 32, 내용 왼쪽 + 오른쪽 화살표 칸 24(kfa/m/h3 →, 세로 가운데), 평면 color/blue 바탕, 360 은 엠블럼 24. 높이 153 / 161 / 115 / 167(390 은 라벨과 대회, 날짜와 장소가 각각 두 줄로 나뉘어 목표 150 을 넘음). 띠 C 바닥 시트 274:27333 / 274:27411 / 274:27489 / 274:27567: 가로 전체, 히어로 아래 끝에 붙음, 위 두 모서리만 radius/l, 아래 여백 space/m, 가운데 [라벨 →] / [엠블럼 40 + 이름, VS] / [날짜 + 대회 + @장소 + HOME], 파랑 반쪽 + (다) 질감. 높이 모든 폭 150, 사진 보이는 높이 370. 누를 수 있는 높이는 모두 카드 전체(115 이상). 캡처 docs/figma-captures/phone-strip/(compare-390, compare-430, compare-390-long 에 안 이름, 안별 3장). 감사: 맨 색 0, 스타일 없는 글자 0, 가운뎃점 0.
- 2026-11-14 디자인: 소유자 선택 띠 A 가운데 3줄 [확정](D-088). 피그마 띠 A 프레임 4장과 제목에 [확정], 띠 B, C 에 [보관: 선택 안 됨]. 부품 지도 'NextMatchHero v2 ② 좌우 분할' 아래에 '휴대폰 작은 띠 A' 수치 표 추가(기능 구현용).
- 2026-11-14 디자인: 소유자 "메인 슬로건도 밑으로" 시안. 띠 A 확정 4장을 복제해 섹션 274:26714 넷째 줄(제목 277:26954)에 '띠 A + 문구 내림 [시안]' 360 277:26956 / 390 277:27007 / 430 277:27058 / 390 긴 이름 277:27109. 히어로는 시안용으로 분리하고 문구(SINCE 2012 / FK LEAGUE + 두 줄) 위치만 바꿈. 크기, 줄 수, 왼쪽 16 그대로. 문구 아래 끝과 카드 위 끝 사이 space/m 16(space/s 12 는 카드 라벨과 문구가 붙어 보여 16). 문구 위 끝 y(프레임 기준, 머리 60 포함) 280 / 303 / 326 / 297, 히어로 위에서 문구까지 글자 없는 사진 높이 220 / 243 / 266 / 237(지금 32). 단체 사진 얼굴은 모두 문구 위에 보이고 문구는 앞줄 가슴 위에 놓임. 읽힘: 두 줄 문구 뒤 사진 밝기 p95 기준 흰 글자 대비 3.6~3.7, 밝은 점(p99) 2.4 로 지금 위쪽 위치(3.6 / 2.4)와 같음. 큰 글자 기준 3:1 을 대부분 넘어 지금 덮개 그대로로 충분. 히어로 덮개(overlay-strong 0.9 → mid 0.55 → faint 0.15 사선)는 D-005 가 '블랙 = 히어로 오버레이'로 정한 사진 덮개라 UI 그라데이션 금지의 예외이고, 새로 만들지 않음. 캡처 phone-strip/lowered-compare-390.jpg, lowered-compare-430.jpg, stripA-lowered.jpg.
- 2026-11-14 디자인: I-062(기능 1eca3db 실측 390 162) 대응. 원인은 피그마 임시 글꼴(Noto)과 사이트 KFA고딕의 폭 차. KFA고딕 파일로 직접 잰 폭(라벨 157.5, 대회 태그 171.4, 날짜 137.4 / 26일 147.0, 장소 114.7, HOME 배지 약 58, → 14.4)으로 규칙을 다시 정함. 대회 태그는 이미 가장 작은 토큰(kfa/caption 12)이라 줄일 수 없어서 줄을 바꿈: 줄 1 = 라벨 + 날짜, 줄 3 = 대회 + (@장소 + HOME + →). 모든 폭에서 같은 구조. 390 줄 1 302.9(26일 312.5) / 326 으로 한 줄. 예상 높이 360 162, 390 138, 430 138, 긴 이름 145. 띠 A 확정 4장(274:26717 / 26795 / 26873 / 26951)과 문구 내림 4장(277:26956 / 27007 / 27058 / 27109) 모두 같은 규칙으로 고치고 카드 위치, 파랑 반쪽, 질감, 내린 문구 위치(카드 위 16)를 다시 맞춤. 문구 위 끝 y 303(긴 이름 297). 캡처 phone-strip/stripA-rows-rule.jpg, stripA-lowered.jpg, lowered-compare-390/430.jpg 다시 찍음.
- 2026-11-14 디자인: 띠 A 순서 바꿈 시안(소유자 제안). 문구 내림 4장을 복제해 섹션 274:26714 다섯째 줄(제목 279:27002): 360 279:27004 / 390 279:27049 / 430 279:27094 / 390 긴 이름 279:27139. 라벨 / [대회 + 대진] / [날짜 + 장소] 로 묶고 카드 줄 사이를 space/2xs 4 로 줄여 KFA 기준 153.6(긴 이름 160), 문구 위 끝 y 287(긴 이름 281). 8 그대로면 161.6. 부품 지도에 '휴대폰 작은 띠 A 순서 바꿈 [시안]' 수치표. 캡처 phone-strip/order-compare-390.jpg, order-compare-430.jpg, order-compare-390-long.jpg(왼쪽 지금 배포본 = 문구 내림 + I-062, 오른쪽 순서 바꿈), stripA-order.jpg. 피그마는 임시 글꼴 Noto 라 그려진 높이가 153 / 159 로 KFA 계산과 거의 같음.
- 2026-11-14 디자인: 소유자 선택 띠 A 순서 바꿈 [확정]. 피그마 279:27004 / 27049 / 27094 / 27139 와 제목 279:27002 에 [확정 2026-11-14], 띠 A 4장(274:26717 / 26795 / 26873 / 26951)과 문구 내림 4장(277:26956 / 27007 / 27058 / 27109)과 그 제목에 [대체됨 → 순서 바꿈]. 부품 지도: 순서 바꿈 표를 휴대폰 띠 기준으로, 이전 띠 A 표는 줄 구성과 높이만 대체됨 표시.
- 2026-11-14 총괄: 다음 홈경기 카드 넓은 휴대폰 가운데(D-087) 3db1e8d 운영 배포 dpl_8Xg5MHuAf8CnZJ5qG6aLws7DrUHM. 운영 확인 81폭: 390 이하·721 이상 이전 배포와 같음, 412 27/27, 430 36/36, 720 181/181, 가로 넘침 0, 홈 6폭 콘솔 오류·/_next/image 0. 디자인 세션에 휴대폰 전용 카드 시안 2~3개 + 태블릿 768 배치(I-061) 요청.
- 2026-11-14 디자인: tender-keller 3db1e8d merge(진행 기록 충돌은 양쪽 줄 모두 남김). 총괄 요청(소유자 "휴대폰 전용 카드 디자인 해보자") 휴대폰 전용 다음 홈경기 카드 시안 3안. 새 섹션 271:26414, 확정 프레임은 그대로. 안마다 360 / 390 / 430 / 390 긴 이름(고양불스풋살클럽) / 태블릿 768. 머리 60 + 히어로 520(태블릿 640) 그대로, 문구 아래 끝 y203. 안1 바닥 시트 271:26417 / 271:26465 / 271:26513 / 271:26561 / 271:26609: 카드를 히어로 아래 끝에 붙여 가로 전체, 위 두 모서리만 radius/l, 버튼 줄 내용 폭(화면 - 32 최대 398, 태블릿 456) 가운데, 대진 칸 폭 따라 늘어(최대 160) 360 에서도 20 Bold / 엠블럼 72, 파랑 +10/-30 + (다) 질감. 카드 위 y250(긴 이름 226). 안2 왼쪽 정렬 세로 대진 271:26659 / 271:26713 / 271:26767 / 271:26821 / 271:26875: 폭 화면 - 32, 내용 왼쪽, 우리 / VS(kfa/m/h4 + 구분선 color/line-on-dark) / 상대를 세로로, 엠블럼 40 옆 이름 20 Bold 라 긴 이름도 한 줄(그래서 높이 337 같음), 파랑 +10/-30 + (다) 질감, 태블릿 456 왼쪽 20. 카드 위 y231. 안3 위아래 분할 271:26931 / 271:26985 / 271:27035 / 271:27085 / 271:27135: 폭 화면 - 32, 위 파랑 띠(라벨 + 대진 가운데) / 아래 검정(대회, 날짜, 장소 + HOME, 버튼, 사이 space/xs), 경계 사선 +8/-8, 평면 파랑(질감 없음), 칸 120~160, 390 미만 16 Bold / 엠블럼 64 규칙 그대로, 태블릿 456 가운데. 카드 위 y234(긴 이름 210, 문구와 7 띄움으로 빠듯). 그림자는 확정 카드처럼 없음(사진 위 검정 카드, 그림자 토큰 없음). 안2, 안3 은 폭이 화면 - 32 라 D-087 의 버린 대안 ① 과 폭은 같지만 내용 배치가 휴대폰용으로 다름. 캡처 docs/figma-captures/phone-card/(안별 3장 + compare-390, compare-430). 감사: 맨 색 0, 스타일 없는 글자 0, 가운뎃점 0.
- 2026-11-14 디자인: 휴대폰 카드 3안 섹션 271:26414 와 그 안 프레임에 '[보관: 선택 안 됨]'(소유자: 정렬이 아니라 카드 면적이 커서 단체 사진을 가림). 방향 A '작은 띠 카드' 시안 3안, 새 섹션 274:26714. 히어로 사진은 운영 단체 사진 hero-2627-squad-v3(Supabase 공개 media, 피그마 이미지 43dd7fa6…)로 바꿈(채움, 가운데). 버튼 없음, 카드 전체가 /match/schedule 링크, 화살표 → 는 눌림 표시(aria-hidden), 사이트의 '전체보기 →' 와 같은 글자 화살표. 공통: 라벨 kfa/m/h4 yellow, 이름/VS/날짜 kfa/m/h4, 대회 태그와 @장소 + HOME 은 기존 부품, 안쪽 여백 위아래 space/s 좌우 space/m, 줄 사이 space/xs, 줄바꿈 줄 사이 space/2xs, 긴 상대 이름은 낱말 경계(고양불스 / 풋살클럽)에서만 줄바꿈. 프레임 순서 360 / 390 / 430 / 390 긴 이름. 띠 A 가운데 3줄 274:26717 / 274:26795 / 274:26873 / 274:26951: 폭 화면 - 32, 가운데, [라벨 + 대회] / [엠블럼 32 + 이름, VS] / [날짜 + (@장소 + HOME + → 한 덩어리)], 파랑 반쪽 +10/-30 + (다) 질감(단체 사진), 아래 space/s. 높이 161 / 138 / 115 / 144, 사진 보이는 높이(히어로 520 중) 347 / 370 / 393 / 364. 띠 B 왼쪽 정렬 + 화살표 칸 274:27031 / 274:27106 / 274:27181 / 274:27256: 폭 화면 - 32, 내용 왼쪽 + 오른쪽 화살표 칸 24(kfa/m/h3 →, 세로 가운데), 평면 color/blue 바탕, 360 은 엠블럼 24. 높이 153 / 161 / 115 / 167(390 은 라벨과 대회, 날짜와 장소가 각각 두 줄로 나뉘어 목표 150 을 넘음). 띠 C 바닥 시트 274:27333 / 274:27411 / 274:27489 / 274:27567: 가로 전체, 히어로 아래 끝에 붙음, 위 두 모서리만 radius/l, 아래 여백 space/m, 가운데 [라벨 →] / [엠블럼 40 + 이름, VS] / [날짜 + 대회 + @장소 + HOME], 파랑 반쪽 + (다) 질감. 높이 모든 폭 150, 사진 보이는 높이 370. 누를 수 있는 높이는 모두 카드 전체(115 이상). 캡처 docs/figma-captures/phone-strip/(compare-390, compare-430, compare-390-long 에 안 이름, 안별 3장). 감사: 맨 색 0, 스타일 없는 글자 0, 가운뎃점 0.
- 2026-11-14 기능: 휴대폰 다음 홈경기 작은 띠 A(D-088, 디자인 f945746) — PhoneStrip, 720 이하만, 카드 전체 /match/schedule 링크, 버튼 없음. 실측 360 162 / 390 162 / 430 116 / 긴 이름 168(390 은 KFA고딕 폭 때문에 +24, I-062). 721 이상 그대로. 22페이지 x 12폭 ALL CLEAN. 캡처 phone-strip/code-360/390/430.png.
- 2026-11-14 기능: D-088 휴대폰 히어로 문구 내림(디자인 be56ee2) — 문구가 띠 카드 위 16, 문구 위 끝 360 279 / 390 279 / 430 325 / 긴 이름 273(390 은 I-062 만큼 위). 721 이상 그대로. 캡처 phone-strip/code-lowered-360/390/430.png.
- 2026-11-14 기능: I-062 줄 규칙(디자인 f46f3d6) — 줄1 라벨 + 날짜, 줄3 대회 + 장소 덩어리. 실측 카드/문구 위 360 162/279, 390 139/302, 412 139/302, 430 139/302, 긴 이름 145/296. 캡처 phone-strip/code-*.png, code-lowered-*.png 다시 찍음.
- 2026-11-14 총괄: D-088 휴대폰 띠 A + 문구 내림 + I-062 줄 규칙 + 배포 전 검토 4건(d35b1f5) 운영 배포 dpl_BqHBccJ2JxkqLFvN1ZtXaoqq9cTA. 운영 확인: 검증 빌드와 86폭(320~720 5 간격 + 721/768/1024/1280/1920) 위치·크기 같음, 카드 360 162 / 390 139 / 430 139, 문구 위 279 / 302 / 302, 긴 이름·긴 장소 넣어도 넘침 0, 링크 이름 = 보이는 글자 + 경기일정 보기, 'NEXT HOME MATCH' 2단계 제목, 홈 6폭 콘솔 오류·/_next/image 0. 다음: 소유자 제안 줄 순서 바꿈 시안(279:27002) 선택 대기.
- 2026-11-14 기능: 띠 A 순서 바꿈(D-089, 279:27004 / 279:27049 / 279:27094 / 279:27139) — 5줄, 줄 사이 4, I-063 정리. 실측 카드 154 / 문구 위 287(360~720), 긴 이름 160 / 281. 721 이상 그대로. 캡처 phone-strip/code-*.png, code-lowered-*.png 다시 찍음.
- 2026-11-14 기능: 연맹 유튜브 경기 영상 자동 연결(D-090) — 함수 kfl-video-sync + 마이그레이션 2개(상태/비밀 값, cron) 파일만, 테스트 8개. 화면 변경 없음.
- 2026-11-14 총괄: D-089 띠 순서 바꿈(라벨 / 대회 / 대진 / 날짜 / 장소, I-063 정리) 5f7201d 운영 배포 dpl_A2ycjbmojwuWhx49de3yPUBEBDPJ. 배포 전 검토(3명): 721 이상 픽셀 같음, 읽는 순서 = 보이는 순서, 링크 이름·제목·초점 유지, 고칠 것은 낡은 주석뿐(반영). 운영 확인: 카드 320 160 / 360~720 154, 문구 위 281 / 287, 721~1920 11폭 이전 배포와 같음, 홈 6폭 콘솔 오류·/_next/image 0.
- 2026-11-14 디자인: tender-keller 병합(진행 기록 충돌 양쪽 유지). 총괄 요청(소유자 "1~3 다 해줘") ② 은평 하이라이트 모아 보기 + ③ 경기 당일 생중계 보기 시안. 새 섹션 283:27104(제목 287:29208 / 287:29210, 설명 287:29209 / 287:29211). ② HighlightCard: 구단영상 VideoCard 짜임 그대로 썸네일만 16:9(radius/m, PlayMark 36 왼쪽 아래 12) + 분류 '하이라이트 ↗' + 제목(대진, 스코어만 color/blue) + 날짜와 대회, 카드 전체 유튜브 새 창, 최신순 4칸(PC 285 사이 space/ml, 휴대폰 280 가로 넘김 사이 space/s). 위치 3안: 안1 구단영상 맨 위 '경기 하이라이트' PC 283:27105 / 휴대폰 283:27295, 안3 경기결과 맨 위 PC 283:27457 / 휴대폰 283:27651, 안2 홈 경기 띠 바로 아래 'HIGHLIGHTS'(인스타 칸과 같은 머리, 오른쪽 전체보기 →) PC 284:28825 / 휴대폰 284:29003. 썸네일은 시안에서 구단 사진으로 대신함. ③ LIVE 배지(color/yellow + 검정 점 6 + LIVE kfa/label black, radius/pill, 깜빡임 없음) + '생중계 보기 ↗'(놓인 곳의 기존 영상 버튼 모양, 44, 새 창): L1 홈 경기 띠 PC 285:29009 / 휴대폰 285:29171(다음 경기 칸), L3 다음 홈경기 카드 PC 285:29280(라벨 옆 LIVE, 버튼 아래 경기일정 버튼 모양 한 줄, 카드 368 → 424), L4 휴대폰 띠 (가) 285:29363 LIVE 시간에 띠 전체 링크를 생중계 새 창으로 바꾸고 → 를 ↗(높이 그대로, 문구 위 끝 y 288) / (나) 285:29413 띠는 경기일정 링크 그대로 + 아래 형제 버튼(+52, 문구 위 끝 y 236), L2 경기일정 표 PC 285:29461(일시 칸 LIVE, 결과 칸 버튼) / 휴대폰 285:29545(일시 칸 LIVE, 장소 아래 버튼). 표시 시간 제안: 킥오프 2시간 전부터 결과 입력 전까지, 늦어도 킥오프 4시간 뒤에는 끔, replay_url 없으면 숨김. 빨강 토큰(c-loss)은 '패' 뜻이라 LIVE 에 쓰지 않음. 캡처 docs/figma-captures/match-video/(highlights-compare-pc, highlights-compare-390, live-pc, live-390). 감사: 새 부품 맨 색 0, 스타일 없는 글자 0, 가운뎃점 0.
- 2026-11-14 기능: ② 하이라이트 모아 보기(D-091) — HighlightCard, 홈 HIGHLIGHTS 4개(관리자 제목 칸), 구단영상 맨 위 전부, 썸네일 i.ytimg.com 원본. ③ 경기 당일 LIVE(D-092) — LiveBadge / 생중계 보기, L1~L4, 시각은 브라우저에서. 캡처 match-video/code-*.png. 22페이지 x 12폭 ALL CLEAN.
- 2026-11-14 기능: D-090 검토 반영 — FK CUP '|' 제목, (날짜) 뒤 단계 꼬리, 관리자가 비운 칸 다시 안 채움(kfl_video_sync_applied), 깨진 참조 항목만 버림, 헤더 모양 먼저 거절, 별칭 정규화. 테스트 13개.
- 2026-11-14 디자인: 소유자 '추천대로' 경기 영상 확정. 피그마 이름에 [확정 2026-11-14](H1, H2, L1, L2, L3, L4 가) / [보관: 선택 안 됨](H3, L4 나). H2 휴대폰(284:29003)과 L1 휴대폰을 운영 홈 구조로 고침: 예전 '경기' 제목 줄 + '전체 일정 →' 이 있던 MatchStrip 을 제목 줄 없는 확정 띠(200:21621, D-085)로 바꿈, L1 휴대폰은 새 노드 289:29275(예전 285:29171 지움). PC 두 프레임은 이미 제목 줄 없는 띠(247:3440)라 그대로. 부품 지도에 '경기 영상' 수치표(HighlightCard, LIVE 배지, 생중계 버튼, 놓는 자리, 표시 시간).
- 2026-11-14 기능: ②③ 수치표(2ad2066) 맞춤 — 휴대폰 띠 라벨 옆 LIVE(154 그대로), 하이라이트 제목 2줄, 날짜 + 공백 2칸 + 대회. 디자인 2ad2066 병합.
- 2026-11-14 기능: 주장단 표식(D-093, 디자인 ① bc43899) — players.captain(C/VC) 마이그레이션 파일, 관리자 고르기, 카드/홈 미리보기 배지, 상세 '주장'/'부주장'. 캡처 captain/code-*.png.
- 2026-11-14 기능: 상대팀 엠블럼 DB 1단계(D-094) — team_crests 마이그레이션 파일, 코드 목록 기본값 + DB 덮기, TeamCrest async. 화면 변화 없음.
- 2026-11-14 기능: 상대팀 엠블럼 DB 2단계(D-094) — 관리자 › 경기 › 상대팀 엠블럼, 직접 올리기 / 드라이브(원본 먼저), 투명 PNG/WebP 크기 읽기. 캡처 crests-db/.
- 2026-11-14 기능: 홈 INSTAGRAM 릴스 줄 ①(D-095) — 게시물 아래 릴스 6칸, 1440 207 / 휴대폰 114, 재생 36@12 / 28@8. 캡처 insta-reels/code-*.png.
- 2026-11-14 기능: 연맹 기록 C1(D-082) — kfl-sync 순수 파서(html / schedule / sheet), 축약 고정 자료(연맹 28건 요청), 테스트 3개 파일, 문서 기록(D-082, D-083, BR-032~034, I-059, I-013/018/036/056 갱신). 화면 변화 없음.
- 2026-11-14 기능: 연맹 기록 C2(D-082) — 스키마 마이그레이션 20261114140000_kfl_records(운영 미적용), 시드, 권한 확인, 선수 삭제 안내 한 줄(관리자 › 선수, 출전 기록이 있을 때만). 공개 화면 변화 없음.
- 2026-11-14 기능: 연맹 기록 C3(D-082) — plan.ts 계획 함수 + 테스트 22개, scripts/kfl/check.ts 점검 스크립트(116 #1 미진행 확인). 화면 변화 없음.
- 2026-11-14 기능: 매치데이 포스터 1단계(D-096) — 경기 열 matchday_poster_url(운영 미적용), 관리자 › 경기 폼 포스터 칸, instagram-sync MATCH DAY 사진 → 빈 칸에만, 표시 규칙 순수 함수 + 테스트. 공개 화면 변화 없음(팝업은 시안 뒤).
- 2026-11-15 총괄: D-091 하이라이트 + D-092 LIVE(+ D-090 수정 코드, 함수·마이그레이션은 아직 미적용) 3ec1e61 운영 배포 dpl_4psby4rY4y8Lcwg4zYetqWyWJVDT. 배포 전 검토(9명): 고친 것 2(태블릿 경기일정 결과 칸 생중계 버튼 넘침, useLive 창 없어지면 LIVE 끔), 남은 작은 것 I-064. 운영 확인(1R 실데이터, 시계 고정): -3h 없음 / -2h·경기 중·+3.9h 홈 띠 배지+버튼, 경기일정 배지+버튼 / +4h 없음, 390~1280 넘침 0, 홈 6폭 오류·/_next/image 0, HIGHLIGHTS 와 /news/video '경기 하이라이트' 보임.
- 2026-11-15 기능: 매치데이 포스터 정식판(D-096) — 드라이브 날짜 폴더 자동 연결(matchday-poster-sync), FULL TIME 칸, 관리자 칸 2개 + 설정 폴더/상태, 임시 팝업(I-065)을 데이터 연결로 바꿈(모양 그대로 + Tab 가둠). 디자인 시안 확정 전.
- 2026-11-15 총괄: 임시 매치데이 팝업 소유자 확정 모양(P3 포스터만 크게, X 없음, 아래 줄 [오늘 하루 보지 않기 | 닫기], 휴대폰 가운데 / 721 이상 오른쪽 아래 32 폭 360, 포스터 → 인스타 게시물 새 창, 열 때 초점 대화 상자) + 검토 반영(초점 테두리 잘림, 1199/1600 비율, 100% 폭) c97fbd3 운영 배포 dpl_66JE1eiLzcvnkGbGN2kahqJPCYWz. 운영 확인: 0:00/14:30/17:59 열림, 전날 23:59·18:00 안 열림, 320~1440 + 가로 844x390 포스터 자리 로컬과 같음(가장자리 16 / 32), 닫기·Esc·바깥·오늘 하루·포스터 새 창, Tab 순서 포스터→오늘 하루→닫기, 오류 0.
- 2026-11-15 기능: D-096 화면을 소유자 확정 P3(운영 임시판 85e57d4/c97fbd3)로 맞춤 — 데이터 연결, 원래 비율, 포스터 → 인스타 게시물(새 칸 matchday_post_url / fulltime_post_url, instagram-sync 가 빈 칸에), Tab 가둠.
- 2026-11-15 기능: instagram-sync 2026-27 글 모양(FULL TIME 결과, '🆚 상대' 한쪽, ⏰, ⚽ 득점, 모호한 점수는 확인 필요) — 화면 변화 없음.
- 2026-11-15 기능: D-096 총괄 2차 검토 반영(결과 글 점수/득점 검산, 팝업 비율, 경기 폼 낡은 값 막기, drive_settings 독립, 포스터 후보 묶기, 저장소 경로, 되돌리기 SQL). 공개 화면은 팝업 자리만.
- 2026-11-15 기능: D-096 총괄 3차 검토(득점/점수 확실할 때만, FULL TIME 첫 줄 규칙, 포스터 미리보기 없으면 건너뜀) — 화면 변화 없음.
- 2026-11-15 기능: D-096 총괄 4차(결과 글 단순 + 엄격, 포스터 1등 하나만 + 파일별 경로) — 화면 변화 없음.
- 2026-11-15 총괄: instagram-sync v7 운영 배포(c1ee257, verify_jwt=false, 4파일 바이트 동일 확인). 2026-27 글 모양(FULL TIME 첫 줄, 🆚 상대, ⏰ 시각, ⚽ 득점) + '확실할 때만 쓰기'(점수 꼴 1개 + 팀 이름 줄, 득점자 = 활동 선수 이름/동명이인 번호, 합 = 점수, 아니면 비우고 note) + 조건부 결과 쓰기. 검증 말뭉치 148건 틀린 쓰기 0. 마이그레이션 전이라 게시물 칸(matchday/fulltime_post_url) 연결은 칸 생기면 동작.
- 2026-11-16 총괄: 운영 묶음 적용 — 마이그레이션 7(team_crests, drive_library, kfl_video_sync, kfl_records, matchday_poster, sync_cleared_fields, 두 cron) + player_captain(앞서), 함수 kfl-video-sync v1 / drive-library v1(verify_jwt) / matchday-poster-sync v1 (바이트 동일 확인), 데이터(연맹 시드 6팀·번호표 32, 1R 포스터·게시물, 주장단 C/VC, 1R 종료 순위), 앱 a653d4d 운영 배포 dpl_DSsxUA6YDHLymUAjhWkGbtCQVr7V. 운영 확인: 12쪽 x 390/1280 오류 0·가로 넘침 0, 주장단 표식. 매치데이 포스터 동기화 no_key(키 필요), 영상 동기화 RSS 404(KNOWN_ISSUES).
- 2026-11-16 기능: 인스타 경기 글 → 구단 소식(D-097, instagram-sync) + 1R 소급 SQL. 화면 변화 없음.
- 2026-11-16 총괄: D-097(인스타 경기 글 → 구단 소식) 운영 — instagram-sync v9 배포(4파일 바이트 동일, a85791f), 1R 소급 기사 2건(매치데이 11-15, 결과 '[1R 결과] 노원제너FS 7 : 0 서울은평 덴포스' 11-16, DfydP8oBq0V 링크/사진). 소유자 GOOGLE_DRIVE_API_KEY 저장(포스터 자동 연결 첫 실행 확인 예정). 1R 결과는 v7 이 인스타 결과 글로 자동 반영(0:7).
- 2026-11-16 기능: kfl-video-sync 를 RSS → YouTube Data API v3 로(I-066). 화면 변화 없음.
- 2026-11-16 총괄: kfl-video-sync v3 운영 배포(65266fc, YouTube Data API v3 playlistItems, 키 GOOGLE_DRIVE_API_KEY, kfl-video-sync/{index,plan}.ts + drive-library/drive.ts 폴더 구조, verify_jwt=false, 3파일 바이트 동일). 매치데이 포스터 동기화 키 저장 뒤 첫 실행 ok(새 포스터 없음).
- 2026-11-14 디자인: 매치데이 포스터 팝업 시안 3안(소유자 "매치데이만 되면 포스터가 팝업창으로", 표시 경기 당일 0시 KST ~ 결과 입력). 새 섹션 292:29096. 프레임 순서 PC 1280x800 홈경기 / 휴대폰 390x844 홈경기 / 360x640 홈경기 + LIVE 시간(가장 긴 경우) / 390x844 원정경기 + LIVE. 포스터는 05 Posters 예시 163:22(MATCH DAY 1080x1350) 축소, 4:5 contain. 바탕 덮개는 단색 반투명 토큰(overlay-mid / weak / strong), 누르면 닫힘. 닫기 X 44(overlay-strong 원 + on-dark X 2px), 초점 표시는 사이트 규칙(밝은 면 color/blue 2px 바깥 2, 어두운 면 on-dark)을 PC 프레임 X 에 그림. 버튼: 홈 [오시는 길(파랑) | 경기일정(테두리)], 원정 [경기일정], LIVE 시간 위에 [LIVE 배지 + 생중계 보기 ↗] 한 줄, 모두 44, kfa/m/h4. 아래 줄 [오늘 하루 보지 않기 | 닫기] 각 44 kfa/body-s. P1 가운데 카드 292:29099 / 29217 / 29385 / 29511: 흰 카드 radius/l(그림자 없음), 폭 PC 420 / 휴대폰 화면 - 32, 포스터 카드 폭 그대로(420x525, 358x448, 328x410), 카드 높이 670 / 593 / 607 / 645, 덮개 overlay-mid. P2 아래 시트 292:29684 / 29802 / 29970 / 30096: 휴대폰 위 모서리 radius/l 시트 + 손잡이 36x4, PC 는 오른쪽 아래 32 띄운 폭 360 카드, 덮개 overlay-weak, 360x640 은 포스터 297x371 로 줄임(시트 580). P3 포스터만 크게 292:30269 / 30385 / 30551 / 30675: 카드 없이 overlay-strong 위에 포스터(radius/m) + 어두운 면 버튼(오시는 길 흰 바탕, 경기일정 흰 테두리), X 는 화면 오른쪽 위 16, 360x640 은 포스터 307x384. 넘침 규칙: 포스터 높이 = min(폭 x 1.25, 화면 높이 - 포스터 밖 높이 - 위아래 여백), 폭은 4:5 로 따라 줄고(P1 카드 폭은 그대로, 포스터는 검정 칸 가운데), 포스터 폭 240 아래로는 줄이지 않고 팝업 안을 세로로 넘김. 캡처 docs/figma-captures/matchday-popup/(compare-pc, compare-390-home, compare-360-live, compare-390-away-live).
- 2026-11-14 디자인: 매치데이 팝업 추가 요청(소유자: 경기 당일 0시 ~ 경기 끝 MATCH DAY, 경기 뒤 FULL TIME 포스터가 올라오면 23:59 까지 FULL TIME, 포스터 3:4) 반영. 섹션을 다시 만듦: 새 섹션 295:29579(바로 앞 기록의 292:29096 노드들은 지움). 포스터 3:4, MATCH DAY 는 공개 드라이브 '11/15 vs 노원제너FS (AWAY)/MATCH-DAY.jpg'(2160x2882, 피그마에는 1079x1440 축소), FULL TIME 은 드라이브에 아직 없어 경기결과 템플릿 예시 163:66 을 3:4 칸에 채움. FULL TIME 버튼 [경기결과(주) | 하이라이트 ↗(있을 때)]. 안마다 6장: PC MATCH DAY 홈 / 390 MATCH DAY 홈 / 360 MATCH DAY 홈 + LIVE / 390 MATCH DAY 원정 + LIVE / 390 FULL TIME / 360 FULL TIME. P1 가운데 카드 295:29582 / 29700 / 29868 / 29994 / 30165 / 30359(카드 705 / 622 / 608 / 674 / 622 / 582, 360 + LIVE 는 포스터 308x411 로 줄어 검정 칸 가운데), P2 아래 시트 295:30508 / 30626 / 30794 / 30920 / 31091 / 31285(PC 카드 625, 시트 634 / 580 / 686 / 634 / 580), P3 포스터만 크게 295:31434 / 31549 / 31714 / 31837 / 32005 / 32196(포스터 420x560 / 358x477 / 288x384 / 358x477 / 358x477 / 327x436). 넘침 규칙은 3:4 로 같음(포스터 높이 = min(폭 x 4/3, 남는 높이), 폭 240 아래는 줄이지 않고 세로로 넘김). 캡처 matchday-popup/ 다시 찍음(compare-pc-matchday, compare-390-matchday-home, compare-360-matchday-live, compare-390-matchday-away-live, compare-390-fulltime, compare-360-fulltime).
- 2026-11-14 디자인: 매치데이 팝업 소유자 확정(P3, X 없음, 버튼 줄 없음, 휴대폰 가운데 / PC 오른쪽 아래 32 폭 360, 포스터 누르면 인스타 게시물, FULL TIME 은 드라이브 그림 그대로). 섹션 295:29579 넷째 줄에 [확정 2026-11-14] 4장(297:29767 PC MATCH DAY / 297:29874 390 MATCH DAY / 297:30031 360 MATCH DAY / 297:30141 390 FULL TIME 자리)을 운영 임시판 85e57d4(MatchdayPopup.module.css) 수치 그대로 그림(폭 식, 가장자리, 아래 줄 12, on-dark 글자). P1, P2 프레임과 제목 [보관: 선택 안 됨], 앞 P3 6장 [대체됨 → 확정 줄]. 부품 지도에 '매치데이 포스터 팝업' 수치표. 캡처 matchday-popup/confirmed-p3.jpg.
- 2026-11-16 디자인: 선수 기록 줄 시안(총괄 요청, KFL C7 기록지 자동 수집, 골레이로 실점은 구단이 경기마다 입력 — 소유자 2026-11-16). 새 섹션 302:29926. 선수 상세 PlayerHero(137:13231 PC / 137:13453 휴대폰)를 떼어 '정보' 칸의 기록 줄만 바꿈. 안마다 5장: PC 필드(김영록) / PC 골레이로 / 휴대폰 필드 / 휴대폰 골레이로 / 휴대폰 0경기. 골레이로 프레임은 이름 'No.1 골레이로 예시', 사진은 그대로(자리만). 안A 큰 줄 + 작은 줄 302:29939 / 29971 / 30006 / 30038 / 30073: 지금 큰 줄('12경기 / 10골', 골레이로 '12경기 / 실점 18') 그대로 + 아래 [선발 9  경고 2  퇴장 0](골레이로는 득점 포함, 이름 kfa/body-s on-dark-sub + 숫자 kfa/pc/h3 / m/h3, 경고 노랑 카드 8x11 color/yellow, 퇴장 빨강 카드 color/loss, 사이 space/m), 0경기는 '0경기' + 안내 줄. 안B 같은 크기 칸 302:30095 / 30142 / 30194 / 30237 / 30284: [출장 | 선발 | (실점) | 득점 | 경고 | 퇴장] 숫자 kfa/pc/number / m/number + 이름 kfa/caption, PC 칸 사이 space/l + 구분선 line-on-dark, 휴대폰 3칸씩 두 줄, 0경기는 '-'. 안C 큰 칸 2 + 작은 칸 302:30329 / 30376 / 30428 / 30475 / 30527: 출장 + 득점(골레이로 출장 + 실점) number-l 56 / 40, 아래 작은 칸 [선발 | (득점) | 경고 | 퇴장] number 32 / 24, 0경기는 큰 칸 '-' 작은 칸 숨김. 출처 줄: '출장/선발/득점/경고/퇴장: 2026-27 FK1리그 기록지 / 자료: 한국풋살연맹'(골레이로는 '/ 실점: 구단 입력' 덧붙임), 0경기 안내 '2026-27 시즌 출장 기록이 아직 없습니다'. 새 색, 새 간격 없음(퇴장 카드에 기존 color/loss). 캡처 docs/figma-captures/player-record/(optA-big-line-plus-small, optB-equal-tiles, optC-two-big-plus-small).
- 2026-11-16 기능: KFL C5 서버 함수 kfl-sync(fetcher.ts, index.ts) + C6 cron 파일, dry 확인. 화면 변화 없음.
- 2026-11-16 총괄: KFL C5/C6 운영 — kfl-sync v1 배포(8328de9, 6파일 바이트 동일, verify_jwt=false), 운영 dry(45경기/우리 15, 1R apply 출전 14줄 review, 순위 변경 0, 요청 6), cron 'kfl-sync' 7,37 * * * * 적용. 첫 실제 실행 12:37Z 확인 예정.
- 2026-11-16 디자인: 소유자 선수 기록 줄 안A 확정. 피그마 302:29926 안A 5장과 제목에 [확정 2026-11-16], 안B / 안C 프레임과 제목에 [보관: 선택 안 됨]. 부품 지도에 '선수 기록 줄' 수치표(큰 줄 number-l 56 / 40, 작은 줄 body-s 이름 + pc/h3 24 / m/h3 20 숫자, 사이 16 / 4, 카드 표시 8x11 yellow / loss, 0경기 문구, 출처 줄, 실점 구단 입력).
- 2026-11-16 총괄: kfl-sync 첫 실제 실행(12:37Z) 확인 — kfl_games 45(우리 15), 1R recorded(점수 7:0, 다음 확인 하루 뒤, rechecks 6), 출전 14줄(전부 review, 선발 5, 경고 1), 스냅샷 1, 순위 변경 0(손으로 고친 값과 같음), 1R 경기 0:7 그대로. 13:07/13:37 실행도 정상, 오늘 요청 13건, 오류/경고 0.
- 2026-11-17 기능: KFL C4 관리자 화면(/admin/kfl, /admin/kfl/numbers, 대시보드 알림, 메뉴, 리그순위 안내 줄, 경기 목록 '연맹 기록' 표시, 선수 폼 라벨) + 골키퍼 실점 입력(경기 수정 폼, 새 표 match_gk_conceded, D-098). 관리자 화면이라 피그마 대상 아님(D-069). 공개 화면 변화 없음. 390px / 1280px 가로 넘침 없음, 중간점 없음(로컬 가짜 Supabase 캡처).
- 2026-11-17 총괄: KFL C4 관리자 화면 + 골키퍼 실점(D-098) + 검토 반영(dc74657) + Next.js 16.4.6 보안 패치 운영 배포 dpl_5KiES3D3EXAbgtxX8miAabwYiskp (ed7a4fc). 마이그레이션 match_gk_conceded 적용. 운영 12쪽 x 390/1280 오류 0·가로 넘침 0, /admin/kfl 응답 200.
- 2026-11-17 기능: KFL C7 선수 상세 기록 줄 안A 코드 반영(피그마 302:29939 / 29971 / 30006 / 30038 / 30073 그대로: 큰 줄 number-l 56 / 40, 작은 줄 body-s 이름 + h3 24 / 20 숫자, 칸 사이 space/m, 칸 안 space/2xs, 카드 8x11 yellow / loss, 출처 줄 caption, 0경기 안내 줄). 기록 공개(stats_live)를 켜야 보임, 꺼짐이면 지금 화면 그대로. 시안에 없는 경우 하나: 골레이로 실점 미입력은 '실점 -' (D-099).
- 2026-11-17 총괄: KFL C7(선수 기록 공개 화면 안A, 공개 꺼짐이면 그대로) + 캐시 수정(2230112) 운영 배포 dpl_FjhR6AjftXMr2DBzkA1PQdDxrFt5. 운영 12쪽 x 390/1280 확인.
- 2026-11-20 기능: C9 1부 구단 유튜브 롱폼 → 구단영상 동기화(서버 함수 club-video-sync, 마이그레이션 2개) + 가로/세로 구분 함수(videoShape, splitVideoPosts). 화면 변화 없음 — /news/video 안 A 는 디자인 시안 확정 뒤 2부 (D-101, I-073).
- 2026-11-20 디자인: tender-keller dc6a2cf 병합. 구단영상 탭 롱폼 줄 시안 안 A(소유자 확정 방향, 총괄 요청). 새 섹션 307:29926. 기준은 확정 구단영상 프레임(H1 하이라이트 줄 포함 283:27105 / 283:27295)이고, 그 맨 위에 롱폼 줄을 넣음(롱폼 → 경기 하이라이트 → 릴스 세로 칸 그대로). 카드는 기존 NewsCard 를 그대로 씀: PC 'vertical' 282(4칸, 줄 사이 space/xl 칸 사이 space/l), 태블릿 2칸(450), 휴대폰 쌓기 = 'row' 목록 행(120x80, 행 사이 space/m), 휴대폰 가로 넘김 = NewsGrid scroll(카드 78% = 279, 사이 14 — 코드 값 그대로). 영상 표시 PlayMark 36(row 는 28), 사진은 유튜브 썸네일 cover. 작은 제목은 하이라이트 줄과 같은 머리(노랑 마크 + 제목)에 '유튜브 영상'(제안 문구, 확정 전). 데이터: EP.01 새로운 시작 | 26/27 FK리그1 1R 서울은평 덴포스 vs 노원제너FS / 2026.11.19 / 썸네일 i.ytimg.com maxresdefault 1280x720(피그마 이미지 ce4c6f0c…), 4개 경우의 EP.02~04 는 '(예시 자리)'. 프레임: PC 1280 307:29928(제목 있음, 1개) / 307:30143(제목 있음, 4개) / 307:30412(제목 없음, 1개) / 307:30622(제목 없음, 4개), 태블릿 960 308:33051 / 308:33267 / 308:33513 / 308:33724(같은 순서), 휴대폰 390 307:30887 / 307:31074 / 307:31315 / 307:31503(제목 있음: 쌓기 1 / 쌓기 4 / 넘김 1 / 넘김 4), 307:31745 / 307:31927 / 307:32163 / 307:32346(제목 없음, 같은 순서). 발견: 기존 NewsCard 썸네일은 3:2 라 16:9 썸네일을 cover 로 채우면 양옆이 잘려 'EP.01 새로운 시작' 글자 왼쪽이 잘리고, 왼쪽 아래 PlayMark 가 제목 글자를 가림 — 비교 프레임 308:33965(3:2 vs 16:9, 16:9 는 같은 화면 HighlightCard 비율). 캡처 docs/figma-captures/video-longform/(pc-1280, tablet-960, mobile-390-title, mobile-390-no-title, thumb-3x2-vs-16x9).
- 2026-11-20 디자인: 롱폼 줄 소유자 확정(16:9, 작은 제목 '유튜브 영상', 휴대폰 넘김). 확정 6장(307:29928 / 307:30143 / 308:33051 / 308:33267 / 307:31315 / 307:31503)의 롱폼 썸네일을 16:9 로 고치고 [확정 2026-11-20], 나머지 10장 [보관: 선택 안 됨]. 썸네일 PC 282x159, 태블릿 448x252, 휴대폰 279x157. PlayMark 가 16:9 에서도 썸네일 글자 'EP.01 새로운 시작' 첫 글자들과 겹침(측정값 수치표 아래 참고). 부품 지도에 '구단영상 롱폼 줄' 수치표. 캡처 video-longform/confirmed-16x9.jpg, confirmed-pc-detail.jpg.
- 2026-11-20 기능: C9 2부 /news/video 롱폼 줄 코드 반영(피그마 307:29928 / 307:30143 / 308:33051 / 308:33267 / 307:31315 / 307:31503): '유튜브 영상' → 경기 하이라이트 → 릴스. 로컬 운영 빌드(가짜 Supabase, 롱폼 4 / 1 / 0) 썸네일 태블릿 960 448x252, 휴대폰 390 279x157 = 수치표. PC 1280 은 272x153(사이트 컨테이너가 1280 화면에서 1160 내용 — 기존 격자 규칙, 1360 이상에서 282x159). 재생 표시는 기존 36 그대로(수치표의 '720 이하 28' 은 지금 NewsCard 에 없는 동작이라 바꾸지 않음, 디자인 확인 필요). 캡처 video-longform/impl-4-1280 / 960 / 390.png.
- 2026-11-20 기능: C9 2부 총괄 검토 반영 — 롱폼/하이라이트 줄 아래 여백은 다음이 릴스 격자일 때만(줄 사이와 푸터 위 모두 section-gap 한 번: 4경우 로컬 측정 PC 72 / 휴대폰 48), 휴대폰 넘김 줄 초점 링 안 잘리게 padding-block 2xs, 수치표 PlayMark '36, 왼쪽 아래 12 (모든 폭)'로 정정. 하이라이트 줄 초점 링은 I-074.
- 2026-11-20 총괄: C9(D-101) 운영 적용 — 마이그레이션 club_video_sync(상태/기록 표, kind 'inserted'/'existing'/'short', Vault 비밀값, 확인 함수: RLS·anon 막힘 확인) → 사이트 b82acb2 운영 배포 dpl_DpvHqNHxp4Yo4fxWYDRefD1tsKaG(롱폼 0개라 줄 숨김, 1280/960/390 넘침·오류 0) → 함수 club-video-sync v1(7bf9fd8, 재검토 반영: 이번 영상 ID 로만 조회, 롱폼 목록 실행은 short 기록 무시; club-video-sync/{index,plan}.ts + drive-library/drive.ts + kfl-video-sync/plan.ts, verify_jwt=false, 4파일 저장소와 같음 확인, 비밀값 없이/틀리면 401) → 수동 호출 1번(source longform, 영상 2, EP.01 iz7zWU3TrvA 넣음 kind inserted·16:9 maxres 썸네일, 신세계 -sygnpfOfYU 안 넣음, 메모 없음, 구단영상 33 → 34) → cron 'club-video-sync' 47 */3 적용(5개 예약 모두 켜짐). 운영 /news/video(Supabase 그림 막고 확인): '유튜브 영상' → '경기 하이라이트', 1280/960/390 넘침·오류 0. 남은 것: PlayMark 자리(왼쪽 아래가 썸네일 글자 'EP.01 새로운 시작'과 겹침) 소유자 답 대기.
- 2026-11-20 디자인: tender-keller 3a09ad4 병합. 소유자 결정('2번 오른쪽 아래로')으로 롱폼 줄 PlayMark 를 오른쪽 아래 12(크기 36 그대로)로: 확정 6장 307:29928 / 307:30143 / 308:33051 / 308:33267 / 307:31315 / 307:31503. 경기 하이라이트, 릴스 카드는 왼쪽 아래 그대로. 수치표 재생 표시 줄 정정. 캡처 video-longform/confirmed-390-playmark-right.jpg(겹침 없음).
- 2026-11-20 기능: 롱폼 카드 PlayMark 오른쪽 아래(소유자 "2번 오른쪽 아래로", LONGFORM_PLAY_PLACE = "end"). 로컬 운영 빌드 측정: 1280 썸네일 272x153 / 960 448x252 / 390 279x157 모두 PlayMark 36, 오른쪽 12 아래 12. 경기 하이라이트는 왼쪽 12 그대로. EP.01 글자 칸(디자인 측정 282 기준 x 17~138, y 112~147 비례)과 겹침 0, 가로 넘침 0, 휴대폰 넘김 줄 세로 여백 4(초점 링 2 + 간격 2 안 잘림). 캡처 video-longform/playmark-end-1280 / 960 / 390.png.
- 2026-11-20 총괄: 롱폼 카드 PlayMark 오른쪽 아래(소유자 "2번 오른쪽 아래로", 기능 65cbafc + 디자인 814930c 병합 91b4fd3) 운영 배포 dpl_DzyUFmKzVxYbRSrqQ3rwxATVJpJw. 운영 확인(Supabase 그림 막고): 롱폼 PlayMark 36 오른쪽 12 아래 12 — 1280 썸네일 272x153 / 960 448x252 / 390 279x157, 경기 하이라이트는 왼쪽 12 아래 12 그대로, 가로 넘침·오류 0, 'EP.01 새로운 시작' 글자와 겹침 없음.
- 2026-11-22 총괄: 데이터 — 2R 용인지솔FS(11-21, 7a8a4242) is_home false → true (소유자 "2R 홈으로 고쳐". 인스타 NEXT MATCH 글 '이번 시즌 첫 홈 경기는 파주에서', 포스터 엠블럼 왼쪽). 같이 2R 매치데이 기사(f7f9fc1c) 요약·본문 '(원정)' → '(홈)'. kfl-sync 는 is_home 을 쓰지 않아 덮이지 않음. matchday-poster-sync 는 이제 '(HOME)' 폴더와 맞음.
- 2026-11-22 기능: C10 NEXT MATCH 포스터 팝업(D-102) — 새 화면 없음, 기존 팝업 P3 그대로(대화 상자 이름 'NEXT MATCH 포스터'). 로컬 운영 빌드(가짜 Supabase, 가짜 포스터 그림) 390 / 1280 캡처 next-match/next-popup-390.png / -1280.png, 가로 넘침 0, 게시물 새 창, '오늘 하루 보지 않기' 키 …:next.
- 2026-11-23 총괄: C10 NEXT MATCH 팝업(D-102) 운영 적용. 검토(인스타 동기화 / DB / 사이트 3영역, 찾은 것마다 반박 검증): 확인 2건 — ① 포스터 없는 경기가 NEXT 판단에서 빠짐(경기 날 막기·가장 가까운 경기), ② D-102 적용 순서 문구(함수를 먼저 배포하면 기록이 아예 안 남고 재처리 안 됨) → 기능 1811ab2 반영. 기각 1건('| NEXT MATCH |' 같은 첫 줄 — 구단 실제 형식 아님). 반영 순서: 마이그레이션 next_match_poster(열 2, 제약 4, 트리거 함수·트리거, 실행 권한 postgres/service_role 만 확인) → instagram-sync v10(32d243a, index/embed/plan/korean 4파일 저장소와 바이트까지 같음, verify_jwt=false; 배포 뒤 15분 실행 모두 ok, 2R 경기결과 글 DgERLMmpv4W 처리 — 구단뉴스 + FULL TIME 포스터 링크 + 포스팅) → 사이트 1811ab2(test 454 통과 / 0 실패 / 1 건너뜀, eslint 0, typegen + tsc, next build) 운영 배포 dpl_AHs7fiVvdAFTKhp5hEsdaFqkJAtb. 운영 확인(Supabase 그림 막고, 390 / 1280): 지금·11-15·11-21·12-01 시각 모두 팝업 없음(지금 운영에 보일 포스터 없음), 오류·가로 넘침 0. 브라우저 안에서만 운영 HTML 에 가짜 NEXT 포스터를 끼워(DB 변경 없음) 판정 확인 12/12 통과 — 4R NEXT: 12-01, 12-04 23:59 뜸 / 12-05 경기 날 안 뜸; 5R 에만 NEXT(4R 포스터 없음): 12-01, 12-05 20:00 안 뜸 / 12-06 뜸. 대화 상자 'NEXT MATCH 포스터', 게시물 링크 새 창.
- 2026-12-01 총괄: 구단 유튜브 롱폼 동기화(club-video-sync, D-101) 주기 3시간 → 1시간 (소유자 "1시간 간격으로 바꿔줘"). 마이그레이션 club_video_sync_cron_hourly — cron.schedule 같은 이름으로 '47 * * * *'(매시 47분, 다른 예약 분과 겹치지 않음), 같은 jobid 5, 명령 그대로, 예약 5개 그대로 확인. YouTube Data API 하루 최대 48 unit(한도 10,000). 배경: 11-27 EP.02 가 17:06 업로드, 다음 자동 실행 18:47 이라 수동 호출 1번으로 반영(구단영상 '유튜브 영상' 줄 EP.02 · EP.01, 1280 / 960 / 390 오류·넘침 0).
- 2026-12-07 총괄: D-106 출전 수 숨김을 피그마에도 반영 (소유자 "피그마 시안도 고쳐줘"). 02 Components: PlayerHero 132:816 기록 줄 '12경기 / 10골' → '10골', 출처 '출전/득점: …' → '득점: …'(데스크톱/휴대폰 기록 변형, 인스턴스는 덮어쓰기 없어 그대로 따라감), PlayerHero·PlayerCard 설명에 D-106 한 줄. 03 Screens — Site: 선수 목록 137:11897 / 137:12494 와 UX 209:2827 / 209:3039 의 PlayerCard '기록 줄' 끔(56개), 목록 아래 출처 줄 4개 숨김, 목록 프레임 이름 '(출전 줄 없음, D-106)'. 선수 기록 줄 안A 확정 5장(302:29939 / 29971 / 30006 / 30038 / 30073): 큰 줄 '10골' / '실점 18', 출처 줄 '선발/득점/경고/퇴장: …', 기록 없음 프레임은 '0경기' 숨김(안내 줄만), 프레임 이름에 '(D-106 출전 수 뺌 2026-12-07)', 설명 302:29928 에 한 줄. 기록 N2+N3 안1 확정(256:26148 / 26521 / 26894) 시즌별 표 '출전' 칸 숨김(시즌 칸이 넓어짐). 주석 6개(137:13546 / 13558 / 13568 / 13580, 141:15478 / 15480)에 D-106. 그대로 둔 것: 경기별 표 '출전' 칸(선발/교체/명단 없음 — 숫자가 아님, N3 만들 때 소유자 확인), 동명이인 비교 프레임 137:12278 / 137:12846(옛 결정 기록), [보관: 선택 안 됨] 안B / 안C / N2+N3 안2 / N4 안2, 주장단 프레임의 숨긴 줄, 연혁 'FK리그 출전'. 확인: 보이는 글자 중 출전 수 0(위 예외만), 캡처(안A PC 필드, 휴대폰 기록 없음, 선수 목록 PC, 기록 PC) 겹침·잘림 없음. 새 색/간격/글꼴 없음(글자만 바꾸고 숨김).
- 2026-12-07 총괄: D-107 선수 사진 꽉 채우기 (소유자 "틀이 사진이랑 사이즈가 달라서 생기는 블러 여백", "마음에 안들어" → "꽉 채우기 (추천)"). 02 Components: PlayerCard 118:654(사진 있는 변형 6), PlayerHero 132:816(4), StaffCard 145:881(3) 의 사진 칸 13개 — '사진' 이미지 채우기 FIT → FILL, '흐림 배경' 숨김, 칸 이름 '사진 (FitImage cover 3:4)'. 03 Screens — Site: 인스턴스는 사진마다 채우기를 덮어써서 하나씩 FILL(PlayerCard 120칸 중 사진 없는 변형 2칸 빼고 118, PlayerHero 4, StaffCard 4 = 126), 주장단 표식 시안 252:26194 의 21칸(이미 FILL, 흐림 배경 숨김), 선수 기록 줄 시안 302:29926 의 15칸(확정 안A 5 + 보관 안B/안C 10, FIT → FILL). 그대로 둔 것(D-050): NewsCard 138 / NewsBanner 6 / PostingCard 52 인스턴스, 기사 상세·구단소개 사진(148:15483), 롱폼 줄 시안, 경기 상세 시안. 04 Admin, 05 Posters 에는 사진 칸 없음. 확인 캡처: 홈 선수단 PlayersPreview 121:4410, 선수 상세 PlayerHero 137:13088 — 사진이 칸을 꽉 채우고 흐린 여백 없음. 새 색/간격/글꼴 없음.
- 2026-12-10 총괄: D-110 관리자 '인사이트' (소유자 "구현(디자인)은 피그마로" → "동시에 진행 (추천)"). 04 Screens — Admin 에 새 섹션 335:2 '관리자 인사이트 (시안, 예시 숫자)' (기존 164:2 는 그대로): PC 336:2, 휴대폰 338:179, 토큰 없음 휴대폰 339:356 / PC 339:445, 오류 예시 339:413, 30일 비교 없음 354:484, 오늘 시간별 354:808, 칸 오류/기록 없음 355:510. 섹션 안 부품 335:3 요약 칸, 335:7 순위 줄, 350:415 숫자를 읽을 때, 355:508 오류 문구. 사이드바는 관리자 대시보드 165:4 복제(메뉴 = admin-nav.ts). 코드(249f5d1)와 문구/순서/상태를 맞춤, 숫자는 예시. 모든 색/간격 변수, 글은 kfa/ 스타일, 중간점 없음, 새 색/글꼴 없음.
