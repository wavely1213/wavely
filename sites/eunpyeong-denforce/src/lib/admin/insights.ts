// 관리자 › 인사이트 (D-110) — Vercel Web Analytics 응답을 화면용으로 정리하는 순수 함수 (테스트: tests/insights.test.ts).
// 토큰·fetch 는 insights-api.ts(server-only) 에만 있다. 여기는 기간 계산, 조회 주소, 응답 읽기, 이름표, 비율, 숫자 표기.
import { INSIGHTS_COMPARE_START_DATE, INSIGHTS_START_DATE, VERCEL_ANALYTICS_API, VERCEL_PROJECT_ID, VERCEL_TEAM_ID } from "../../config/insights.ts";
import { NEWS_CATEGORY_LABEL } from "../../data/news.ts";

// ── 기간 ─────────────────────────────────────────

export const INSIGHTS_RANGES = [
  { key: "today", label: "오늘", days: 1 },
  { key: "7d", label: "7일", days: 7 },
  { key: "30d", label: "30일", days: 30 },
] as const;

export type InsightsRangeKey = (typeof INSIGHTS_RANGES)[number]["key"];

export const DEFAULT_INSIGHTS_RANGE: InsightsRangeKey = "7d";

/** ?range= 값 — 목록에 없는 값·여러 값은 기본(7일) */
export function parseInsightsRange(raw: string | string[] | undefined): InsightsRangeKey {
  return INSIGHTS_RANGES.find((r) => r.key === raw)?.key ?? DEFAULT_INSIGHTS_RANGE;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** 한국 시간 = UTC+9 (서머타임 없음). 시 단위로 딱 맞아 UTC 시간 칸 = 한국 시간 칸 */
const KST_OFFSET_MS = 9 * HOUR_MS;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 이 순간의 한국 날짜 YYYY-MM-DD */
export function kstDateOf(ms: number): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 한국 날짜 0시의 UTC 시각(ms) */
export function kstDayStart(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`) - KST_OFFSET_MS;
}

/** 한국 날짜에 며칠 더하기/빼기 */
export function addKstDays(date: string, days: number): string {
  return kstDateOf(kstDayStart(date) + days * DAY_MS);
}

/** API 에 보내는 기간 (ISO). until 은 그 시각을 포함한다 — API 가 그 시간의 끝까지 센다 */
export type InsightsWindow = { since: string; until: string };

export type InsightsPeriod = {
  range: InsightsRangeKey;
  days: number;
  /** 첫날·마지막 날(오늘), 한국 날짜 */
  firstDay: string;
  lastDay: string;
  current: InsightsWindow;
  /**
   * 비교용 두 기간 — 이번 기간과 바로 앞 같은 길이 기간을 둘 다 지난 정각까지(끝난 시간만).
   * 지금 시간은 아직 채워지는 중인데 API 는 끝을 그 시간의 끝으로 맞추므로, 그대로 비교하면 이번 쪽이 늘 적게 나온다.
   * 끝난 시간이 없으면(오늘 0시대) null
   */
  compare: { current: InsightsWindow; previous: InsightsWindow } | null;
  /** 이전 기간이 하루 내내 모은 첫날(compareStartDate) 이후인가 — 아니면 비교하지 않는다 */
  comparable: boolean;
  startDate: string;
  compareStartDate: string;
};

function windowOf(sinceMs: number, untilMs: number): InsightsWindow {
  return { since: new Date(sinceMs).toISOString(), until: new Date(untilMs).toISOString() };
}

/**
 * 한국 시간 기준 기간. 오늘 = 0시부터 지금 시간의 끝까지, 7일·30일 = 오늘을 포함한 N일.
 * 끝을 '지금 시간의 끝(…:59:59.999)'으로 둬 한 시간 안에서는 같은 조회(같은 캐시)가 되게 한다.
 * API 는 시간 차원이 없는 집계를 시 단위로 맞추므로 한국 날짜 경계(전날 15:00Z)가 그대로 지켜진다.
 */
export function insightsPeriod(
  range: InsightsRangeKey,
  nowMs: number,
  startDate: string = INSIGHTS_START_DATE,
  compareStartDate: string = INSIGHTS_COMPARE_START_DATE,
): InsightsPeriod {
  const days = INSIGHTS_RANGES.find((r) => r.key === range)?.days ?? 7;
  const lastDay = kstDateOf(nowMs);
  const firstDay = addKstDays(lastDay, -(days - 1));
  const sinceMs = kstDayStart(firstDay);
  const hourStartMs = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
  const untilMs = hourStartMs + HOUR_MS - 1;
  /** 지난 정각 직전 — 끝난 시간의 끝 */
  const doneUntilMs = hourStartMs - 1;
  const shift = days * DAY_MS;
  return {
    range,
    days,
    firstDay,
    lastDay,
    current: windowOf(sinceMs, untilMs),
    compare: doneUntilMs > sinceMs ? { current: windowOf(sinceMs, doneUntilMs), previous: windowOf(sinceMs - shift, doneUntilMs - shift) } : null,
    comparable: sinceMs - shift >= kstDayStart(compareStartDate),
    startDate,
    compareStartDate,
  };
}

export type TrendDay = { date: string; window: InsightsWindow | null };

/** 날짜별 칸 — 하루씩 따로 조회(방문자를 그날 기준으로 정확히). 모으기 전 날은 조회하지 않는다(window null) */
export function trendDays(period: InsightsPeriod): TrendDay[] {
  const startMs = kstDayStart(period.startDate);
  const lastUntil = Date.parse(period.current.until);
  return Array.from({ length: period.days }, (_, i) => {
    const date = addKstDays(period.firstDay, i);
    const since = kstDayStart(date);
    const until = date === period.lastDay ? lastUntil : since + DAY_MS - 1;
    return { date, window: since < startMs ? null : windowOf(since, until) };
  });
}

/** 막대 하나 — 값이 null 이면 모으기 전 */
export type TrendPoint = { key: string; label: string; tick: string; visitors: number | null; pageviews: number | null };

/** 12월 10일 (목) */
export function kstDayLabel(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00.000Z`).getUTCDay()];
  return `${m}월 ${d}일 (${weekday})`;
}

/** 축 글자 12/10 */
export function kstDayTick(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}`;
}

/** 날짜별 결과(하루 합계 또는 null) → 막대 */
export function dailyPoints(days: TrendDay[], totals: Array<InsightsTotals | null>): TrendPoint[] {
  return days.map((d, i) => {
    const t = d.window ? (totals[i] ?? { visitors: 0, pageviews: 0 }) : null;
    return { key: d.date, label: kstDayLabel(d.date), tick: kstDayTick(d.date), visitors: t?.visitors ?? null, pageviews: t?.pageviews ?? null };
  });
}

/** 오늘 시간별(by=hour) 줄 → 0시부터 지금 시간까지 빈 시간은 0 */
export function hourlyPoints(rows: InsightsRow[], period: InsightsPeriod): TrendPoint[] {
  const sinceMs = Date.parse(period.current.since);
  const hours = Math.floor((Date.parse(period.current.until) - sinceMs) / HOUR_MS) + 1;
  const sums = Array.from({ length: hours }, () => ({ visitors: 0, pageviews: 0 }));
  for (const r of rows) {
    const at = Date.parse(r.value);
    const i = (at - sinceMs) / HOUR_MS;
    if (!Number.isInteger(i) || i < 0 || i >= hours) continue;
    sums[i].visitors += r.visitors;
    sums[i].pageviews += r.pageviews;
  }
  return sums.map((s, h) => ({ key: String(h), label: `${h}시`, tick: `${h}시`, visitors: s.visitors, pageviews: s.pageviews }));
}

/** 축에 글자를 붙일 칸 — 7개 이하면 전부, 시간별은 6시간마다, 날짜별은 오늘부터 7일마다 */
export function isTick(index: number, count: number, hourly: boolean): boolean {
  if (count <= 7) return true;
  if (hourly) return index % 6 === 0;
  return (count - 1 - index) % 7 === 0;
}

/** 기간 설명 — "2026-12-04 ~ 2026-12-10 (오늘은 지금까지)" */
export function periodText(period: InsightsPeriod): string {
  if (period.days === 1) return `${period.lastDay} 0시부터 지금까지`;
  return `${period.firstDay} ~ ${period.lastDay} (오늘은 지금까지)`;
}

/** 비교 기간 이름 — 타일의 '직전 7일 8명' */
export function previousLabel(period: InsightsPeriod): string {
  return period.days === 1 ? "어제 같은 시간" : `직전 ${period.days}일`;
}

/** 기간 줄의 비교 설명 — "어제 같은 시간(0시~14시, 지금 시간은 빼고)". 비교용 기간이 없으면 빈 글 */
export function compareText(period: InsightsPeriod): string {
  if (!period.compare) return "";
  if (period.days === 1) {
    const hour = Math.round((Date.parse(period.compare.current.until) + 1 - Date.parse(period.compare.current.since)) / HOUR_MS);
    return `${previousLabel(period)}(0시~${hour}시, 지금 시간은 빼고)`;
  }
  return `${previousLabel(period)}(지금 시간은 빼고)`;
}

// ── 조회 주소·응답 ─────────────────────────────────

/** 이 화면이 쓰는 by 값 — 한 번에 하나만 보낸다 (여러 개 보내는 형식은 확인 전, D-110) */
export type InsightsDimension = "environment" | "route" | "referrerHostname" | "deviceType" | "country" | "hour";

/** GET …/aggregate 주소. 토큰은 주소에 넣지 않는다(헤더로만) */
export function aggregateUrl(by: InsightsDimension, window: InsightsWindow, limit?: number): string {
  const params = new URLSearchParams({ projectId: VERCEL_PROJECT_ID, teamId: VERCEL_TEAM_ID, by, since: window.since, until: window.until });
  if (limit) params.set("limit", String(limit));
  return `${VERCEL_ANALYTICS_API}/aggregate?${params}`;
}

/** 응답 줄 — value 는 그 차원의 값(시간이면 timestamp) */
export type InsightsRow = { value: string; visitors: number; pageviews: number };
export type InsightsTotals = { visitors: number; pageviews: number };

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function countOf(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * 응답 본문 → 줄 목록. 본문은 { version, query, data: [...] } (MCP 로 본 응답은 { result: { … } } 로 한 겹 더).
 * 모르는 칸은 무시하고, 숫자가 없거나 이상하면 0. data 가 배열이 아니면 null (모양이 바뀐 것 — 화면은 '불러오지 못함').
 */
export function parseAggregate(body: unknown, by: InsightsDimension): InsightsRow[] | null {
  const root = isRecord(body) && isRecord(body.result) && !("data" in body) ? body.result : body;
  if (!isRecord(root) || !Array.isArray(root.data)) return null;
  const key = by === "hour" ? "timestamp" : by;
  return root.data.filter(isRecord).map((item) => {
    const raw = item[key];
    return { value: typeof raw === "string" || typeof raw === "number" ? String(raw) : "", visitors: countOf(item.visitors), pageviews: countOf(item.pageviews) };
  });
}

/** 기간 합계 (by=environment 줄의 합 — 기본 조회는 운영(production)만 돌려준다). 줄이 없으면 0 */
export function totalsOf(rows: InsightsRow[]): InsightsTotals {
  return rows.reduce((t, r) => ({ visitors: t.visitors + r.visitors, pageviews: t.pageviews + r.pageviews }), { visitors: 0, pageviews: 0 });
}

/** 오류 본문 { error: { code } } 의 code 만 — 문구·본문은 화면/로그에 쓰지 않는다 */
export function errorCodeOf(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.error)) return null;
  return typeof body.error.code === "string" ? body.error.code : null;
}

// ── 실패 ─────────────────────────────────────────

export type InsightsFailure = "not-configured" | "unauthorized" | "disabled" | "unavailable" | "failed";

/** 응답 상태 → 실패 종류. 401/403 토큰, 402·'꺼짐' 코드는 Web Analytics 꺼짐(확인 전 추정), 429·5xx 는 잠시 후 */
export function failureFromResponse(status: number, code: string | null): InsightsFailure {
  if (/not[_-]?enabled|disabled/i.test(code ?? "") || status === 402) return "disabled";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 429 || status >= 500) return "unavailable";
  return "failed";
}

/** 화면에 보이는 문구 — 토큰 값·응답 본문은 넣지 않는다 */
export const INSIGHTS_FAILURE_MESSAGE: Record<InsightsFailure, string> = {
  "not-configured": "Vercel 토큰이 아직 없습니다.",
  unauthorized: "토큰이 맞지 않거나 만료됐습니다. Vercel 에서 새 토큰을 만들어 환경변수를 바꾼 뒤 다시 배포해야 반영됩니다.",
  disabled: "Vercel 에서 Web Analytics 가 꺼져 있습니다.",
  unavailable: "방문자 통계를 지금 불러오지 못했습니다. 잠시 후 다시 열어 주세요.",
  failed: "방문자 통계를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.",
};

/** 이 실패면 다른 칸도 똑같이 실패한다 — 화면에 한 번만 알린다 */
export function isBlockingFailure(reason: InsightsFailure): boolean {
  return reason === "not-configured" || reason === "unauthorized" || reason === "disabled";
}

/** 여러 조회 중 먼저 알릴 실패 (토큰 > 꺼짐 > 잠시 후 > 기타) */
export function firstFailure(reasons: InsightsFailure[]): InsightsFailure | null {
  const order: InsightsFailure[] = ["not-configured", "unauthorized", "disabled", "unavailable", "failed"];
  return order.find((r) => reasons.includes(r)) ?? null;
}

// ── 이름표 ────────────────────────────────────────

/** API 가 limit 밖의 줄을 묶어 주는 이름 */
const OTHERS = "Others";
export const OTHERS_LABEL = "기타";

export type RowLabel = { label: string; sub: string | null };

const ROUTE_LABEL: Record<string, string> = {
  "/": "메인",
  "/club": "구단소개",
  "/club/history": "연혁",
  "/club/emblem": "엠블럼/유니폼",
  "/club/location": "오시는 길",
  "/news": "구단소식",
  "/news/posting": "포스팅",
  "/news/[category]": "구단소식 분류별 목록",
  "/news/[category]/[id]": "구단소식 글",
  // 구단뉴스(분류 값 news)는 @vercel/analytics 가 주소의 첫 '/news' 를 분류 칸으로 바꿔 보낸다 (/news/news/x → /[category]/news/[id])
  "/[category]/news": "구단소식 분류별 목록",
  "/[category]/news/[id]": "구단소식 글",
  "/team/players": "선수",
  "/team/players/[slug]": "선수 상세",
  "/team/staff": "코칭스태프",
  "/team/youth": "유스",
  "/match/schedule": "경기일정",
  "/match/results": "경기결과",
  "/match/standings": "리그순위",
  "/match/standings/[season]": "지난 시즌 순위",
  "/sponsors": "스폰서",
  "/contact": "문의",
  "/sitemap": "사이트맵",
  "/privacy": "개인정보처리방침",
};

/** 실제 주소로 올 때(라우트 묶음이 아닌) 동적 페이지 */
const ROUTE_PATTERNS: Array<[RegExp, string]> = [
  [/^\/news\/(notice|news|photo|video)\/[^/]+$/, "구단소식 글"],
  [/^\/team\/players\/[^/]+$/, "선수 상세"],
  [/^\/match\/standings\/[^/]+$/, "지난 시즌 순위"],
];

/** 페이지(라우트) → 한국어 이름. 모르는 주소는 주소 그대로. 아래 회색 글은 실제 주소일 때만([slug] 같은 표기는 보이지 않는다) */
export function routeLabel(route: string): RowLabel {
  if (route === OTHERS) return { label: OTHERS_LABEL, sub: null };
  const path = route.split(/[?#]/)[0].replace(/(.)\/+$/, "$1");
  if (!path) return { label: "알 수 없음", sub: null };
  const category = /^\/news\/([a-z]+)$/.exec(path)?.[1];
  const label =
    ROUTE_LABEL[path] ??
    (category && category in NEWS_CATEGORY_LABEL ? NEWS_CATEGORY_LABEL[category as keyof typeof NEWS_CATEGORY_LABEL] : undefined) ??
    ROUTE_PATTERNS.find(([re]) => re.test(path))?.[1];
  // 메인("/")은 주소를 따로 적지 않는다 — "/ / 방문자 3명"처럼 구분 기호와 겹쳐 보임
  return label ? { label, sub: path.includes("[") || path === "/" ? null : path } : { label: path, sub: null };
}

/** 우리 사이트 주소 — 사이트 안에서 옮겨 다닌 것 */
const OWN_HOSTS = ["eunpyeong-fs.com", "eunpyeong-denforce.vercel.app"];

/** 이 주소(또는 그 하위 주소)인가 */
function isHostOf(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

const REFERRER_GROUPS: Array<[(host: string) => boolean, string]> = [
  [(h) => isHostOf(h, "instagram.com"), "인스타그램"],
  [(h) => isHostOf(h, "naver.com") || h === "naver.me", "네이버"],
  [(h) => /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h) || h.startsWith("com.google.android."), "구글"],
  [(h) => isHostOf(h, "daum.net"), "다음"],
  [(h) => isHostOf(h, "youtube.com") || h === "youtu.be", "유튜브"],
  [(h) => isHostOf(h, "facebook.com"), "페이스북"],
  [(h) => h.includes("kakao"), "카카오"],
];

/** 유입 사이트 주소 → 이름. 빈 값 = 직접 방문 */
export function referrerLabel(hostname: string): RowLabel {
  if (hostname === OTHERS) return { label: OTHERS_LABEL, sub: null };
  const host = hostname.trim().toLowerCase();
  if (!host) return { label: "직접 방문", sub: "주소 입력/즐겨찾기/앱" };
  if (OWN_HOSTS.some((d) => isHostOf(host, d))) return { label: "사이트 안 이동", sub: host };
  const group = REFERRER_GROUPS.find(([match]) => match(host))?.[1];
  return group ? { label: group, sub: host } : { label: host.replace(/^www\./, ""), sub: null };
}

const DEVICE_LABEL: Record<string, string> = { desktop: "PC", mobile: "휴대폰", tablet: "태블릿" };

export function deviceLabel(device: string): RowLabel {
  if (device === OTHERS) return { label: OTHERS_LABEL, sub: null };
  if (!device) return { label: "알 수 없음", sub: null };
  return { label: DEVICE_LABEL[device.toLowerCase()] ?? device, sub: null };
}

const COUNTRY_LABEL: Record<string, string> = {
  KR: "한국",
  US: "미국",
  JP: "일본",
  CN: "중국",
  TW: "대만",
  HK: "홍콩",
  VN: "베트남",
  TH: "태국",
  PH: "필리핀",
  SG: "싱가포르",
  MY: "말레이시아",
  ID: "인도네시아",
  IN: "인도",
  MN: "몽골",
  UZ: "우즈베키스탄",
  KZ: "카자흐스탄",
  RU: "러시아",
  AU: "호주",
  NZ: "뉴질랜드",
  CA: "캐나다",
  MX: "멕시코",
  BR: "브라질",
  GB: "영국",
  DE: "독일",
  FR: "프랑스",
  ES: "스페인",
  IT: "이탈리아",
  NL: "네덜란드",
};

/** 나라 코드(ISO 2자리) → 이름. 목록에 없으면 코드 그대로 */
export function countryLabel(code: string): RowLabel {
  if (code === OTHERS) return { label: OTHERS_LABEL, sub: null };
  const upper = code.trim().toUpperCase();
  if (!upper) return { label: "알 수 없음", sub: null };
  return { label: COUNTRY_LABEL[upper] ?? upper, sub: null };
}

// ── 묶기·비율 ─────────────────────────────────────

export type InsightsMetric = "visitors" | "pageviews";
export type LabeledRow = RowLabel & InsightsTotals & { isOther: boolean };

/**
 * 같은 이름끼리 합치고(예: m.naver.com + search.naver.com → 네이버) 많은 순으로. '기타'는 맨 끝.
 * 합친 줄의 방문자는 더한 값이다(한 사람이 두 곳에서 왔으면 두 번).
 */
export function groupRows(rows: InsightsRow[], labelOf: (value: string) => RowLabel, metric: InsightsMetric): LabeledRow[] {
  const byLabel = new Map<string, LabeledRow>();
  for (const r of rows) {
    const { label, sub } = labelOf(r.value);
    const prev = byLabel.get(label);
    if (prev) {
      prev.visitors += r.visitors;
      prev.pageviews += r.pageviews;
      if (prev.sub !== sub) prev.sub = null;
    } else {
      byLabel.set(label, { label, sub, visitors: r.visitors, pageviews: r.pageviews, isOther: label === OTHERS_LABEL });
    }
  }
  const other: InsightsMetric = metric === "visitors" ? "pageviews" : "visitors";
  return [...byLabel.values()]
    .filter((r) => r.visitors > 0 || r.pageviews > 0)
    .sort((a, b) => Number(a.isOther) - Number(b.isOther) || b[metric] - a[metric] || b[other] - a[other] || a.label.localeCompare(b.label, "ko"));
}

/** 정수 % — 합이 100 이 되게 (가장 큰 나머지 방식). 합이 0 이면 모두 0 */
export function sharePercents(values: number[]): number[] {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (Math.max(0, v) / total) * 100);
  const result = raw.map(Math.floor);
  let rest = 100 - result.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - result[i] })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (rest <= 0) break;
    result[i] += 1;
    rest -= 1;
  }
  return result;
}

// ── 숫자 ─────────────────────────────────────────

const NUMBER_FORMAT = new Intl.NumberFormat("ko-KR");

/** 1,234 */
export function formatCount(n: number): string {
  return NUMBER_FORMAT.format(Math.round(n));
}

/** 방문자당 페이지뷰 (소수 한 자리). 방문자가 0 이면 null */
export function perVisitor(totals: InsightsTotals): number | null {
  return totals.visitors > 0 ? Math.round((totals.pageviews / totals.visitors) * 10) / 10 : null;
}

export function formatPerVisitor(value: number | null): string {
  return value === null ? "-" : value.toFixed(1);
}

export type InsightsChange = { direction: "up" | "down" | "same"; percent: number | null };

/** 이전 기간 대비 — 이전이 0 이면 % 없이 '증가' */
export function changeOf(current: number, previous: number): InsightsChange {
  if (previous <= 0) return current > 0 ? { direction: "up", percent: null } : { direction: "same", percent: 0 };
  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent === 0) return { direction: "same", percent: 0 };
  return { direction: percent > 0 ? "up" : "down", percent: Math.abs(percent) };
}

/** ▲ 25% / ▼ 10% / ▲ 증가 / 변화 없음 */
export function changeText(change: InsightsChange): string {
  if (change.direction === "same") return "변화 없음";
  const arrow = change.direction === "up" ? "▲" : "▼";
  return change.percent === null ? `${arrow} 증가` : `${arrow} ${change.percent}%`;
}

/** 세로축 맨 위 눈금 — 1·2·5 단위로 올림. 0 이면 0 */
export function axisMax(max: number): number {
  if (max <= 0) return 0;
  const step = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 5, 10].map((m) => m * step).find((v) => v >= max) ?? 10 * step);
}

/** 여러 조회를 limit 개씩만 동시에 (Vercel 조회 한도 보호) — 결과 순서는 입력 순서 */
export async function mapWithLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return out;
}
