import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import Link from "@/components/admin/AdminLink";
import { AdminLoading, PageTitle } from "@/components/admin/PageTitle";
import styles from "@/components/admin/admin.module.css";
import {
  INSIGHTS_COMPARE_START_DATE,
  INSIGHTS_START_DATE,
  INSIGHTS_TOKEN_ENV,
  VERCEL_ANALYTICS_DASHBOARD_URL,
  VERCEL_ENV_SETTINGS_URL,
  VERCEL_PROJECT_NAME,
  VERCEL_TEAM_NAME,
  VERCEL_TOKENS_URL,
} from "@/config/insights";
import { formatKstDateTime } from "@/lib/admin/accounts";
import { requireAdminPage } from "@/lib/admin/auth";
import {
  axisMax,
  changeOf,
  changeText,
  compareText,
  countryLabel,
  dailyPoints,
  deviceLabel,
  firstFailure,
  formatCount,
  formatPerVisitor,
  groupRows,
  hourlyPoints,
  INSIGHTS_FAILURE_MESSAGE,
  INSIGHTS_RANGES,
  insightsPeriod,
  isBlockingFailure,
  isTick,
  mapWithLimit,
  parseInsightsRange,
  perVisitor,
  periodText,
  previousLabel,
  referrerLabel,
  routeLabel,
  sharePercents,
  totalsOf,
  trendDays,
  type InsightsDimension,
  type InsightsFailure,
  type InsightsMetric,
  type InsightsPeriod,
  type InsightsRangeKey,
  type InsightsTotals,
  type RowLabel,
  type TrendPoint,
} from "@/lib/admin/insights";
import { isInsightsConfigured, queryInsights, type InsightsQueryResult } from "@/lib/admin/insights-api";
import local from "./insights.module.css";

export const metadata: Metadata = { title: "인사이트" };

// 관리자 › 인사이트 (D-110) — 홈페이지 방문자 통계(Vercel Web Analytics, D-108)를 Vercel 조회 API 로 읽어 정리한다.
// 토큰은 서버 환경변수에만 있다(insights-api.ts). 칸마다 따로 불러 하나가 실패해도 나머지는 보인다.

// 라우트 타입(.next/types)이 빌드 때 생성되므로 searchParams 타입은 직접 적는다 (PageProps 와 호환)
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** 날짜별 조회를 한 번에 몇 개까지 (30일 = 하루씩 30번) */
const DAY_QUERY_CONCURRENCY = 5;

export default function InsightsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageTitle title="인사이트" description="홈페이지 방문자 통계입니다. 기간을 골라 방문자, 많이 본 페이지, 유입 경로를 봅니다." />
      <Suspense fallback={<AdminLoading />}>
        <InsightsBody searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function InsightsBody({ searchParams }: { searchParams: SearchParams }) {
  await requireAdminPage();
  const range = parseInsightsRange((await searchParams).range);
  if (!isInsightsConfigured()) {
    return (
      <>
        <SetupGuide />
        <SourceNote />
      </>
    );
  }

  // 요청 시각 — 권한 확인 뒤(요청마다)라 미리 만든 화면에 들어가지 않는다 (대시보드와 같은 방식)
  const now = new Date();
  const period = insightsPeriod(range, now.getTime());
  // 기간 합계를 먼저 — 토큰이 틀렸거나 Web Analytics 가 꺼졌으면 모든 칸이 같은 이유로 실패하므로 한 번만 알린다
  const totals = await queryInsights("environment", period.current);
  const head = (
    <>
      <RangeNav range={range} />
      <p className={`${styles.hint} ${local.period}`}>
        {periodText(period)} / 한국 시간{period.comparable && period.compare ? ` / 비교: ${compareText(period)}` : ""}
      </p>
    </>
  );
  if (!totals.ok && isBlockingFailure(totals.reason)) {
    return (
      <div className={local.stack}>
        <div>{head}</div>
        <FailureNote reason={totals.reason} />
        <div>
          <SourceNote />
        </div>
      </div>
    );
  }

  // 칸마다 div 로 감싼다 — admin.module.css 의 '.panel + .panel' 여백이 stack 간격과 겹치지 않게
  return (
    <div className={local.stack}>
      <div>{head}</div>
      <div>
        <Summary period={period} totals={totals} />
      </div>
      <div>
        <Suspense fallback={<SectionLoading title={period.days === 1 ? "시간별 방문" : "날짜별 방문"} />}>
          <Trend period={period} />
        </Suspense>
      </div>
      <div>
        <Suspense fallback={<SectionLoading title="많이 본 페이지" />}>
          <Breakdown period={period} kind="pages" />
        </Suspense>
      </div>
      <div className={local.grid}>
        <div className={local.cell}>
          <Suspense fallback={<SectionLoading title="유입 경로" />}>
            <Breakdown period={period} kind="referrers" />
          </Suspense>
        </div>
        <div className={local.cell}>
          <Suspense fallback={<SectionLoading title="기기" />}>
            <Breakdown period={period} kind="devices" />
          </Suspense>
        </div>
        <div className={local.cell}>
          <Suspense fallback={<SectionLoading title="나라 (상위 5)" />}>
            <Breakdown period={period} kind="countries" />
          </Suspense>
        </div>
      </div>
      <div>
        <SourceNote />
      </div>
    </div>
  );
}

function RangeNav({ range }: { range: InsightsRangeKey }) {
  return (
    <nav className={local.tabs} aria-label="기간">
      {INSIGHTS_RANGES.map((r) => {
        const active = r.key === range;
        return (
          <Link
            key={r.key}
            href={`/admin/insights?range=${r.key}`}
            className={`${active ? styles.button : styles.buttonGhost} ${styles.buttonSmall}`}
            aria-current={active ? "page" : undefined}
          >
            {r.label}
          </Link>
        );
      })}
    </nav>
  );
}

function SectionLoading({ title }: { title: string }) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{title}</h2>
      <p className={styles.hint}>불러오는 중…</p>
    </section>
  );
}

function FailureNote({ reason }: { reason: InsightsFailure }) {
  return (
    <p className={styles.formMessage} role="alert">
      {INSIGHTS_FAILURE_MESSAGE[reason]}
      {reason === "disabled" && (
        <>
          {" "}
          <a href={VERCEL_ANALYTICS_DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
            Vercel Analytics 열기 ↗
          </a>
        </>
      )}
      {reason === "unauthorized" && (
        <>
          {" "}
          <a href={VERCEL_TOKENS_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
            Tokens 열기 ↗
          </a>{" "}
          <a href={VERCEL_ENV_SETTINGS_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
            환경변수 열기 ↗
          </a>
        </>
      )}
    </p>
  );
}

function FailedSection({ title, reason }: { title: string; reason: InsightsFailure }) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{title}</h2>
      <FailureNote reason={reason} />
    </section>
  );
}

// ── 요약 ─────────────────────────────────────────

async function Summary({ period, totals }: { period: InsightsPeriod; totals: InsightsQueryResult }) {
  if (!totals.ok) return <FailedSection title="요약" reason={totals.reason} />;
  // 비교는 두 기간 모두 지난 정각까지(끝난 시간만) — 큰 숫자는 지금 시간까지 그대로 (insightsPeriod 의 compare)
  const compare = period.comparable ? period.compare : null;
  const [done, previous] = compare ? await Promise.all([queryInsights("environment", compare.current), queryInsights("environment", compare.previous)]) : [null, null];
  const now = totalsOf(totals.rows);
  const base = done?.ok && previous?.ok ? totalsOf(done.rows) : null;
  const before = base && previous?.ok ? totalsOf(previous.rows) : null;
  const tiles: Array<{ label: string; value: string; current: number | null; previous: number | null; previousText: string }> = [
    { label: "방문자", value: `${formatCount(now.visitors)}명`, current: base?.visitors ?? null, previous: before?.visitors ?? null, previousText: before ? `${formatCount(before.visitors)}명` : "" },
    { label: "페이지뷰", value: `${formatCount(now.pageviews)}회`, current: base?.pageviews ?? null, previous: before?.pageviews ?? null, previousText: before ? `${formatCount(before.pageviews)}회` : "" },
    {
      label: "방문자당 페이지뷰",
      value: formatPerVisitor(perVisitor(now)),
      current: base ? perVisitor(base) : null,
      previous: before ? perVisitor(before) : null,
      previousText: before ? formatPerVisitor(perVisitor(before)) : "",
    },
  ];

  return (
    <section className={styles.panel} aria-labelledby="insights-summary">
      <h2 className={styles.panelTitle} id="insights-summary">
        요약
      </h2>
      <div className={local.tiles}>
        {tiles.map((t) => (
          <div key={t.label} className={local.tile}>
            <span>{t.label}</span>
            <strong>{t.value}</strong>
            <Delta current={t.current} previous={t.previous} previousText={t.previousText} period={period} />
          </div>
        ))}
      </div>
      <p className={local.note}>
        {formatKstDateTime(totals.fetchedAt)}에 가져온 숫자입니다.{" "}
        {!period.comparable
          ? `비교할 기간(${previousLabel(period)})에 통계를 모으기 전이 섞여 있어 비교하지 않습니다. 하루 내내 모은 첫날은 ${INSIGHTS_COMPARE_START_DATE}입니다.`
          : !compare
            ? "오늘 0시대는 아직 끝난 시간이 없어 1시부터 어제와 비교합니다."
            : !before
              ? "비교할 기간의 숫자는 불러오지 못했습니다."
              : ""}
      </p>
    </section>
  );
}

function Delta({ current, previous, previousText, period }: { current: number | null; previous: number | null; previousText: string; period: InsightsPeriod }) {
  if (previous === null) return null;
  if (current === null) return <small className={local.delta}>{`${previousLabel(period)} ${previousText}`}</small>;
  const change = changeOf(current, previous);
  return (
    <small className={local.delta}>
      <span className={local[change.direction]}>{changeText(change)}</span> / {previousLabel(period)} {previousText}
    </small>
  );
}

// ── 날짜별/시간별 ───────────────────────────────────

async function Trend({ period }: { period: InsightsPeriod }) {
  const hourly = period.days === 1;
  const title = hourly ? "시간별 방문" : "날짜별 방문";
  let points: TrendPoint[];
  if (hourly) {
    const result = await queryInsights("hour", period.current);
    if (!result.ok) return <FailedSection title={title} reason={result.reason} />;
    points = hourlyPoints(result.rows, period);
  } else {
    const days = trendDays(period);
    const results = await mapWithLimit(days, DAY_QUERY_CONCURRENCY, (d) => (d.window ? queryInsights("environment", d.window) : Promise.resolve(null)));
    const failed = firstFailure(results.flatMap((r) => (r && !r.ok ? [r.reason] : [])));
    if (failed) return <FailedSection title={title} reason={failed} />;
    points = dailyPoints(days, results.map((r): InsightsTotals | null => (r?.ok ? totalsOf(r.rows) : null)));
  }
  const unit = hourly ? "시간" : "날짜";
  const empty = points.every((p) => !p.visitors && !p.pageviews);
  const beforeStart = points.some((p) => p.visitors === null);

  return (
    <section className={styles.panel} aria-labelledby="insights-trend">
      <h2 className={styles.panelTitle} id="insights-trend">
        {title}
      </h2>
      {empty ? (
        <p className={styles.hint}>이 기간에 방문 기록이 없습니다.</p>
      ) : (
        <div className={local.charts}>
          <BarChart title="방문자" unit="명" metric="visitors" points={points} hourly={hourly} />
          <BarChart title="페이지뷰" unit="회" metric="pageviews" points={points} hourly={hourly} />
        </div>
      )}
      <details className={local.details}>
        <summary>{unit}별 숫자 보기</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{unit}</th>
                <th scope="col" className={local.num}>
                  방문자
                </th>
                <th scope="col" className={local.num}>
                  페이지뷰
                </th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.key}>
                  <td>{p.label}</td>
                  <td className={local.num}>{p.visitors === null ? "모으기 전" : formatCount(p.visitors)}</td>
                  <td className={local.num}>{p.pageviews === null ? "모으기 전" : formatCount(p.pageviews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className={local.note}>
        {hourly
          ? "한 시간 단위로 센 숫자입니다. 지금 시간은 아직 채워지는 중입니다."
          : "하루는 한국 시간 0시~24시입니다. 방문자는 그날 기준이라, 날짜별로 더하면 위 기간 방문자보다 많을 수 있습니다."}
        {!empty && beforeStart ? ` 옅은 칸은 통계를 모으기 전(${INSIGHTS_START_DATE} 전)입니다.` : ""}
      </p>
    </section>
  );
}

/** 막대 하나짜리 계열 — 세로축 하나, 색 하나(--c-blue). 값은 아래 표에도 있다 */
function BarChart({ title, unit, metric, points, hourly }: { title: string; unit: string; metric: InsightsMetric; points: TrendPoint[]; hourly: boolean }) {
  const values = points.map((p) => p[metric]);
  const top = axisMax(Math.max(0, ...values.map((v) => v ?? 0)));
  // 화면 낭독기용 한 줄 — 막대는 aria-hidden, 칸별 숫자는 아래 표
  const peak = points.reduce<{ label: string; value: number } | null>((best, p, i) => {
    const v = values[i];
    return v !== null && v > (best?.value ?? -1) ? { label: p.label, value: v } : best;
  }, null);
  return (
    <figure className={local.chart}>
      <figcaption className={local.chartTitle}>{title}</figcaption>
      {peak && (
        <p className="sr-only">{`가장 많은 ${hourly ? "시간" : "날"} ${peak.label} ${formatCount(peak.value)}${unit}. ${hourly ? "시간" : "날짜"}별 숫자는 아래 표에 있습니다.`}</p>
      )}
      <div className={local.plot} aria-hidden="true">
        <div className={local.axis}>
          <span>{top > 0 ? formatCount(top) : ""}</span>
          <span>0</span>
        </div>
        <div className={local.bars}>
          {points.map((p, i) => {
            const v = values[i];
            const tick = isTick(i, points.length, hourly);
            const edge = i === 0 ? local.tickStart : i === points.length - 1 ? local.tickEnd : "";
            return (
              <div key={p.key} className={`${local.slot} ${v === null ? local.slotEmpty : ""}`} title={`${p.label} ${title} ${v === null ? "모으기 전" : `${formatCount(v)}${unit}`}`}>
                {v !== null && v > 0 && top > 0 && <span className={local.bar} style={{ "--h": `${(v / top) * 100}%` } as CSSProperties} />}
                {tick && <span className={`${local.tick} ${edge}`}>{p.tick}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </figure>
  );
}

// ── 순위 목록 ───────────────────────────────────────

type BreakdownKind = "pages" | "referrers" | "devices" | "countries";

const BREAKDOWNS: Record<
  BreakdownKind,
  { title: string; by: InsightsDimension; limit: number; metric: InsightsMetric; labelOf: (value: string) => RowLabel; head: string; note?: string }
> = {
  pages: { title: "많이 본 페이지", by: "route", limit: 10, metric: "pageviews", labelOf: routeLabel, head: "페이지뷰 순 / 선수 상세처럼 주소가 여러 개인 페이지는 한 줄로 묶습니다." },
  referrers: { title: "유입 경로", by: "referrerHostname", limit: 10, metric: "visitors", labelOf: referrerLabel, head: "어디서 눌러 들어왔는지, 방문자 순" },
  devices: { title: "기기", by: "deviceType", limit: 10, metric: "visitors", labelOf: deviceLabel, head: "방문자 비율" },
  countries: { title: "나라 (상위 5)", by: "country", limit: 5, metric: "visitors", labelOf: countryLabel, head: "방문자 순" },
};

async function Breakdown({ period, kind }: { period: InsightsPeriod; kind: BreakdownKind }) {
  const b = BREAKDOWNS[kind];
  const result = await queryInsights(b.by, period.current, b.limit);
  if (!result.ok) return <FailedSection title={b.title} reason={result.reason} />;
  const rows = groupRows(result.rows, b.labelOf, b.metric);
  const shares = sharePercents(rows.map((r) => r[b.metric]));
  const unit = b.metric === "visitors" ? "명" : "회";

  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>{b.title}</h2>
      <p className={local.head}>{b.head}</p>
      {rows.length === 0 ? (
        <p className={styles.hint}>이 기간에 기록이 없습니다.</p>
      ) : (
        <ol className={local.rank}>
          {rows.map((r, i) => (
            <li key={r.label}>
              <div className={local.rankRow}>
                <span className={local.rankName}>
                  <strong>{r.label}</strong>
                  {(r.sub || kind === "pages") && (
                    <span>
                      {[r.sub, kind === "pages" ? `방문자 ${formatCount(r.visitors)}명` : null].filter(Boolean).join(" / ")}
                    </span>
                  )}
                </span>
                <span className={local.rankValue}>
                  <strong>
                    {formatCount(r[b.metric])}
                    {unit}
                  </strong>
                  <span>{shares[i]}%</span>
                </span>
              </div>
              <span className={local.meter} aria-hidden="true">
                <span style={{ "--share": `${shares[i]}%` } as CSSProperties} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ── 토큰 설정 안내 · 출처 ──────────────────────────────

function SetupGuide() {
  return (
    <section className={styles.panel} aria-labelledby="insights-setup">
      <h2 className={styles.panelTitle} id="insights-setup">
        방문자 통계를 보려면 Vercel 토큰이 필요합니다
      </h2>
      <p className={styles.hint}>최고 관리자가 한 번만 하면 됩니다. 토큰은 서버에만 두고 이 화면에도 보이지 않습니다.</p>
      <ol className={local.steps}>
        <li>
          Vercel 에 로그인해{" "}
          <a href={VERCEL_TOKENS_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
            계정 설정 › Tokens ↗
          </a>
          를 엽니다.
        </li>
        <li>
          토큰 이름은 알아보기 쉽게(예: 은평 인사이트 읽기) 적고, 범위(Scope)는 팀 <strong>{VERCEL_TEAM_NAME}</strong> 를 고릅니다. 프로젝트를 고르는 칸이 있으면{" "}
          <strong>{VERCEL_PROJECT_NAME}</strong> 하나만 고릅니다. Full Account 는 고르지 않습니다.
        </li>
        <li>만료일은 1년처럼 기한을 두고 Create 를 누릅니다. 토큰 값은 이때 한 번만 보이니 바로 다음 단계에 붙여 넣고, 메신저, 메일, 문서에는 남기지 않습니다.</li>
        <li>
          <a href={VERCEL_ENV_SETTINGS_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
            프로젝트 {VERCEL_PROJECT_NAME} › Settings › Environment Variables ↗
          </a>
          에서 이름 <code>{INSIGHTS_TOKEN_ENV}</code>, 값은 방금 토큰, 환경 <strong>Production</strong>, <strong>Sensitive</strong> 켜고 저장합니다. 이름 앞에 NEXT_PUBLIC_ 를 붙이지 않습니다.
        </li>
        <li>저장했다고 알려 주시면 다시 배포는 개발 쪽에서 합니다. 배포가 끝나면 이 화면에 통계가 보입니다.</li>
      </ol>
      <p className={local.note}>
        나중에 &lsquo;토큰이 맞지 않거나 만료됐습니다&rsquo;가 보이면: 만료됐으면 새로 만들어 같은 이름으로 바꿔 넣고 다시 배포합니다(배포는 개발 쪽에 알려 주세요). 프로젝트
        하나만 고른 토큰이면 범위를 팀 전체(All Projects)로 다시 만듭니다. 토큰이 새어 나간 것 같으면 Tokens 화면에서 바로 지우고 새로 만듭니다.
      </p>
    </section>
  );
}

/** 데이터 출처·세는 방식 — 권한 확인 뒤에만(미리 만든 화면에 넣지 않는다), 토큰이 없어도 보이는 고정 안내 */
function SourceNote() {
  return (
    <section className={styles.panel} aria-labelledby="insights-source">
      <h2 className={styles.panelTitle} id="insights-source">
        숫자를 읽을 때
      </h2>
      <ul className={local.notes}>
        <li>
          데이터 출처: Vercel Web Analytics. {INSIGHTS_START_DATE} 밤부터 모았고, 이전 기간과의 비교는 하루 내내 모은 {INSIGHTS_COMPARE_START_DATE}부터 합니다.
        </li>
        <li>Vercel 에 몇 분 늦게 들어올 수 있고, 이 화면은 같은 숫자를 5분 동안 다시 씁니다.</li>
        <li>자동화 접속(검색 로봇 등)과 관리자 화면 방문은 세지 않습니다.</li>
        <li>방문자는 쿠키 없이 세는 방식이라 같은 사람이 다른 날 다시 오면 다시 셀 수 있습니다.</li>
      </ul>
      <p className={local.sourceLink}>
        <a href={VERCEL_ANALYTICS_DASHBOARD_URL} target="_blank" rel="noopener noreferrer" className={local.inlineLink}>
          Vercel에서 자세히 보기 ↗
        </a>
      </p>
    </section>
  );
}
