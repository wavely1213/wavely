# SUPABASE_SETUP.md — 관리자 기능 켜기 (처음 1회)

> 관리자 대시보드(`/admin`)는 Supabase(DB·로그인·이미지 저장소)가 연결돼야 동작한다.
> 연결 전에는 홈페이지가 `src/data` 의 자리표시 데이터로 그대로 보이고, `/admin/login` 은 "연결되지 않음" 안내만 보인다.
> 아래 순서대로 한 번만 하면 된다. 비밀값(키)은 문서·코드·채팅에 붙여넣지 말고 Vercel 환경변수에만 넣는다.

## 1. 프로젝트 만들기
1. https://supabase.com 로그인 → **New project**
2. 이름 예: `eunpyeong-denforce`, 지역 **Northeast Asia (Seoul)**, DB 비밀번호는 비밀번호 관리자에 저장
3. 무료(Free) 플랜으로 충분 (DB 500MB · 저장소 1GB)

## 2. 테이블·권한 만들기 (SQL 순서대로 실행)
대시보드 왼쪽 **SQL Editor** → New query 에 아래 파일 내용을 **순서대로** 붙여넣고 Run.
1. `supabase/migrations/20261015000000_init.sql` — 테이블, 접근 권한(RLS), 이미지 버킷 `media`
2. `supabase/migrations/20261015120000_news_images.sql` — 구단소식 상세 사진 여러 장 칸 (D-017)
3. `supabase/migrations/20261016000000_standings_season.sql` — 리그순위 시즌 칸 (D-020)
4. `supabase/migrations/20261016120000_postings.sql` — 포스팅(바깥 글 모음) 테이블 (D-022)
   - `20261016130000_news_images_max20.sql` — 구단소식 사진 상한 20장 (D-031)
   - `20261016140000_postings_league.sql` — 포스팅 분류 'FK리그' (D-032)
   - `20261016150000_news_video_featured.sql` — 구단소식 영상 주소·메인 배너 고정 칸 (D-035)
   - `20261016160000_club_og_images.sql` — 링크 미리보기 이미지 칸 (사이트용·관리자용, D-037)
   - `20261016170000_club_og_text.sql` — 링크 미리보기 제목·설명 칸 (D-038)
   - `20261016180000_national_team_alumni.sql` — 배출 풋살 국가대표 표 (D-043, 지금 11명 포함)
   - `20261016190000_site_content.sql` — 홈페이지 내용(총괄 관리자) 표 site_content·content_items (D-046, 메인 바로가기 5개 포함)
   - `20261017090000_footer_links.sql` — 푸터 맨 아래 링크 목록 기본값 '개인정보처리방침' (D-048). 지금은 개인정보처리방침 페이지를 꺼 두었으니(D-055) 새 프로젝트에서는 적용 후 관리자 › 홈페이지 내용 › 공통에서 그 링크를 지운다
   - `20261017150000_club_emblem_content.sql` — 구단소개 팀 조직/지역 활동 카드, 엠블럼 팀 색상, 유니폼 사진 목록 기본값 (D-049, 코드보다 먼저)
   - `20261018100000_match_videos_scorers.sql` — 경기 하이라이트/다시보기 영상 주소·우리 팀 득점자 칸 (D-053, 코드보다 먼저)
5. `supabase/seed.sql` — 지금 홈페이지와 같은 초기 데이터 (선수·경기는 자리표시이므로 나중에 관리자 화면에서 교체)

6. (실데이터) `supabase/data/2025-26_kfl.sql` — 한국풋살연맹 자료 + 26-27 선수단 변동으로 선수·스태프·경기·순위·연혁·연락처를 교체 (D-010)
7. (실데이터) `supabase/data/2026-27_club_news.sql` — 구단 인스타그램 공지를 옮긴 구단소식 5건 (추가만 하므로 1번만 실행)
8. (실데이터) `supabase/data/2026-27_denforce_news.sql` — 덴포스 공식 홈페이지 자료를 옮긴 구단소식 2건 (D-018, 추가만 하므로 1번만 실행 · 사진은 관리자 화면에서)
9. (실데이터) `supabase/data/2026-27_fk1_standings.sql` — 2026-27 FK1 참가 6팀 0점 순위 (D-020·D-030, 이 시즌 행만 지우고 다시 넣음)
10. (실데이터) `supabase/data/2026-10_postings.sql` — 2026-10-16 수집한 포스팅 (D-022, 같은 원문 주소는 건너뜀 · 대표 사진은 운영 프로젝트 Storage 주소 · 끝에서 연맹 유튜브를 FK리그로 — D-032)
11. (실데이터) `supabase/data/2026-10-18_match_videos.sql` — 종료 경기 16건 영상 주소 + 14건 득점자 (D-053, 위 마이그레이션 뒤 1번만 — 다시 실행하면 관리자에서 고친 값을 덮어씀)

> 6·7·8 은 관리자 화면에서 고친 내용을 덮어쓰거나 중복을 만들므로 새 프로젝트에서 처음 1번만 실행한다.

> CLI 를 쓴다면: `npx supabase link --project-ref <ref>` 후 `npx supabase db push`, seed 는 SQL Editor 로.

## 3. 로그인 설정
**Authentication → Sign In / Providers**
- **Email** 켜기, **Allow new users to sign up** 은 **끄기** (관리자 계정은 직접 만든다)
- **Confirm email** 켜기 (기본값)

**Authentication → URL Configuration**
- Site URL: 실제 홈페이지 주소 (예: `https://<도메인>`)

## 4. 관리자 계정 만들기
1. **Authentication → Users → Add user → Create new user**
   - 이메일·비밀번호 입력, **Auto Confirm User** 체크 (사이트에 비밀번호 정하기 화면이 없어 초대 메일 방식은 쓰지 않는다)
2. 허용 목록 + 등급 (D-057):
   - 최고 관리자가 있으면: 관리자 화면 **설정 › 관리자 계정 › + 계정 추가** 에서 이메일과 등급(최고 관리자/관리자/미디어), 미디어 권한을 고른다. 등급 변경/삭제도 여기서.
   - 처음 한 명(최고 관리자)은 **SQL Editor** 에서 (이메일은 소문자로):
     ```sql
     insert into public.admins (email, role) values ('관리자이메일@example.com', 'owner');
     ```
3. 관리 화면에서 빼면 바로 못 들어온다. 로그인 계정(Auth 사용자)은 따로 남으므로 필요하면 Authentication → Users 에서 지운다.

> 권한 판단은 DB 함수: `public.admin_role()`(로그인 + 이메일 인증 완료 + `admins` 목록의 등급) 위에 `is_admin()`(최고 관리자/관리자), `is_owner()`, `is_media()`, `is_staff()`(셋 다), `media_can(권한)`. 등급이 없으면 읽기만 가능하다.

## 5. 홈페이지에 연결 (Vercel 환경변수)
**Project Settings → API Keys** 에서 두 값을 복사한다.

| 변수 | 값 | 비고 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | Project Settings → Data API 의 URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | **Publishable key** (공개용). `service_role`/secret 키는 절대 넣지 않는다 |

Vercel → 이 사이트 프로젝트 → Settings → Environment Variables 에 Production·Preview 모두 추가 → **Redeploy**.
(`NEXT_PUBLIC_` 값은 빌드 때 고정되므로 값을 바꾸면 반드시 다시 배포)

로컬 개발: 프로젝트 폴더에 `.env.local` 을 만들고 같은 두 줄을 넣는다 (`.env*` 는 git 에 올라가지 않음).

## 6. 확인
1. `https://<도메인>/admin/login` 에서 4번 계정으로 로그인 → 대시보드가 보이면 성공
2. 스폰서 하나를 추가하고 홈페이지 `/sponsors` 에 바로 보이는지 확인 → 삭제

## 운영 메모
- 사이트 캐시 바로 갱신 (D-105, A안): 공개 표가 바뀌면 트리거가 `site_revalidate_queue` 에 태그를 쌓고, 1분마다 `site-revalidate` 예약이 사이트 `POST /api/revalidate` 로 한 번 보낸다. **2026-12-07 켜짐** (마이그레이션 20261207021102 + 아래 1~5 완료). Vault 값을 지우면 보내지 않고 큐만 비운다. 비밀값을 바꿀 때도 같은 순서(Vault 값과 Vercel 값을 같게, 다시 배포). **켜는 순서** (비밀값은 채팅·문서·커밋에 남기지 않는다):
  1. (소유자) Supabase SQL Editor: `select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'site_revalidate_secret');` 그다음 `select decrypted_secret from vault.decrypted_secrets where name = 'site_revalidate_secret';` → 64자 값을 복사(채팅·문서에 붙이지 않는다).
  2. (소유자) Vercel → eunpyeong-denforce → Settings → Environment Variables 에 `SITE_REVALIDATE_SECRET` = 그 값 (Production 만, **Sensitive**, `NEXT_PUBLIC_` 아님).
  3. (총괄) 같은 커밋으로 다시 배포 → `curl -s -o /dev/null -w '%{http_code}' -X POST https://eunpyeong-fs.com/api/revalidate` → 401 (설정 전이면 503).
  4. (총괄) `select vault.create_secret('https://eunpyeong-fs.com/api/revalidate', 'site_revalidate_url');` — 주소는 비밀이 아니다. 이때부터 1분마다 보낸다.
  5. 확인: 아무 표나 바꾼 뒤 1~2분 안에 `select status_code, content from net._http_response order by created desc limit 3;` → 200 `{"ok":true,"tags":[...]}`.
  ```sql
  select cron.unschedule('site-revalidate');                      -- 멈추기 (큐는 쌓이기만 — 다시 켜면 한 번에 보냄)
  select * from public.site_revalidate_queue;                     -- 보내기 전 태그
  select public.flush_site_revalidate();                          -- 지금 바로 보내기 (보낸 태그 수)
  ```
- 인스타그램 자동 반영 (D-065): 15분마다 `instagram-sync` 서버 함수가 돈다. 상태는 관리자 › 인스타 자동 반영.
  ```sql
  select cron.unschedule('instagram-sync');            -- 멈추기
  select jobname, schedule, active from cron.job;      -- 예약 보기
  select status, start_time from cron.job_run_details order by start_time desc limit 5;  -- 최근 실행
  ```
  다시 켜기는 마이그레이션 `20261023110000_instagram_sync_cron.sql` 의 `cron.schedule(...)` 을 다시 실행. 함수 코드를 고치면 supabase/functions/instagram-sync 4개 파일을 다시 배포(JWT 확인 끔 — config.toml).
- 매치데이 포스터 자동 연결 (D-096): `matchday-poster-sync` 가 15분마다 불린다(경기 날만 매번, 다른 날 3시간마다 드라이브를 읽음). 드라이브 키는 함수 비밀값 `GOOGLE_DRIVE_API_KEY`(드라이브 자료함과 같음). 상태는 관리자 › 설정 '매치데이 포스터 폴더'.
  ```sql
  select cron.unschedule('matchday-poster-sync');                -- 멈추기 (넣은 포스터는 남는다)
  select * from public.matchday_poster_sync_state;                -- 마지막 실행/상태
  ```
  다시 켜기는 `20261114160000_matchday_poster_sync_cron.sql` 의 `cron.schedule(...)` 을 다시 실행.
- 연맹 기록 수집 (D-082): `kfl-sync` 서버 함수가 30분마다 돈다(예약 실행은 C6 마이그레이션). 상태는 관리자 › 연맹 기록 수집(C4).
  ```sql
  select cron.unschedule('kfl-sync');                  -- 멈추기 (반영된 데이터는 남는다)
  select * from cron.job where jobname = 'kfl-sync';    -- 예약 보기
  ```
  다시 켜기는 C6 cron 마이그레이션의 `cron.schedule(...)` 을 다시 실행. 함수 코드를 고치면 supabase/functions/kfl-sync 파일을 다시 배포(JWT 확인 끔 — config.toml).
- 저장 즉시 홈페이지에 반영된다. 서버가 여러 대로 나뉘어 있어도 늦어도 1분 안에 반영 (캐시 수명 `minutes`).
- 이미지는 5MB 이하 JPG·PNG·WEBP·GIF. 교체·삭제하면 저장소의 옛 파일도 지운다.
- 비밀번호 분실: 사이트에는 아직 비밀번호 재설정 화면이 없다 (KNOWN_ISSUES I-009). **사용자를 지우지 말고 비밀번호만 바꾼다** — 글/사진의 주인은 로그인 계정 ID 라(I-042) 지우고 다시 만들면 ID 가 바뀌어 옛 글/사진과 끊긴다. SQL Editor 에서:
  ```sql
  update auth.users set encrypted_password = extensions.crypt('새 비밀번호', extensions.gen_salt('bf')) where email = '관리자이메일@example.com';
  ```
  어쩔 수 없이 다시 만들었다면 옛 ID 를 새 ID 로 잇는다 (Authentication → Users 에서 두 ID 확인):
  ```sql
  update public.news_posts set created_by = '<새 ID>' where created_by = '<옛 ID>';
  update public.postings set created_by = '<새 ID>' where created_by = '<옛 ID>';
  update storage.objects set owner_id = '<새 ID>' where owner_id = '<옛 ID>';
  ```
- 백업: Free 플랜은 자동 백업이 없다. 중요 시점에 Database → Backups 또는 `pg_dump` 로 보관 (KNOWN_ISSUES 참고).
