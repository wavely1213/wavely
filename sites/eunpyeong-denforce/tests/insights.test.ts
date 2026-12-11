// 관리자 '인사이트' (D-110) — 기간(한국 시간), 조회 주소, Vercel 응답 읽기, 이름표, 비율, 숫자, 메뉴, 토큰을 서버에만 두는지 — 실행: npm test
// Vercel 은 부르지 않는다. 응답 예시는 조사 때 본 실제 응답(읽기 전용 조회) 모양 그대로.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { computeRoute } from "@vercel/analytics";
import { ADMIN_NAV_GROUPS, navGroupsFor } from "../src/config/admin-nav.ts";
import { INSIGHTS_TOKEN_ENV, VERCEL_PROJECT_ID, VERCEL_TEAM_ID } from "../src/config/insights.ts";
import { NEWS_CATEGORY_LABEL } from "../src/data/news.ts";
import {
  aggregateUrl,
  axisMax,
  changeOf,
  changeText,
  compareText,
  countryLabel,
  dailyPoints,
  deviceLabel,
  errorCodeOf,
  failureFromResponse,
  firstFailure,
  formatCount,
  formatPerVisitor,
  groupRows,
  hourlyPoints,
  INSIGHTS_FAILURE_MESSAGE,
  insightsPeriod,
  isBlockingFailure,
  isTick,
  kstDateOf,
  kstDayLabel,
  mapWithLimit,
  parseAggregate,
  parseInsightsRange,
  periodText,
  perVisitor,
  previousLabel,
  referrerLabel,
  routeLabel,
  sharePercents,
  totalsOf,
  trendDays,
  type InsightsFailure,
} from "../src/lib/admin/insights.ts";

const at = (iso: string) => Date.parse(iso);

// ── 기간 ──

test("parseInsightsRange: 오늘/7일/30일만, 없거나 잘못되거나 여러 값이면 7일", () => {
  assert.equal(parseInsightsRange("today"), "today");
  assert.equal(parseInsightsRange("30d"), "30d");
  assert.equal(parseInsightsRange("7d"), "7d");
  assert.equal(parseInsightsRange(undefined), "7d");
  assert.equal(parseInsightsRange(""), "7d");
  assert.equal(parseInsightsRange("90d"), "7d");
  assert.equal(parseInsightsRange(["today", "30d"]), "7d");
});

test("insightsPeriod 7일: 한국 날짜 0시(전날 15:00Z)부터 지금 시간의 끝까지, 비교는 두 기간 모두 지난 정각까지", () => {
  const p = insightsPeriod("7d", at("2026-12-10T14:27:00Z"), "2026-11-01", "2026-11-01");
  assert.equal(p.firstDay, "2026-12-04");
  assert.equal(p.lastDay, "2026-12-10");
  assert.deepEqual(p.current, { since: "2026-12-03T15:00:00.000Z", until: "2026-12-10T14:59:59.999Z" });
  assert.deepEqual(p.compare, {
    current: { since: "2026-12-03T15:00:00.000Z", until: "2026-12-10T13:59:59.999Z" },
    previous: { since: "2026-11-26T15:00:00.000Z", until: "2026-12-03T13:59:59.999Z" },
  });
  assert.equal(p.comparable, true);
});

test("insightsPeriod: 하루 내내 모은 첫날(2026-12-11)보다 이전 기간이 앞이면 비교하지 않는다", () => {
  assert.equal(insightsPeriod("7d", at("2026-12-10T14:27:00Z")).comparable, false);
  assert.equal(insightsPeriod("today", at("2026-12-10T14:27:00Z")).comparable, false);
  // 12-11: 어제(12-10)는 밤 23시께부터만 모아 비교하지 않는다
  assert.equal(insightsPeriod("today", at("2026-12-11T01:00:00Z")).comparable, false);
  // 12-12: 어제(12-11)와 비교
  assert.equal(insightsPeriod("today", at("2026-12-12T01:00:00Z")).comparable, true);
  // 7일: 직전 7일이 12-11 부터 시작해야 — 오늘이 12-24 부터
  assert.equal(insightsPeriod("7d", at("2026-12-23T01:00:00Z")).comparable, false);
  assert.equal(insightsPeriod("7d", at("2026-12-24T01:00:00Z")).comparable, true);
});

test("insightsPeriod 오늘: 한국 자정 직전/직후 경계", () => {
  const before = insightsPeriod("today", at("2026-12-10T14:59:59.999Z"));
  assert.equal(before.lastDay, "2026-12-10");
  assert.deepEqual(before.current, { since: "2026-12-09T15:00:00.000Z", until: "2026-12-10T14:59:59.999Z" });

  const after = insightsPeriod("today", at("2026-12-10T15:00:00.000Z"));
  assert.equal(after.lastDay, "2026-12-11");
  assert.deepEqual(after.current, { since: "2026-12-10T15:00:00.000Z", until: "2026-12-10T15:59:59.999Z" });
});

test("insightsPeriod 오늘 이른 시간: 채워지는 중인 지금 시간은 비교에서 뺀다 (어제는 그 시간 전체가 세어지므로)", () => {
  // 한국 0시 10분 — 끝난 시간이 없어 비교하지 않는다 (10분 대 60분 비교를 막음)
  const first = insightsPeriod("today", at("2026-12-12T15:10:00.000Z"));
  assert.deepEqual(first.current, { since: "2026-12-12T15:00:00.000Z", until: "2026-12-12T15:59:59.999Z" });
  assert.equal(first.compare, null);
  assert.equal(compareText(first), "");

  // 한국 1시 10분 — 오늘 0시대와 어제 0시대, 둘 다 끝난 한 시간. 큰 숫자(current)는 지금 시간까지
  const second = insightsPeriod("today", at("2026-12-12T16:10:00.000Z"));
  assert.deepEqual(second.current, { since: "2026-12-12T15:00:00.000Z", until: "2026-12-12T16:59:59.999Z" });
  assert.deepEqual(second.compare, {
    current: { since: "2026-12-12T15:00:00.000Z", until: "2026-12-12T15:59:59.999Z" },
    previous: { since: "2026-12-11T15:00:00.000Z", until: "2026-12-11T15:59:59.999Z" },
  });
  assert.equal(compareText(second), "어제 같은 시간(0시~1시, 지금 시간은 빼고)");

  // 한국 23시 52분 — 0시~23시
  assert.equal(compareText(insightsPeriod("today", at("2026-12-12T14:52:00.000Z"))), "어제 같은 시간(0시~23시, 지금 시간은 빼고)");
  // 7일은 0시대에도 끝난 시간이 있다
  const week = insightsPeriod("7d", at("2026-12-24T15:10:00.000Z"));
  assert.ok(week.compare);
  assert.equal(compareText(week), "직전 7일(지금 시간은 빼고)");
});

test("insightsPeriod 30일: 오늘 포함 30일, 달이 바뀌는 날짜도 한국 기준", () => {
  const p = insightsPeriod("30d", at("2026-12-10T03:00:00Z"));
  assert.equal(p.firstDay, "2026-11-11");
  assert.equal(p.current.since, "2026-11-10T15:00:00.000Z");
  assert.equal(p.compare?.previous.since, "2026-10-11T15:00:00.000Z");
  // 한국 12-01 09:30 = UTC 12-01 00:30
  const q = insightsPeriod("7d", at("2026-12-01T00:30:00Z"));
  assert.equal(q.firstDay, "2026-11-25");
  assert.equal(q.lastDay, "2026-12-01");
  assert.equal(kstDateOf(at("2026-11-30T15:00:00Z")), "2026-12-01");
  assert.equal(kstDateOf(at("2026-11-30T14:59:59Z")), "2026-11-30");
});

test("trendDays: 하루씩 한국 0시~24시, 오늘은 지금 시간 끝까지, 모으기 전 날은 조회하지 않음", () => {
  const p = insightsPeriod("7d", at("2026-12-12T03:10:00Z"));
  const days = trendDays(p);
  assert.deepEqual(
    days.map((d) => d.date),
    ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"],
  );
  assert.deepEqual(
    days.slice(0, 4).map((d) => d.window),
    [null, null, null, null],
  );
  assert.deepEqual(days[4].window, { since: "2026-12-09T15:00:00.000Z", until: "2026-12-10T14:59:59.999Z" });
  assert.deepEqual(days[6].window, { since: "2026-12-11T15:00:00.000Z", until: "2026-12-12T03:59:59.999Z" });
});

test("dailyPoints: 모으기 전은 null(막대 없음), 결과가 없는 날은 0", () => {
  const p = insightsPeriod("7d", at("2026-12-12T03:10:00Z"));
  const points = dailyPoints(trendDays(p), [null, null, null, null, { visitors: 2, pageviews: 3 }, null, { visitors: 1, pageviews: 1 }]);
  assert.equal(points[0].visitors, null);
  assert.equal(points[0].label, "12월 6일 (일)");
  assert.equal(points[4].tick, "12/10");
  assert.deepEqual([points[4].visitors, points[4].pageviews], [2, 3]);
  assert.deepEqual([points[5].visitors, points[5].pageviews], [0, 0]);
  assert.equal(kstDayLabel("2026-12-10"), "12월 10일 (목)");
});

test("hourlyPoints: 시간 칸을 한국 0시부터 지금 시간까지 채우고, 범위 밖·이상한 값은 버린다", () => {
  // 한국 14:20
  const p = insightsPeriod("today", at("2026-12-10T05:20:00Z"));
  const rows = parseAggregate(
    {
      version: 1,
      query: { since: "2026-12-09T15:00:00.000Z", until: "2026-12-10T06:00:00.000Z", limit: 10 },
      data: [
        { timestamp: "2026-12-09T15:00:00.000Z", visitors: 1, pageviews: 1 },
        { timestamp: "2026-12-10T05:00:00.000Z", visitors: 2, pageviews: 3 },
        { timestamp: "2026-12-10T06:00:00.000Z", visitors: 9, pageviews: 9 },
        { timestamp: "2026-12-09T15:30:00.000Z", visitors: 9, pageviews: 9 },
        { timestamp: "nope", visitors: 9, pageviews: 9 },
      ],
    },
    "hour",
  );
  assert.ok(rows);
  const points = hourlyPoints(rows, p);
  assert.equal(points.length, 15);
  assert.deepEqual([points[0].label, points[0].visitors, points[0].pageviews], ["0시", 1, 1]);
  assert.deepEqual([points[14].label, points[14].visitors, points[14].pageviews], ["14시", 2, 3]);
  assert.equal(points.reduce((s, x) => s + (x.visitors ?? 0), 0), 3);
  // 데이터가 하나도 없는 기간은 data: [] → 전부 0
  assert.ok(hourlyPoints([], p).every((x) => x.visitors === 0 && x.pageviews === 0));
});

test("isTick / periodText / previousLabel", () => {
  assert.ok([0, 1, 2, 3, 4, 5, 6].every((i) => isTick(i, 7, false)));
  assert.deepEqual(
    Array.from({ length: 24 }, (_, i) => i).filter((i) => isTick(i, 24, true)),
    [0, 6, 12, 18],
  );
  assert.deepEqual(
    Array.from({ length: 30 }, (_, i) => i).filter((i) => isTick(i, 30, false)),
    [1, 8, 15, 22, 29],
  );
  assert.equal(periodText(insightsPeriod("7d", at("2026-12-10T05:00:00Z"))), "2026-12-04 ~ 2026-12-10 (오늘은 지금까지)");
  assert.equal(periodText(insightsPeriod("today", at("2026-12-10T05:00:00Z"))), "2026-12-10 0시부터 지금까지");
  assert.equal(previousLabel(insightsPeriod("30d", at("2026-12-10T05:00:00Z"))), "직전 30일");
  assert.equal(previousLabel(insightsPeriod("today", at("2026-12-10T05:00:00Z"))), "어제 같은 시간");
});

// ── 조회 주소·응답 ──

test("aggregateUrl: 프로젝트·팀·by 하나·기간·개수, 토큰은 주소에 없음", () => {
  const url = new URL(aggregateUrl("route", { since: "2026-12-03T15:00:00.000Z", until: "2026-12-10T14:59:59.999Z" }, 10));
  assert.equal(`${url.origin}${url.pathname}`, "https://api.vercel.com/v1/query/web-analytics/visits/aggregate");
  assert.equal(url.searchParams.get("projectId"), VERCEL_PROJECT_ID);
  assert.equal(url.searchParams.get("teamId"), VERCEL_TEAM_ID);
  assert.deepEqual(url.searchParams.getAll("by"), ["route"]);
  assert.equal(url.searchParams.get("since"), "2026-12-03T15:00:00.000Z");
  assert.equal(url.searchParams.get("until"), "2026-12-10T14:59:59.999Z");
  assert.equal(url.searchParams.get("limit"), "10");
  assert.ok(!/token|bearer/i.test(url.href));
  // 개수 없이
  assert.equal(new URL(aggregateUrl("environment", { since: "a", until: "b" })).searchParams.has("limit"), false);
});

test("parseAggregate: 실제 응답 예시(페이지·유입·나라·기간 합계)", () => {
  const route = { version: 1, query: { since: "2026-12-03T15:00:00.000Z", until: "2026-12-10T15:00:00.000Z", groupBy: ["route"], limit: 10 }, data: [{ route: "/", visitors: 2, pageviews: 3 }] };
  assert.deepEqual(parseAggregate(route, "route"), [{ value: "/", visitors: 2, pageviews: 3 }]);

  const referrer = { version: 1, query: {}, data: [{ referrerHostname: "", visitors: 2, pageviews: 3 }] };
  assert.deepEqual(parseAggregate(referrer, "referrerHostname"), [{ value: "", visitors: 2, pageviews: 3 }]);

  const country = { version: 1, query: {}, data: [{ country: "KR", visitors: 1, pageviews: 2 }, { country: "Others", visitors: 1, pageviews: 1 }] };
  assert.deepEqual(parseAggregate(country, "country"), [
    { value: "KR", visitors: 1, pageviews: 2 },
    { value: "Others", visitors: 1, pageviews: 1 },
  ]);

  const env = { version: 1, query: {}, data: [{ environment: "production", visitors: 2, pageviews: 3 }] };
  assert.deepEqual(totalsOf(parseAggregate(env, "environment") ?? []), { visitors: 2, pageviews: 3 });
  // 기록이 없는 기간
  assert.deepEqual(totalsOf(parseAggregate({ version: 1, query: {}, data: [] }, "environment") ?? [{ value: "x", visitors: 9, pageviews: 9 }]), { visitors: 0, pageviews: 0 });
  // MCP 로 본 응답은 { result: { … } } 한 겹 더
  assert.deepEqual(parseAggregate({ result: env }, "environment"), [{ value: "production", visitors: 2, pageviews: 3 }]);
});

test("parseAggregate: 빠지거나 더 있는 칸은 견딘다, 모양이 다르면 null", () => {
  const rows = parseAggregate(
    { data: [{ route: "/x", extra: true }, { visitors: "4", pageviews: null }, { route: "/y", visitors: -1, pageviews: "abc" }, 5, null, ["a"]] },
    "route",
  );
  assert.deepEqual(rows, [
    { value: "/x", visitors: 0, pageviews: 0 },
    { value: "", visitors: 4, pageviews: 0 },
    { value: "/y", visitors: 0, pageviews: 0 },
  ]);
  assert.equal(parseAggregate(null, "route"), null);
  assert.equal(parseAggregate("oops", "route"), null);
  assert.equal(parseAggregate({}, "route"), null);
  // count 응답 모양({ data: { visitors, pageviews } })은 집계 응답이 아니다
  assert.equal(parseAggregate({ version: 1, data: { visitors: 2, pageviews: 3 } }, "environment"), null);
});

test("오류: 상태/코드 → 종류, 문구에 토큰·본문이 들어갈 자리가 없다", () => {
  assert.equal(failureFromResponse(401, null), "unauthorized");
  assert.equal(failureFromResponse(403, "forbidden"), "unauthorized");
  assert.equal(failureFromResponse(403, "web_analytics_not_enabled"), "disabled");
  assert.equal(failureFromResponse(400, "analytics_disabled"), "disabled");
  assert.equal(failureFromResponse(402, null), "disabled");
  assert.equal(failureFromResponse(429, "rate_limited"), "unavailable");
  for (const s of [500, 502, 503, 504]) assert.equal(failureFromResponse(s, null), "unavailable");
  assert.equal(failureFromResponse(400, "bad_request"), "failed");
  assert.equal(failureFromResponse(400, "invalid_group_by"), "failed");
  assert.equal(failureFromResponse(404, "not_found"), "failed");

  assert.equal(errorCodeOf({ error: { code: "forbidden", message: "Not authorized", invalidToken: true } }), "forbidden");
  assert.equal(errorCodeOf({ error: { message: "x" } }), null);
  assert.equal(errorCodeOf("Bad Gateway"), null);

  assert.equal(INSIGHTS_FAILURE_MESSAGE.unauthorized.startsWith("토큰이 맞지 않거나 만료됐습니다"), true);
  // 환경변수를 바꾼 뒤 다시 배포해야 반영된다는 것까지
  assert.match(INSIGHTS_FAILURE_MESSAGE.unauthorized, /다시 배포/);
  assert.match(INSIGHTS_FAILURE_MESSAGE.disabled, /Web Analytics 가 꺼져 있습니다/);
  assert.match(INSIGHTS_FAILURE_MESSAGE.unavailable, /잠시 후 다시 열어 주세요/);
  for (const m of Object.values(INSIGHTS_FAILURE_MESSAGE)) assert.ok(!/[{}$]|bearer|token=/i.test(m), m);
});

test("firstFailure / isBlockingFailure: 토큰·꺼짐은 한 번만 알리고, 여러 실패 중 토큰 문제가 먼저", () => {
  const list: InsightsFailure[] = ["failed", "unavailable", "unauthorized"];
  assert.equal(firstFailure(list), "unauthorized");
  assert.equal(firstFailure(["failed", "unavailable"]), "unavailable");
  assert.equal(firstFailure([]), null);
  assert.ok(isBlockingFailure("unauthorized") && isBlockingFailure("disabled") && isBlockingFailure("not-configured"));
  assert.ok(!isBlockingFailure("unavailable") && !isBlockingFailure("failed"));
});

// ── 이름표 ──

/** src/app/(site) 아래 page.tsx → 라우트 ('/news/[category]' 처럼) */
function publicRoutes(dir = new URL("../src/app/(site)/", import.meta.url), prefix = ""): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isFile() && e.name === "page.tsx") out.push(prefix || "/");
    if (e.isDirectory()) out.push(...publicRoutes(new URL(`${e.name}/`, dir), `${prefix}/${e.name}`));
  }
  return out;
}

test("routeLabel: 공개 페이지 전부에 한국어 이름이 있다 (새 페이지를 만들면 이름도)", () => {
  const routes = publicRoutes();
  assert.ok(routes.length >= 21, String(routes.length));
  for (const r of routes) {
    const { label, sub } = routeLabel(r);
    assert.notEqual(label, r, `이름 없음: ${r}`);
    // [slug] 같은 표기와 메인("/")은 회색 글로 보이지 않는다
    assert.equal(sub, r.includes("[") || r === "/" ? null : r);
  }
  assert.equal(routeLabel("/").label, "메인");
  assert.equal(routeLabel("/").sub, null);
  assert.equal(routeLabel("/team/players/[slug]").label, "선수 상세");
  assert.equal(routeLabel("/news/[category]/[id]").label, "구단소식 글");
  assert.equal(routeLabel("/match/standings/[season]").label, "지난 시즌 순위");
});

test("routeLabel: @vercel/analytics 가 실제로 보내는 route 표기(실제 값으로 만든 주소)에도 전부 이름이 붙는다", () => {
  // 동적 칸에 넣어 볼 실제 값 — 분류는 전부, 나머지는 예시 하나씩
  const samples: Record<string, string[]> = { category: Object.keys(NEWS_CATEGORY_LABEL), id: ["n-001"], slug: ["kim-minsu"], season: ["2025-26"] };
  const seen: string[] = [];
  for (const template of publicRoutes()) {
    const keys = [...template.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
    let combos: Array<Record<string, string>> = [{}];
    for (const key of keys) {
      assert.ok(samples[key], `예시 값 없음: ${key} (${template})`);
      combos = combos.flatMap((c) => samples[key].map((v) => ({ ...c, [key]: v })));
    }
    for (const params of combos) {
      const pathname = template.replace(/\[([^\]]+)\]/g, (_, key: string) => params[key]);
      const route = computeRoute(pathname, params) ?? pathname;
      seen.push(route);
      assert.ok(!routeLabel(route).label.startsWith("/"), `이름 없음: ${pathname} → ${route}`);
    }
  }
  // 구단뉴스(분류 값 news)는 첫 '/news' 가 바뀌어 온다 — 다른 분류와 같은 줄로 묶인다
  assert.ok(seen.includes("/[category]/news/[id]") && seen.includes("/[category]/news"), seen.join(", "));
  assert.equal(routeLabel("/[category]/news/[id]").label, routeLabel("/news/[category]/[id]").label);
  assert.equal(routeLabel("/[category]/news").label, routeLabel("/news/[category]").label);
  const merged = groupRows(
    [
      { value: "/[category]/news/[id]", visitors: 5, pageviews: 9 },
      { value: "/news/[category]/[id]", visitors: 2, pageviews: 4 },
    ],
    routeLabel,
    "pageviews",
  );
  assert.deepEqual(
    merged.map((r) => [r.label, r.pageviews, r.sub]),
    [["구단소식 글", 13, null]],
  );
});

test("routeLabel: 실제 주소로 와도, 끝 / 가 붙어도, 모르는 주소는 그대로", () => {
  assert.equal(routeLabel("/news/notice").label, "공지사항");
  assert.equal(routeLabel("/news/video").label, "구단영상");
  assert.equal(routeLabel("/news/posting").label, "포스팅");
  assert.deepEqual(routeLabel("/news/notice/3f2a"), { label: "구단소식 글", sub: "/news/notice/3f2a" });
  assert.equal(routeLabel("/team/players/kim-minsu").label, "선수 상세");
  assert.equal(routeLabel("/match/standings/2025-26").label, "지난 시즌 순위");
  assert.equal(routeLabel("/club/").label, "구단소개");
  assert.equal(routeLabel("/club?x=1").label, "구단소개");
  assert.deepEqual(routeLabel("/old-page"), { label: "/old-page", sub: null });
  assert.equal(routeLabel("/news/unknown").label, "/news/unknown");
  assert.equal(routeLabel("Others").label, "기타");
  assert.equal(routeLabel("").label, "알 수 없음");
});

test("referrerLabel: 인스타·네이버·구글·다음·유튜브·페이스북·카카오·직접·사이트 안", () => {
  const label = (h: string) => referrerLabel(h).label;
  assert.deepEqual(referrerLabel(""), { label: "직접 방문", sub: "주소 입력/즐겨찾기/앱" });
  for (const h of ["instagram.com", "l.instagram.com", "m.instagram.com", "www.instagram.com"]) assert.equal(label(h), "인스타그램", h);
  for (const h of ["naver.com", "m.naver.com", "search.naver.com", "m.search.naver.com", "blog.naver.com", "cafe.naver.com", "M.NAVER.COM", "naver.me"]) assert.equal(label(h), "네이버", h);
  for (const h of ["www.google.com", "google.com", "google.co.kr", "www.google.co.kr", "com.google.android.googlequicksearchbox"]) assert.equal(label(h), "구글", h);
  for (const h of ["daum.net", "search.daum.net", "m.search.daum.net"]) assert.equal(label(h), "다음", h);
  for (const h of ["youtube.com", "m.youtube.com", "www.youtube.com", "youtu.be"]) assert.equal(label(h), "유튜브", h);
  for (const h of ["facebook.com", "m.facebook.com", "l.facebook.com"]) assert.equal(label(h), "페이스북", h);
  for (const h of ["talk.kakao.com", "kakaotalk", "story.kakao.com"]) assert.equal(label(h), "카카오", h);
  for (const h of ["eunpyeong-fs.com", "www.eunpyeong-fs.com", "eunpyeong-denforce.vercel.app"]) assert.equal(label(h), "사이트 안 이동", h);
  // 비슷하지만 다른 주소는 주소 그대로 (www. 는 뗀다)
  assert.deepEqual(referrerLabel("www.example.org"), { label: "example.org", sub: null });
  assert.equal(label("notgoogle.com"), "notgoogle.com");
  assert.equal(label("fakenaver.com"), "fakenaver.com");
  assert.equal(label("Others"), "기타");
});

test("deviceLabel / countryLabel", () => {
  assert.equal(deviceLabel("desktop").label, "PC");
  assert.equal(deviceLabel("mobile").label, "휴대폰");
  assert.equal(deviceLabel("Tablet").label, "태블릿");
  assert.equal(deviceLabel("tv").label, "tv");
  assert.equal(deviceLabel("").label, "알 수 없음");
  assert.equal(deviceLabel("Others").label, "기타");
  assert.equal(countryLabel("KR").label, "한국");
  assert.equal(countryLabel("us").label, "미국");
  assert.equal(countryLabel("JP").label, "일본");
  assert.equal(countryLabel("CN").label, "중국");
  assert.equal(countryLabel("ZZ").label, "ZZ");
  assert.equal(countryLabel("Others").label, "기타");
});

// ── 묶기·비율·숫자 ──

test("groupRows: 같은 이름은 합치고 많은 순, 기타는 맨 끝, 0 줄은 뺀다", () => {
  const rows = [
    { value: "m.naver.com", visitors: 2, pageviews: 3 },
    { value: "Others", visitors: 5, pageviews: 5 },
    { value: "", visitors: 3, pageviews: 4 },
    { value: "l.instagram.com", visitors: 2, pageviews: 2 },
    { value: "search.naver.com", visitors: 1, pageviews: 1 },
    { value: "t.co", visitors: 0, pageviews: 0 },
  ];
  const grouped = groupRows(rows, referrerLabel, "visitors");
  assert.deepEqual(
    grouped.map((r) => [r.label, r.visitors, r.pageviews, r.sub, r.isOther]),
    [
      ["네이버", 3, 4, null, false],
      ["직접 방문", 3, 4, "주소 입력/즐겨찾기/앱", false],
      ["인스타그램", 2, 2, "l.instagram.com", false],
      ["기타", 5, 5, null, true],
    ],
  );
  // 페이지는 페이지뷰 순
  const pages = groupRows(
    [
      { value: "/", visitors: 5, pageviews: 6 },
      { value: "/team/players/[slug]", visitors: 3, pageviews: 9 },
    ],
    routeLabel,
    "pageviews",
  );
  assert.deepEqual(
    pages.map((r) => r.label),
    ["선수 상세", "메인"],
  );
});

test("sharePercents: 정수 % 합이 100, 합이 0 이면 모두 0", () => {
  assert.deepEqual(sharePercents([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(sharePercents([2, 1]), [67, 33]);
  assert.deepEqual(sharePercents([5]), [100]);
  assert.deepEqual(sharePercents([0, 0]), [0, 0]);
  assert.deepEqual(sharePercents([]), []);
  for (const values of [[7, 3, 1], [1, 1, 1, 1, 1, 1, 1], [999, 1], [13, 29, 41, 2, 2]]) {
    assert.equal(
      sharePercents(values).reduce((a, b) => a + b, 0),
      100,
      String(values),
    );
  }
});

test("숫자: 천 단위 쉼표, 방문자당 페이지뷰 소수 한 자리, 방문자 0 이면 -", () => {
  assert.equal(formatCount(1234567), "1,234,567");
  assert.equal(formatCount(0), "0");
  assert.equal(perVisitor({ visitors: 2, pageviews: 3 }), 1.5);
  assert.equal(perVisitor({ visitors: 3, pageviews: 7 }), 2.3);
  assert.equal(perVisitor({ visitors: 0, pageviews: 0 }), null);
  assert.equal(formatPerVisitor(null), "-");
  assert.equal(formatPerVisitor(2), "2.0");
});

test("changeOf / changeText: 이전 대비 %, 이전 0 이면 '증가', 같으면 '변화 없음'", () => {
  assert.deepEqual(changeOf(10, 8), { direction: "up", percent: 25 });
  assert.deepEqual(changeOf(6, 8), { direction: "down", percent: 25 });
  assert.deepEqual(changeOf(5, 0), { direction: "up", percent: null });
  assert.deepEqual(changeOf(0, 0), { direction: "same", percent: 0 });
  assert.deepEqual(changeOf(1001, 1000), { direction: "same", percent: 0 });
  assert.equal(changeText(changeOf(10, 8)), "▲ 25%");
  assert.equal(changeText(changeOf(6, 8)), "▼ 25%");
  assert.equal(changeText(changeOf(5, 0)), "▲ 증가");
  assert.equal(changeText(changeOf(3, 3)), "변화 없음");
});

test("axisMax: 1·2·5 단위로 올림", () => {
  assert.deepEqual(
    [0, 1, 3, 7, 10, 12, 150, 999].map(axisMax),
    [0, 1, 5, 10, 10, 20, 200, 1000],
  );
});

test("mapWithLimit: 동시에 limit 개까지만, 결과는 입력 순서", async () => {
  let running = 0;
  let peak = 0;
  const out = await mapWithLimit([5, 1, 4, 2, 3, 0, 6], 3, async (n, i) => {
    running += 1;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, n));
    running -= 1;
    return `${i}:${n}`;
  });
  assert.deepEqual(out, ["0:5", "1:1", "2:4", "3:2", "4:3", "5:0", "6:6"]);
  assert.ok(peak <= 3, String(peak));
  assert.deepEqual(await mapWithLimit([], 3, async () => 1), []);
});

// ── 메뉴·토큰 ──

test("관리자 메뉴: '인사이트'는 대시보드 바로 다음, 최고 관리자/관리자만 (미디어 없음)", () => {
  const hrefs = (role: "owner" | "admin" | "media") => navGroupsFor(role).flatMap((g) => g.items.map((i) => i.href));
  assert.ok(hrefs("owner").includes("/admin/insights"));
  assert.ok(hrefs("admin").includes("/admin/insights"));
  assert.ok(!hrefs("media").includes("/admin/insights"));
  assert.deepEqual(
    ADMIN_NAV_GROUPS[0].items.map((i) => [i.href, i.label]),
    [
      ["/admin", "대시보드"],
      ["/admin/insights", "인사이트"],
    ],
  );
});

test("토큰: 서버 전용 모듈 한 곳에서만 읽고, NEXT_PUBLIC_ 이름이 없고, 페이지는 권한 확인 뒤에 조회한다", () => {
  assert.equal(INSIGHTS_TOKEN_ENV, "VERCEL_INSIGHTS_TOKEN");
  const api = readFileSync(new URL("../src/lib/admin/insights-api.ts", import.meta.url), "utf8");
  assert.ok(api.startsWith('import "server-only";'));
  assert.match(api, /process\.env\.VERCEL_INSIGHTS_TOKEN/);
  assert.ok(!/console\./.test(api), "토큰 모듈은 로그를 남기지 않는다");
  // 'use cache' 함수는 서버 참조로 등록돼 직접 POST 로 부를 수 있다 — 권한 확인 없이 토큰을 쓰게 되므로 쓰지 않는다
  assert.ok(!/^\s*["']use cache[^"']*["'];?\s*$/m.test(api), "토큰 모듈에 'use cache' 지시어 없음");

  // src 전체: 토큰 변수를 읽는 곳은 insights-api.ts 뿐, NEXT_PUBLIC_ 이름 없음
  const walk = (dir: URL): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, dir)) : /\.(ts|tsx)$/.test(e.name) ? [new URL(e.name, dir).pathname] : []));
  for (const file of walk(new URL("../src/", import.meta.url))) {
    const src = readFileSync(file, "utf8");
    assert.ok(!/NEXT_PUBLIC_[A-Z_]*INSIGHTS/.test(src), file);
    if (!file.endsWith("/lib/admin/insights-api.ts")) assert.ok(!/process\.env\.VERCEL_INSIGHTS_TOKEN|process\.env\[/.test(src), file);
  }

  const page = readFileSync(new URL("../src/app/admin/(panel)/insights/page.tsx", import.meta.url), "utf8");
  const guard = page.indexOf("await requireAdminPage();");
  assert.ok(guard > 0, "requireAdminPage() — 등급을 넘기지 않아 미디어는 못 들어온다");
  assert.ok(guard < page.indexOf("isInsightsConfigured()"));
  assert.ok(guard < page.indexOf('queryInsights("environment", period.current)'));
});
