// 관리자 › 인사이트 (D-110) — Vercel Web Analytics 조회에 쓰는 고정값. 비밀값이 아니다.
// 토큰 값은 Vercel 환경변수(서버 전용)에만 있고, 읽는 곳은 src/lib/admin/insights-api.ts 한 곳이다.

/** 토큰을 넣는 환경변수 이름 — 소유자가 Vercel 프로젝트 설정에 직접 넣는다 (NEXT_PUBLIC_ 아님) */
export const INSIGHTS_TOKEN_ENV = "VERCEL_INSIGHTS_TOKEN";

/** Vercel 팀·프로젝트 (D-108 에 적은 값) */
export const VERCEL_TEAM_ID = "team_49fm6QfQtXE93Whc9Qv06AWe";
export const VERCEL_TEAM_NAME = "motmot_resort";
export const VERCEL_PROJECT_ID = "prj_hieAzlpeatqXd6DmPIhD1L4gU8Fa";
export const VERCEL_PROJECT_NAME = "eunpyeong-denforce";

/** Web Analytics 조회 API (읽기만) — 뒤에 /aggregate 를 붙인다 */
export const VERCEL_ANALYTICS_API = "https://api.vercel.com/v1/query/web-analytics/visits";

/** 관리자 화면의 'Vercel에서 자세히 보기', 설정 안내 링크 */
export const VERCEL_ANALYTICS_DASHBOARD_URL = "https://vercel.com/motmot4384/eunpyeong-denforce/analytics";
export const VERCEL_TOKENS_URL = "https://vercel.com/account/tokens";
export const VERCEL_ENV_SETTINGS_URL = "https://vercel.com/motmot4384/eunpyeong-denforce/settings/environment-variables";

/** 방문 통계를 모으기 시작한 날 (한국 시간, D-108 운영 배포일 — 그날 밤 23시께부터) — 날짜별 막대는 이날부터 */
export const INSIGHTS_START_DATE = "2026-12-10";

/** 하루 내내 모은 첫날 (한국 시간) — 비교할 이전 기간이 이날보다 앞이면 비교하지 않는다 */
export const INSIGHTS_COMPARE_START_DATE = "2026-12-11";
