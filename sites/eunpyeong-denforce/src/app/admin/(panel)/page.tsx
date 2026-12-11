import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "@/components/admin/AdminLink";
import { AdminLoading, PageTitle } from "@/components/admin/PageTitle";
import { SyncNowPanel, type SyncRowView } from "@/components/admin/SyncNowPanel";
import styles from "@/components/admin/admin.module.css";
import { ADMIN_PAGE_MAP } from "@/config/admin-pages";
import { PRIVACY_PAGE_ENABLED } from "@/config/site";
import { NEWS_CATEGORY_LABEL } from "@/data/news";
import { POSTING_PLATFORM_LABEL } from "@/data/postings";
import { formatKstDateTime } from "@/lib/admin/accounts";
import { instagramAlerts, kflAlerts, numberAlerts, reviewAlerts, rosterAlerts, siteGapAlerts, sortAlerts, type AdminAlert, type AlertLevel } from "@/lib/admin/alerts";
import { requireAdminPage } from "@/lib/admin/auth";
import { adminUserIds } from "@/lib/admin/review";
import { isPendingReview } from "@/lib/admin/roles";
import { SYNC_JOBS } from "@/lib/admin/sync-now";
import { formatKickoff, formatPostDate } from "@/lib/format";
import type { NewsCategory, PostingPlatform } from "@/types";
import { runSyncNow } from "./actions";
import local from "./dashboard.module.css";

export const metadata: Metadata = { title: "대시보드" };

const LEVEL_LABEL: Record<AlertLevel, string> = { warn: "꼭 확인", check: "확인", info: "참고" };

export default function DashboardPage() {
  return (
    <>
      {/* 새 글 쓰기 같은 빠른 작업 버튼은 두지 않는다 — 각 메뉴의 목록에서 '추가' (소유자 판단) */}
      <PageTitle title="대시보드" description="저장한 내용은 홈페이지에 바로 반영됩니다 (늦어도 1분 이내)." />
      <Suspense fallback={<AdminLoading />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

/**
 * 연맹 기록 수집 알림 (명세 2.7) — 활성 리그의 우리 경기와 확인할 출전 줄.
 * 표가 없거나(마이그레이션 전) 못 읽으면 이 알림만 건너뛴다
 */
async function kflAlertsFor(supabase: Awaited<ReturnType<typeof requireAdminPage>>["supabase"], now: Date): Promise<AdminAlert[]> {
  const [state, leagues] = await Promise.all([
    supabase
      .from("kfl_sync_state")
      .select("last_run_at, last_ok_at, last_error, last_warning, last_list_at, shape_error_at, paused_until, club_roster_changed_at, club_roster_ack_at")
      .eq("id", 1)
      .maybeSingle(),
    supabase.from("kfl_leagues").select("league_seq, season, stats_live").eq("active", true),
  ]);
  if (state.error || leagues.error) return [];
  const seqs = (leagues.data ?? []).map((l) => l.league_seq);
  const games = seqs.length
    ? await supabase.from("kfl_games").select("state, kickoff, match_id, applied_hash").in("league_seq", seqs).eq("is_ours", true)
    : { data: [], error: null };
  if (games.error) return [];
  const ids = (games.data ?? []).map((g) => g.match_id).filter(Boolean);
  const review = ids.length
    ? await supabase.from("match_appearances").select("id", { count: "exact", head: true }).in("match_id", ids).eq("link", "review")
    : { count: 0, error: null };
  if (review.error) return [];
  const st = state.data;
  return kflAlerts({
    state: st
      ? {
          lastRunAt: st.last_run_at,
          lastOkAt: st.last_ok_at,
          lastError: st.last_error,
          lastWarning: st.last_warning,
          lastListAt: st.last_list_at,
          shapeErrorAt: st.shape_error_at,
          pausedUntil: st.paused_until,
          clubRosterChangedAt: st.club_roster_changed_at,
          clubRosterAckAt: st.club_roster_ack_at,
        }
      : null,
    games: (games.data ?? []).map((g) => ({ state: g.state, kickoff: g.kickoff, recorded: Boolean(g.applied_hash && g.match_id) })),
    reviewRows: review.count ?? 0,
    leagues: (leagues.data ?? []).map((l) => ({ season: l.season, statsLive: l.stats_live })),
    now,
  });
}

type SyncStateRow = { last_run_at: string | null; last_ok_at: string | null; last_error: string | null };

/** 자동 동기화 (D-103) — 서버 함수마다 실행 상태 한 줄(id=1, 관리자 읽기 RLS). 못 읽은 표는 '불러오지 못함' */
async function SyncSection({ supabase }: { supabase: Awaited<ReturnType<typeof requireAdminPage>>["supabase"] }) {
  const states = await Promise.all(
    SYNC_JOBS.map((j) => supabase.from(j.stateTable).select("last_run_at, last_ok_at, last_error").eq("id", 1).maybeSingle<SyncStateRow>()),
  );
  const at = (iso: string | null | undefined, failed: boolean) => (failed ? "불러오지 못함" : iso ? formatKstDateTime(iso) : "아직 없음");
  const rows: SyncRowView[] = SYNC_JOBS.map((j, i) => {
    const { data, error } = states[i];
    return { job: j.job, label: j.label, lastRun: at(data?.last_run_at, Boolean(error)), lastOk: at(data?.last_ok_at, Boolean(error)), lastError: data?.last_error ?? null };
  });
  return <SyncNowPanel rows={rows} action={runSyncNow} />;
}

/** 오늘 날짜 (한국 시간, YYYY-MM-DD) */
function kstToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

async function Dashboard() {
  const ctx = await requireAdminPage();
  const { supabase } = ctx;
  const now = new Date();
  const count = async (table: string, filter?: { column: string; value: boolean }) => {
    let q = supabase.from(table).select("*", { count: "exact", head: true });
    if (filter) q = q.eq(filter.column, filter.value);
    const { count } = await q;
    return count ?? 0;
  };

  const [players, staff, news, settings, upcoming, scheduled, recentNews, recentPostings, newsTotal, postingsShown, sponsors, matches, privacy, draftPostings, admins, igState, igOpen] = await Promise.all([
    supabase.from("players").select("id, name, number, is_active, photo_url"),
    supabase.from("staff").select("id, name, role"),
    supabase.from("news_posts").select("title, date, category, published, created_by"),
    supabase.from("club_settings").select("venue_transit, venue_parking, contact_email, contact_phone").eq("id", 1).maybeSingle(),
    supabase
      .from("matches")
      .select("id, kickoff, opponent, is_home, round, competition")
      .eq("status", "scheduled")
      .gte("kickoff", now.toISOString())
      .order("kickoff")
      .limit(3),
    // 알림용 — 공개 경기 일정과 같은 기준(상태 '예정', BR-003). 시간이 지난 '예정' 경기는 결과 입력 알림
    supabase.from("matches").select("kickoff").eq("status", "scheduled"),
    supabase.from("news_posts").select("id, title, category, date, published").order("created_at", { ascending: false }).limit(5),
    supabase.from("postings").select("id, title, platform, posted_on, published").order("created_at", { ascending: false }).limit(5),
    count("news_posts"),
    count("postings", { column: "published", value: true }),
    count("sponsors"),
    count("matches"),
    // 개인정보처리방침 — 바꾼 값만 저장되므로 행이 있으면 본문을 쓴 것 (행이 없으면 '준비 중')
    supabase.from("site_content").select("key").eq("key", "privacy.body").maybeSingle(),
    // 검토 대기 (D-057) — 미디어 계정이 올린 비공개 글
    supabase.from("postings").select("published, created_by").eq("published", false),
    adminUserIds(ctx),
    // 인스타그램 자동 반영 (D-065) — 실행 상태, 확인할 것/실패
    supabase.from("instagram_sync_state").select("last_ok_at, last_error, last_warning").eq("id", 1).maybeSingle(),
    supabase.from("instagram_posts").select("status").in("status", ["review", "error"]),
  ]);

  const kfl = await kflAlertsFor(supabase, now);
  const playerRows = players.data ?? [];
  const activePlayers = playerRows.filter((p) => p.is_active);
  const lite = playerRows.map((p) => ({ id: p.id, name: p.name, number: p.number, isActive: p.is_active, hasPhoto: Boolean(p.photo_url) }));
  // 하나라도 못 읽으면 잘못된 알림(예: '명단에 없음')을 띄우지 않게 그 알림은 건너뛰고 안내한다
  // 검토 대기 판단에 쓰는 관리자 ID 목록(admins)을 못 읽어도 알림을 만들지 않는다
  const failed = [players, staff, news, settings, upcoming, scheduled, privacy, draftPostings, igState, igOpen].some((r) => r.error) || admins === null;
  const igRows = igOpen.data ?? [];
  const newsRows = news.data ?? [];
  const pendingNews = newsRows.filter((n) => isPendingReview(n, admins)).length;
  const scheduledRows = scheduled.data ?? [];
  const alerts: AdminAlert[] = failed
    ? []
    : sortAlerts([
        ...reviewAlerts({ news: pendingNews, postings: (draftPostings.data ?? []).filter((p) => isPendingReview(p, admins)).length }),
        ...rosterAlerts({ news: newsRows, players: lite, staff: staff.data ?? [], today: kstToday(now) }),
        ...numberAlerts(lite),
        ...instagramAlerts({
          lastOkAt: igState.data?.last_ok_at ?? null,
          lastError: igState.data?.last_error ?? null,
          lastWarning: igState.data?.last_warning ?? null,
          review: igRows.filter((r) => r.status === "review").length,
          errors: igRows.filter((r) => r.status === "error").length,
          now,
        }),
        ...kfl,
        ...siteGapAlerts({
          upcomingMatches: scheduledRows.length,
          pastScheduled: scheduledRows.filter((m) => new Date(m.kickoff) < now).length,
          venueTransit: Boolean(settings.data?.venue_transit),
          venueParking: Boolean(settings.data?.venue_parking),
          contactEmail: Boolean(settings.data?.contact_email),
          contactPhone: Boolean(settings.data?.contact_phone),
          // 검토 대기 글은 위 알림으로 따로 알린다
          draftNews: newsRows.filter((n) => !n.published).length - pendingNews,
          activeWithoutPhoto: activePlayers.filter((p) => !p.photo_url).length,
          // 개인정보처리방침 페이지를 꺼 두면 '준비 중' 알림도 띄우지 않는다 (D-055)
          privacyWritten: !PRIVACY_PAGE_ENABLED || Boolean(privacy.data),
        }),
      ]);

  const pending = alerts.filter((a) => a.level !== "info").length;

  const stats = [
    { href: "/admin/players", label: "활동 선수", value: activePlayers.length },
    { href: "/admin/staff", label: "코칭스태프/프런트", value: staff.data?.length ?? 0 },
    { href: "/admin/news", label: "구단소식", value: newsTotal },
    { href: "/admin/postings", label: "포스팅 (공개)", value: postingsShown },
    { href: "/admin/matches", label: "경기", value: matches },
    { href: "/admin/sponsors", label: "스폰서", value: sponsors },
  ];

  return (
    <>
      <section className={`${styles.panel} ${local.todo}`} aria-labelledby="todo-title">
        <div className={local.panelHead}>
          <h2 className={styles.panelTitle} id="todo-title">
            할 일 / 알림
          </h2>
          {pending > 0 && <span className={local.count}>{pending}건 확인 필요</span>}
        </div>
        {failed ? (
          <p className={styles.formMessage} role="alert">
            알림을 만들 자료를 불러오지 못했습니다. 새로고침해 주세요.
          </p>
        ) : alerts.length === 0 ? (
          <p className={styles.hint}>지금 처리할 일이 없습니다.</p>
        ) : (
          <ul className={local.alerts}>
            {alerts.map((a, i) => (
              <li key={i}>
                {/* 알림 한 줄 전체가 바로가기 — 휴대폰에서는 바로가기 이름을 숨기고 화살표만 */}
                <Link href={a.href} className={local.alert} target={a.href.startsWith("/admin") ? undefined : "_blank"}>
                  <span className={`${local.level} ${local[a.level]}`}>{LEVEL_LABEL[a.level]}</span>
                  <span className={local.alertText}>
                    <strong>{a.title}</strong>
                    {a.detail && <span>{a.detail}</span>}
                  </span>
                  <span className={local.alertAction}>
                    <span className={local.actionLabel}>{a.action} </span>→
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className={local.note}>선수/스태프 알림은 최근 6개월 구단뉴스의 영입/이적 글 기준입니다.</p>
      </section>

      <div className={local.grid}>
        <div className={local.cell}>
          <section className={styles.panel}>
            <div className={local.panelHead}>
              <h2 className={styles.panelTitle}>다음 경기</h2>
              <span className={local.headLinks}>
                {/* 경기 날 경기장에서 바로 (D-104) */}
                <Link href="/admin/live" className={local.more}>
                  실시간 점수 →
                </Link>
                <Link href="/admin/matches" className={local.more}>
                  전체 →
                </Link>
              </span>
            </div>
            {upcoming.data && upcoming.data.length > 0 ? (
              <ul className={local.list}>
                {upcoming.data.map((m) => {
                  const { date, time } = formatKickoff(m.kickoff);
                  return (
                    <li key={m.id}>
                      <Link href={`/admin/matches/${m.id}`}>
                        <strong>
                          {m.is_home ? "홈" : "원정"} vs {m.opponent}
                        </strong>
                        <span>
                          {date} {time}
                          {m.round && ` / ${m.round}`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.hint}>
                예정된 경기가 없습니다. <Link href="/admin/matches/new">경기 추가 →</Link>
              </p>
            )}
          </section>
        </div>

        <div className={local.cell}>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>한눈에 보기</h2>
            <div className={local.stats}>
              {stats.map((s) => (
                <Link key={s.href} href={s.href} className={local.stat}>
                  <span>{s.label}</span>
                  <strong>{s.value}</strong>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <div className={local.cell}>
          <section className={styles.panel}>
            <div className={local.panelHead}>
              <h2 className={styles.panelTitle}>최근 소식</h2>
              <Link href="/admin/news" className={local.more}>
                전체 →
              </Link>
            </div>
            {recentNews.data && recentNews.data.length > 0 ? (
              <ul className={local.list}>
                {recentNews.data.map((n) => (
                  <li key={n.id}>
                    <Link href={`/admin/news/${n.id}`}>
                      <strong>{n.title}</strong>
                      <span>
                        {NEWS_CATEGORY_LABEL[n.category as NewsCategory]} / {formatPostDate(n.date)}
                        {!n.published && " / 비공개"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.hint}>등록된 소식이 없습니다.</p>
            )}
          </section>
        </div>

        <div className={local.cell}>
          <section className={styles.panel}>
            <div className={local.panelHead}>
              <h2 className={styles.panelTitle}>최근 포스팅</h2>
              <Link href="/admin/postings" className={local.more}>
                전체 →
              </Link>
            </div>
            {recentPostings.data && recentPostings.data.length > 0 ? (
              <ul className={local.list}>
                {recentPostings.data.map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/postings/${p.id}`}>
                      <strong>{p.title}</strong>
                      <span>
                        {POSTING_PLATFORM_LABEL[p.platform as PostingPlatform]} / {formatPostDate(p.posted_on)}
                        {!p.published && " / 숨김"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.hint}>등록된 포스팅이 없습니다.</p>
            )}
          </section>
        </div>
      </div>

      <SyncSection supabase={supabase} />

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>페이지별 고치는 곳</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>홈페이지 페이지</th>
                <th>관리자에서 고치는 곳</th>
                <th>
                  <span className="sr-only">페이지 보기</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_PAGE_MAP.map((pg) => (
                <tr key={pg.label}>
                  <td>{pg.label}</td>
                  <td>
                    {pg.edit ? (
                      <Link href={pg.edit.href} className={styles.rowLink}>
                        {pg.edit.label}
                      </Link>
                    ) : (
                      <span className={styles.hint}>관리자 개편 {pg.later}에서 추가</span>
                    )}
                  </td>
                  <td>
                    <Link href={pg.view} target="_blank" className={local.more}>
                      보기 ↗
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
