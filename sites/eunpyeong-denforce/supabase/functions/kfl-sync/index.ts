// 연맹 결과기록지 자동 수집 (D-082, 명세 docs/KFL_RECORDS_SPEC.md 2.4) — Supabase 예약 실행(pg_cron)이 30분마다 부른다. AI 를 쓰지 않는다.
// 하루 한 번 일정표 전체(45경기 스코어 → kfl_games, 순위 standings) + 구단 페이지 명단, 그리고 확인할 때가 된 우리 경기의 결과기록지,
// 끝났을 텐데 스코어가 빈 다른 팀 경기의 일정표 쪽(→ 순위, D-105. 요청 수는 poll_count 로 따로 세어 우리 경기 30분 확인 몫을 줄이지 않는다)
// → 검산 → match_appearances / matches / kfl_games. 쓰기는 서버 키로만(D-065). 호출 확인: x-sync-secret = Vault kfl_sync_secret.
// 본문 { "dry": true } 이면 읽기와 계획만 하고 요청 수 말고는 쓰지 않은 채 계획 JSON 을 돌려준다(첫 배포 확인용).
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { BudgetExhausted, CLUB_PAGE, Fetcher, KflRequestError, pauseUntil, schedulePath, seoulDay, sheetPath } from "./fetcher.ts";
import { KflShapeError } from "./html.ts";
import {
  FIRST_CHECK_AFTER_MS,
  kickoffChangeNote,
  linkMatch,
  LIST_POLL_DAY_MAX,
  nextCheckAt,
  NOTE_MAX,
  planResult,
  planStandings,
  prependNote,
  RECHECKS,
  resultPollDue,
  resultPollPages,
  standingsFromGames,
  type Appearance,
  type PlayerLite,
  type ResultPlan,
  type SiteMatch,
} from "./plan.ts";
import { parseClubRoster, parseSchedulePage, type KflListGame } from "./schedule.ts";
import { applySubset, checkSheet, isFinished, parseSheet, type Side } from "./sheet.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const BY = "kfl-sync";
const LOCK_MS = 5 * 60_000;
const LIST_EVERY_MS = 20 * 3_600_000;
const MAX_PAGES = 10;
const SNAPSHOTS_KEPT = 2;

type Db = ReturnType<typeof createClient>;
type GameDb = {
  league_seq: number;
  game_number: number;
  home_club: string;
  away_club: string;
  kickoff: string;
  venue: string;
  list_page: number;
  home_score: number | null;
  away_score: number | null;
  is_ours: boolean;
  match_id: string | null;
  state: string;
  seen_hash: string | null;
  applied_hash: string | null;
  rechecks_left: number;
  fails: number;
  note: string | null;
  next_check_at: string | null;
};
type League = { league_seq: number; league_type: number; season: string; competition: string; stats_live: boolean };
type Club = { club_id: string; fed_name: string; name: string; is_us: boolean };
type AppDb = {
  shirt_number: number;
  sheet_name: string;
  link: Appearance["link"];
  player_id: string | null;
  suggested_player_id: string | null;
  started: boolean;
  bench: boolean;
  yellow_minutes: Array<number | null>;
  red_minutes: Array<number | null>;
  goal_minutes: Array<number | null>;
  own_goal_minutes: Array<number | null>;
  note: string | null;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
}

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const toApp = (r: AppDb): Appearance => ({
  shirtNumber: r.shirt_number,
  sheetName: r.sheet_name,
  link: r.link,
  playerId: r.player_id,
  suggestedPlayerId: r.suggested_player_id,
  started: r.started,
  bench: r.bench,
  yellowMinutes: r.yellow_minutes,
  redMinutes: r.red_minutes,
  goalMinutes: r.goal_minutes,
  ownGoalMinutes: r.own_goal_minutes,
  note: r.note,
});
const fromApp = (matchId: string, a: Appearance) => ({
  match_id: matchId,
  shirt_number: a.shirtNumber,
  sheet_name: a.sheetName.slice(0, 40),
  link: a.link,
  player_id: a.playerId,
  suggested_player_id: a.suggestedPlayerId,
  started: a.started,
  bench: a.bench,
  yellow_minutes: a.yellowMinutes,
  red_minutes: a.redMinutes,
  goal_minutes: a.goalMinutes,
  own_goal_minutes: a.ownGoalMinutes,
  note: a.note ? a.note.slice(0, 300) : null,
  updated_by: BY,
});

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!SUPABASE_URL || !SERVICE_KEY) return json({ error: "server not configured" }, 500);
  const db: Db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const secret = req.headers.get("x-sync-secret") ?? "";
  if (!/^[0-9a-f]{64}$/.test(secret)) return json({ error: "unauthorized" }, 401);
  const { data: ok } = await db.rpc("kfl_sync_secret_ok", { p_secret: secret });
  if (ok !== true) return json({ error: "unauthorized" }, 401);
  const body = (await req.json().catch(() => ({}))) as { dry?: boolean };
  const dry = body?.dry === true;

  const startedAt = Date.now();
  const now = new Date(startedAt);
  const nowIso = now.toISOString();
  const state = (await must(db.from("kfl_sync_state").select("*").eq("id", 1).single(), "상태 읽기")) as Record<string, unknown>;

  // 잠금 — 다른 실행이 5분 안에 시작했으면 끝낸다 (dry 는 잠그지 않는다)
  if (!dry) {
    const running = state.running_since ? Date.parse(String(state.running_since)) : 0;
    if (running && startedAt - running < LOCK_MS) return json({ ok: true, skipped: "running" });
    const { data: locked } = await db
      .from("kfl_sync_state")
      .update({ running_since: nowIso })
      .eq("id", 1)
      .or(`running_since.is.null,running_since.lt."${new Date(startedAt - LOCK_MS).toISOString()}"`)
      .select("id");
    if (!locked?.length) return json({ ok: true, skipped: "running" });
  }

  const today = seoulDay(startedAt);
  const dayCount = state.req_day === today ? Number(state.req_count ?? 0) : 0;
  /** 오늘 요청 중 다른 팀 결과 확인(D-105) 몫 — req_count 에 들어 있고, 따로도 센다 */
  const pollDayCount = state.req_day === today ? Number(state.poll_count ?? 0) : 0;
  /** 이번 실행의 다른 팀 결과 확인 요청 수 */
  let pollRun = 0;
  const fetcher = new Fetcher({ fetch: (u, i) => fetch(u, i), now: () => Date.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), dayCount, startedAt });
  const warnings: string[] = [];
  const plan: Record<string, unknown> = { dry, games: 0, ours: 0, actions: [] as unknown[] };
  const actions = plan.actions as unknown[];
  const finalState: Record<string, unknown> = {};
  let failStreak = Number(state.fail_streak ?? 0);
  /** 이번 실행에 연맹 요청 실패(403/429/5xx/네트워크)가 있었음 — 요청을 멈추고 지수로 쉰다 */
  let requestFailed = false;
  const markRequestFailed = () => {
    if (requestFailed) return;
    requestFailed = true;
    failStreak = Math.min(failStreak + 1, 20);
    finalState.paused_until = pauseUntil(failStreak, startedAt);
  };
  /** 예산이 끝나 멈출 때도 그때까지 읽은 경기 값을 쓰려고 (try 안에서 정해진다) */
  const flushRef: { fn: () => Promise<void> } = { fn: async () => {} };
  let shapeOk = false;

  const finish = async (extra: Record<string, unknown>) => {
    const reqCount = dayCount + fetcher.count;
    if (dry) {
      await db.from("kfl_sync_state").update({ req_day: today, req_count: reqCount, poll_count: pollDayCount + pollRun }).eq("id", 1);
      return;
    }
    await db
      .from("kfl_sync_state")
      .update({
        running_since: null,
        last_run_at: nowIso,
        req_day: today,
        req_count: reqCount,
        poll_count: pollDayCount + pollRun,
        // 요청 실패가 한 번이라도 있었으면 0 으로 되돌리지 않는다
        fail_streak: requestFailed ? failStreak : fetcher.anyOk ? 0 : failStreak,
        last_warning: warnings.length ? warnings.join(" / ").slice(0, 500) : null,
        ...(shapeOk ? { shape_error_at: null } : {}),
        ...finalState,
        ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v !== undefined)),
      })
      .eq("id", 1);
  };

  try {
    if (state.paused_until && Date.parse(String(state.paused_until)) > startedAt) {
      await finish({});
      return json({ ok: true, skipped: "paused", until: state.paused_until });
    }

    const league = (await must(
      db.from("kfl_leagues").select("league_seq, league_type, season, competition, stats_live").eq("active", true).order("league_seq", { ascending: false }).limit(1),
      "리그 읽기",
    )) as League[];
    if (!league.length) throw new Error("활성 리그 없음");
    const L = league[0];
    const clubs = (await must(db.from("kfl_clubs").select("club_id, fed_name, name, is_us"), "구단 읽기")) as Club[];
    const us = clubs.find((c) => c.is_us);
    if (!us) throw new Error("우리 구단(kfl_clubs.is_us) 없음");
    const clubNames = new Map(clubs.map((c) => [c.club_id, c.name]));
    const games = new Map(
      ((await must(db.from("kfl_games").select("*").eq("league_seq", L.league_seq), "경기 읽기")) as GameDb[]).map((g) => [g.game_number, g]),
    );
    /** 실행 시작 때 이미 있던 경기 행 — 끝에 update / insert 를 가른다 */
    const existing = new Set(games.keys());
    const matches = (await must(
      db.from("matches").select("id, competition, opponent, kickoff, status, score_us, score_them, scorers").eq("competition", L.competition),
      "사이트 경기 읽기",
    )) as Array<{ id: string; competition: string; opponent: string; kickoff: string; status: "scheduled" | "finished"; score_us: number | null; score_them: number | null; scorers: string | null }>;
    const siteMatches: SiteMatch[] = matches.map((m) => ({ id: m.id, competition: m.competition, opponent: m.opponent, kickoff: m.kickoff, status: m.status, scoreUs: m.score_us, scoreThem: m.score_them, scorers: m.scorers }));

    // 읽은 일정표 쪽 (이번 실행)
    const pages = new Map<number, KflListGame[]>();
    let scoresChanged = false;
    const gameUpserts = new Map<number, Partial<GameDb> & { league_seq: number; game_number: number }>();
    const touch = (n: number, values: Partial<GameDb>) => gameUpserts.set(n, { ...(gameUpserts.get(n) ?? { league_seq: L.league_seq, game_number: n }), ...values });
    /** 모은 kfl_games 값을 쓴다 — 기존 행은 바뀐 칸만 update, 새 행(일정표에서 처음 본 경기)은 insert. 예산이 끝나 멈출 때도 부른다 */
    const flushGames = async () => {
      if (dry) return;
      for (const r of gameUpserts.values()) {
        const row = { ...r, ...(typeof r.note === "string" ? { note: r.note.slice(0, NOTE_MAX) } : {}), updated_by: BY };
        if (existing.has(r.game_number)) {
          const { league_seq: _l, game_number: _n, ...values } = row;
          void _l;
          void _n;
          await must(db.from("kfl_games").update(values).eq("league_seq", L.league_seq).eq("game_number", r.game_number), "경기 갱신");
        } else {
          await must(db.from("kfl_games").insert(row), "경기 넣기");
          existing.add(r.game_number);
        }
      }
      gameUpserts.clear();
    };
    flushRef.fn = flushGames;

    /** 일정표 한 쪽을 읽어 kfl_games 값으로 */
    const readPage = async (page: number) => {
      const p = parseSchedulePage(await fetcher.get(schedulePath(L.league_seq, L.league_type, page)), page);
      shapeOk = true;
      pages.set(page, p.games);
      for (const g of p.games) {
        const old = games.get(g.gameNumber);
        const isOurs = g.homeClub.toLowerCase() === us.club_id || g.awayClub.toLowerCase() === us.club_id;
        const [hs, as] = g.score ?? [null, null];
        if (!old || old.home_score !== hs || old.away_score !== as) scoresChanged = true;
        const values: Partial<GameDb> = {
          home_club: g.homeClub,
          away_club: g.awayClub,
          kickoff: g.kickoff,
          venue: g.venue.slice(0, 60),
          list_page: page,
          home_score: hs,
          away_score: as,
          is_ours: isOurs,
          // 다른 팀 경기: 저장된 쪽에서 사라졌던 표시(결과 확인을 쉼)를 다시 보이면 푼다. 우리 경기 fails 는 확인 차례(D-104) 몫이라 그대로
          ...(old && !isOurs && old.fails > 0 ? { fails: 0 } : {}),
        };
        // 연맹 팀 이름 변경 경고 (사이트 이름, fed_name 은 바꾸지 않는다)
        for (const [club, fedName] of [
          [g.homeClub, g.homeName],
          [g.awayClub, g.awayName],
        ]) {
          const c = clubs.find((x) => x.club_id === club.toLowerCase());
          if (c && fedName && c.fed_name.replace(/\s/g, "") !== fedName.replace(/\s/g, "")) warnings.push(`연맹 팀 이름 변경: ${c.club_id} '${c.fed_name}' → '${fedName}' (사이트 이름은 그대로, 관리자 확인)`);
        }
        if (!old && isOurs) {
          // 처음 보는 우리 경기 — 이미 지난 경기(1R 등)는 바로 확인, 나머지는 kickoff + 2시간
          const due = Date.parse(g.kickoff) + FIRST_CHECK_AFTER_MS;
          values.next_check_at = new Date(Math.max(due <= startedAt ? startedAt : due, 0)).toISOString();
        }
        if (old && isOurs && old.kickoff !== g.kickoff && old.match_id) {
          const site = matches.find((m) => m.id === old.match_id)?.kickoff ?? null;
          const note = kickoffChangeNote(old.kickoff, g.kickoff, site);
          if (note) {
            values.note = prependNote(old.note, [note]);
            values.state = "review";
          }
        }
        touch(g.gameNumber, values);
        if (old) Object.assign(old, values);
        else games.set(g.gameNumber, { league_seq: L.league_seq, game_number: g.gameNumber, match_id: null, state: "waiting", seen_hash: null, applied_hash: null, rechecks_left: 0, fails: 0, note: null, next_check_at: values.next_check_at ?? null, ...values } as GameDb);
      }
      return p.hasNext;
    };

    // ── 하루 한 번 전체 갱신 ──
    const lastList = state.last_list_at ? Date.parse(String(state.last_list_at)) : 0;
    const seoulHour = new Date(startedAt + 9 * 3_600_000).getUTCHours();
    const fullDue = state.list_due === true || (startedAt - lastList >= LIST_EVERY_MS && seoulHour >= 6) || !lastList;
    /** 오늘(서울) 이미 일정표 전체를 읽었나 — 전체 다시 읽기 / 구단 페이지는 하루 한 번만 (총괄 검증 be02f9b) */
    const listedToday = lastList > 0 && seoulDay(lastList) === today;
    let fullDone = false;
    /** 일정표 줄 모양 오류 — 우리 경기 확인은 계속하되 이번 실행은 순위를 계산하지 않는다 */
    let listShapeError = false;
    if (fullDue) {
      let page = 1;
      let complete = false;
      for (; page <= MAX_PAGES; page++) {
        if (!fetcher.canRequest()) break;
        try {
          if (!(await readPage(page))) {
            complete = true;
            break;
          }
        } catch (e) {
          if (e instanceof KflShapeError) {
            listShapeError = true;
            finalState.shape_error_at = nowIso;
            warnings.push(`일정표 ${page}쪽 모양 오류: ${e.message}`);
            break;
          }
          if (e instanceof KflRequestError) {
            markRequestFailed();
            warnings.push(e.message);
            break;
          }
          throw e;
        }
      }
      if (complete) {
        // last_list_at / list_due 는 순위까지 끝난 뒤에 (아래) — 중간에 멈추면 다음 실행에서 일정표를 다시
        fullDone = true;
        // 연결 안 된 우리 경기
        for (const g of games.values()) {
          if (!g.is_ours || g.match_id) continue;
          const r = linkMatch({ kickoff: g.kickoff, homeClub: g.home_club, awayClub: g.away_club }, us.club_id, clubNames, L.competition, siteMatches);
          if ("matchId" in r && ![...games.values()].some((x) => x.match_id === r.matchId)) {
            g.match_id = r.matchId;
            touch(g.game_number, { match_id: r.matchId });
          } else if ("note" in r && !(g.note ?? "").includes(r.note)) {
            g.note = prependNote(g.note, [r.note]);
            touch(g.game_number, { note: g.note, state: "review" });
          }
        }
      }
    }
    plan.games = games.size;
    plan.ours = [...games.values()].filter((g) => g.is_ours).length;

    // ── 확인할 때가 된 우리 경기 ──
    const due = [...games.values()]
      .filter((g) => g.is_ours && g.next_check_at && Date.parse(g.next_check_at) <= startedAt)
      .sort((a, b) => Date.parse(a.next_check_at!) - Date.parse(b.next_check_at!));
    const players = (await must(db.from("players").select("id, name, slug"), "선수 읽기")) as PlayerLite[];
    const byId = new Map(players.map((p) => [p.id, p]));
    const numbers = new Map<number, PlayerLite>();
    for (const n of (await must(db.from("player_season_numbers").select("number, player_id").eq("season", L.season), "번호표 읽기")) as Array<{ number: number; player_id: string }>) {
      const p = byId.get(n.player_id);
      if (p) numbers.set(n.number, p);
    }

    // 처음 본 경기 행을 먼저 쓴다 — 기록지 스냅샷/출전 줄이 kfl_games 를 참조한다(FK)
    await flushGames();

    for (const g of due) {
      if (requestFailed || !fetcher.canRequest()) break;
      try {
        if (!pages.has(g.list_page)) await readPage(g.list_page);
        const listed = pages.get(g.list_page)?.find((x) => x.gameNumber === g.game_number);
        if (!listed) {
          // 쪽은 날짜순이라 일정이 바뀌면 옮겨 간다 — 이번에 전체 일정을 읽지 않았으면 다음 실행에서 다시(하루 한 번).
          // 그 경기는 실패로 미뤄(지수) 매 실행 다시 찾느라 하루 예산을 다 쓰지 않게
          if (!fullDone && !listedToday) finalState.list_due = true;
          const fails = Math.min(g.fails + 1, 99);
          const n = nextCheckAt({ kickoff: g.kickoff, appliedHash: g.applied_hash, rechecksLeft: g.rechecks_left, fails, note: g.note }, now);
          const msg = `일정표에서 경기 ${g.game_number}번을 찾지 못함`;
          touch(g.game_number, {
            fails,
            next_check_at: n.nextCheckAt,
            note: (g.note ?? "").includes(msg) ? g.note : prependNote(g.note, [msg, ...(n.note ? [n.note] : [])]),
            ...(n.review ? { state: "review" } : {}),
          });
          if (!warnings.includes(msg)) warnings.push(msg);
          continue;
        }
        const timing = { kickoff: g.kickoff, appliedHash: g.applied_hash, rechecksLeft: g.rechecks_left, fails: 0, note: g.note };
        /** 대기 중 다음 확인 — 이 경기 요청까지 센 오늘 요청 수(다른 팀 결과 확인 몫은 뺀다, D-105)로 30분/3시간을 가른다 (D-104) */
        const waitNext = () => nextCheckAt({ ...timing, dayRequests: dayCount - pollDayCount + fetcher.count - pollRun }, now);
        /** 지난번 모양 오류(error)였다가 정상으로 읽히면 상태를 되돌린다 */
        // 모양 오류(error)에서 회복: 경기 메모가 있으면(확인할 것이 남음) review, 반영된 경기면 recorded, 아니면 waiting
        // (오류 전 상태를 따로 두지 않으므로 메모로 판단 — 총괄 검증 be02f9b: 메모 있는 review 가 recorded/waiting 으로 떨어지지 않게)
        const recover: Partial<GameDb> = g.state === "error" ? { state: g.note ? "review" : g.applied_hash ? "recorded" : "waiting" } : {};
        if (!listed.score) {
          const n = waitNext();
          touch(g.game_number, { next_check_at: n.nextCheckAt, fails: 0, ...recover, ...(n.note ? { note: prependNote(g.note, [n.note]), state: "review" } : {}) });
          actions.push({ game: g.game_number, wait: "일정표 스코어 없음", next: n.nextCheckAt });
          continue;
        }
        const html = await fetcher.get(sheetPath(g.home_club, g.away_club, L.league_seq, L.league_type, g.game_number));
        const sheet = parseSheet(html);
        shapeOk = true;
        if (!isFinished(listed, sheet)) {
          const n = waitNext();
          touch(g.game_number, { next_check_at: n.nextCheckAt, fails: 0, ...recover });
          actions.push({ game: g.game_number, wait: "기록지 아직", next: n.nextCheckAt });
          continue;
        }
        const side: Side = g.home_club.toLowerCase() === us.club_id ? "home" : "away";
        const oppClub = (side === "home" ? g.away_club : g.home_club).toLowerCase();
        const check = checkSheet(sheet, {
          gameNumber: g.game_number,
          season: L.season,
          ourFedName: us.fed_name,
          opponentFedName: clubs.find((c) => c.club_id === oppClub)?.fed_name ?? null,
          listScore: listed.score,
          us: side,
        });
        const hash = await sha256(applySubset(sheet, side));
        const match = g.match_id ? (siteMatches.find((m) => m.id === g.match_id) ?? null) : null;
        const previous = g.match_id
          ? ((await must(db.from("match_appearances").select("*").eq("match_id", g.match_id), "출전 줄 읽기")) as AppDb[]).map(toApp)
          : [];
        // 관리자가 먼저 끝낸 경기(D-104)에는 골키퍼 실점 줄이 있을 수 있다 — 끝난 경기에만 넣을 수 있음(D-098)
        const gkConceded =
          match?.status === "finished"
            ? ((await must(db.from("match_gk_conceded").select("conceded").eq("match_id", match.id), "골키퍼 실점 읽기")) as Array<{ conceded: number }>).reduce((n, r) => n + r.conceded, 0)
            : 0;
        const p: ResultPlan = planResult({
          game: { matchId: g.match_id, seenHash: g.seen_hash, appliedHash: g.applied_hash, note: g.note },
          match,
          sheet,
          us: side,
          hash,
          check,
          live: L.stats_live,
          numbers,
          players,
          previous,
          gkConceded,
        });
        actions.push({ game: g.game_number, match: g.match_id, check, plan: p });
        if (dry) continue;

        // 원본은 반영 대상 값이 바뀔 때만, 경기당 최근 2개
        if (hash !== g.seen_hash) {
          await must(db.from("kfl_sheet_snapshots").upsert({ league_seq: L.league_seq, game_number: g.game_number, hash, html: html.slice(0, 400000), parsed: sheet }, { onConflict: "league_seq,game_number,hash" }), "스냅샷");
          const snaps = (await must(db.from("kfl_sheet_snapshots").select("hash, fetched_at").eq("league_seq", L.league_seq).eq("game_number", g.game_number).order("fetched_at", { ascending: false }), "스냅샷 읽기")) as Array<{ hash: string }>;
          const old = snaps.slice(SNAPSHOTS_KEPT).map((s) => s.hash);
          if (old.length) await db.from("kfl_sheet_snapshots").delete().eq("league_seq", L.league_seq).eq("game_number", g.game_number).in("hash", old);
        }

        if (p.action === "apply" && match) {
          // 반영 순서: 출전 줄 → 사이트 경기 → 마지막에 kfl_games(applied_hash) — 중간에 끊기면 다음 실행이 같은 계획을 다시(멱등)
          if (p.appearances.remove.length) await must(db.from("match_appearances").delete().eq("match_id", match.id).in("shirt_number", p.appearances.remove), "출전 줄 지우기");
          if (p.appearances.upsert.length) await must(db.from("match_appearances").upsert(p.appearances.upsert.map((a) => fromApp(match.id, a)), { onConflict: "match_id,shirt_number" }), "출전 줄 넣기");
          await must(
            db
              .from("matches")
              .update({ status: "finished", score_us: p.match.scoreUs, score_them: p.match.scoreThem, ...("scorers" in p.match ? { scorers: p.match.scorers } : {}), updated_by: BY })
              .eq("id", match.id),
            "경기 결과",
          );
          const n = nextCheckAt({ ...timing, appliedHash: hash, rechecksLeft: RECHECKS }, now);
          touch(g.game_number, {
            seen_hash: hash,
            applied_hash: hash,
            opp_own_goals: p.oppOwnGoals,
            state: p.state,
            rechecks_left: n.rechecksLeft,
            next_check_at: n.nextCheckAt,
            fails: 0,
            note: p.notes.length ? prependNote(g.note, p.notes) : g.note,
          } as Partial<GameDb>);
        } else if (p.action === "hold") {
          const n = waitNext();
          touch(g.game_number, { seen_hash: hash, state: "review", note: p.notes.length ? prependNote(g.note, p.notes) : g.note, next_check_at: n.nextCheckAt, fails: 0 });
        } else {
          const n = waitNext();
          touch(g.game_number, { seen_hash: hash, next_check_at: n.nextCheckAt, rechecks_left: n.rechecksLeft, fails: 0, ...recover });
        }
      } catch (e) {
        if (e instanceof BudgetExhausted) break;
        if (e instanceof KflRequestError) {
          // 그 경기는 실패로 미루고, 이번 실행은 요청을 멈춘다
          markRequestFailed();
          const fails = Math.min(g.fails + 1, 99);
          const n = nextCheckAt({ kickoff: g.kickoff, appliedHash: g.applied_hash, rechecksLeft: g.rechecks_left, fails, note: g.note }, now);
          touch(g.game_number, { fails, next_check_at: n.nextCheckAt, ...(n.note ? { note: prependNote(g.note, [n.note]), state: "review" } : {}) });
          warnings.push(e.message);
          break;
        }
        if (!(e instanceof KflShapeError)) throw e;
        // 모양이 바뀜 — 그 경기만 오류로, 일부만 반영하지 않는다
        finalState.shape_error_at = nowIso;
        // 일정표 쪽이 안 읽혔으면(기록지가 아니라) 일정표 모양 오류 — 이번 실행은 다른 팀 결과 확인(같은 쪽 다시 요청)과 순위를 건너뛴다
        if (!pages.has(g.list_page)) listShapeError = true;
        const fails = Math.min(g.fails + 1, 99);
        const n = nextCheckAt({ kickoff: g.kickoff, appliedHash: g.applied_hash, rechecksLeft: g.rechecks_left, fails, note: g.note }, now);
        touch(g.game_number, { state: "error", fails, next_check_at: n.nextCheckAt, note: prependNote(g.note, [`연맹 모양 오류: ${e.message}`, ...(n.note ? [n.note] : [])]) });
        actions.push({ game: g.game_number, shapeError: e.message });
      }
    }

    // ── 다른 팀 결과 (D-105): 끝났을 경기의 스코어가 비어 있으면 그 쪽을 — 순위가 다음 날 전체 읽기를 기다리지 않게 ──
    // 우리 경기 확인 뒤(예산 우선), 이번 실행에 이미 읽은 쪽은 건너뛴다. 오늘 이 확인 요청이 LIST_POLL_DAY_MAX 면 멈춘다(따로 센다)
    if (!requestFailed && !listShapeError) {
      const asPoll = (g: GameDb) => ({ kickoff: g.kickoff, homeScore: g.home_score, awayScore: g.away_score, listPage: g.list_page, isOurs: g.is_ours, fails: g.fails });
      const pollPages = resultPollPages([...games.values()].map(asPoll), now);
      for (const page of pollPages) {
        if (pages.has(page)) continue;
        if (requestFailed || !fetcher.canRequest() || pollDayCount + pollRun >= LIST_POLL_DAY_MAX) break;
        const before = fetcher.count;
        try {
          await readPage(page);
        } catch (e) {
          if (e instanceof KflShapeError) {
            listShapeError = true;
            finalState.shape_error_at = nowIso;
            warnings.push(`일정표 ${page}쪽 모양 오류: ${e.message}`);
            break;
          }
          if (e instanceof KflRequestError) {
            markRequestFailed();
            warnings.push(e.message);
            break;
          }
          if (e instanceof BudgetExhausted) break;
          throw e;
        } finally {
          pollRun += fetcher.count - before;
        }
      }
      // 이번 실행에 읽은 쪽에 없는 경기 = 일정이 바뀌어 다른 쪽으로 옮겨 감 → 다음 전체 읽기(그 경기를 다시 보면 fails 0)까지 쉰다.
      // 매 차례 같은 쪽을 헛읽지 않게 (D-105 리뷰). fails 는 다른 팀 경기 행에서 이 표시로만 쓴다
      for (const g of games.values()) {
        const listed = pages.get(g.list_page);
        if (!listed || !resultPollDue(asPoll(g), now) || listed.some((x) => x.gameNumber === g.game_number)) continue;
        g.fails = 1;
        touch(g.game_number, { fails: 1 });
        warnings.push(`일정표 ${g.list_page}쪽에서 다른 팀 경기 ${g.game_number}번이 사라짐 — 다음 전체 읽기까지 결과 확인을 쉰다`);
      }
      if (pollPages.length) plan.resultPoll = { pages: pollPages, read: pollPages.filter((p) => pages.has(p)), requests: pollRun };
    }

    // ── 순위 (BR-034): 일정표를 다 읽었거나 스코어가 바뀌었을 때 ──
    if ((fullDone || scoresChanged) && !listShapeError) {
      const list = [...games.values()].map((g) => ({ homeClub: g.home_club, awayClub: g.away_club, score: g.home_score === null || g.away_score === null ? null : ([g.home_score, g.away_score] as [number, number]) }));
      const { records, unknown } = standingsFromGames(list, clubNames);
      const rows = (await must(db.from("standings").select("id, team, win, draw, loss, goals_for, goals_against").eq("season", L.competition), "순위 읽기")) as Array<{ id: string; team: string; win: number; draw: number; loss: number; goals_for: number; goals_against: number }>;
      const st = planStandings(
        records,
        unknown,
        rows.map((r) => ({ id: r.id, team: r.team, win: r.win, draw: r.draw, loss: r.loss, goalsFor: r.goals_for, goalsAgainst: r.goals_against })),
      );
      if (st.warning) warnings.push(st.warning);
      plan.standings = { updates: st.updates, warning: st.warning };
      if (!dry) {
        for (const u of st.updates) {
          await must(db.from("standings").update({ win: u.win, draw: u.draw, loss: u.loss, goals_for: u.goalsFor, goals_against: u.goalsAgainst, updated_by: BY }).eq("id", u.id), "순위 쓰기");
        }
      }
    }

    // 구단 페이지 명단 (비교 경고용, 시즌 표시 없음) — 맨 끝에, 일정표 전체를 읽은 날(하루 한 번)만.
    // 실패해도 이미 한 반영은 그대로: 모양 오류는 경고만, 요청 실패는 백오프만
    if (fullDone && !listedToday && !dry && !requestFailed && fetcher.canRequest()) {
      try {
        const roster = parseClubRoster(await fetcher.get(CLUB_PAGE));
        const hash = await sha256(JSON.stringify(roster));
        if (state.club_roster_hash !== hash) {
          finalState.club_roster = roster;
          finalState.club_roster_hash = hash;
          if (state.club_roster_hash) finalState.club_roster_changed_at = nowIso;
        }
      } catch (e) {
        if (e instanceof KflShapeError) warnings.push(`구단 페이지 모양 오류: ${e.message}`);
        else if (e instanceof KflRequestError) {
          markRequestFailed();
          warnings.push(`구단 페이지: ${e.message}`);
        } else if (!(e instanceof BudgetExhausted)) throw e;
      }
    }

    if (fullDone && !listShapeError) {
      finalState.last_list_at = nowIso;
      finalState.list_due = false;
    } else if (scoresChanged && listShapeError) finalState.list_due = true;

    await flushGames();
    plan.requests = fetcher.count;
    await finish({ last_ok_at: requestFailed ? undefined : new Date().toISOString(), last_error: requestFailed ? warnings.at(-1) ?? "연맹 요청 실패" : null });
    return json({ ok: true, ...plan, warnings });
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e).slice(0, 500);
    if (e instanceof KflRequestError) markRequestFailed();
    if (e instanceof KflShapeError) finalState.shape_error_at = nowIso;
    // 그때까지 모은 경기 값은 쓴다(실패해도 다음 실행이 같은 일을 다시 — 멱등). last_list_at 은 바꾸지 않는다
    delete finalState.last_list_at;
    delete finalState.list_due;
    try {
      await flushRef.fn();
    } catch (fe) {
      warnings.push(`경기 값 쓰기 실패: ${String(fe instanceof Error ? fe.message : fe).slice(0, 200)}`);
    }
    if (e instanceof BudgetExhausted) {
      plan.requests = fetcher.count;
      await finish({ last_ok_at: new Date().toISOString(), last_error: null });
      return json({ ok: true, budget: message, ...plan, warnings });
    }
    await finish({ last_error: message });
    return json({ ok: false, error: message, ...plan }, 500);
  }
});
