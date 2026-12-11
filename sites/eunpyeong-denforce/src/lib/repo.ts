// 공개 페이지용 데이터 접근 계층. 페이지는 src/data·DB 를 직접 부르지 않고 이 함수들만 쓴다.
// - Supabase 설정이 있으면 DB, 없으면 정적 데이터 (lib/data/*-source.ts)
// - 'use cache' + 태그로 캐시하고, 관리자 저장 시 updateTag(TAGS.x) 로 즉시 갱신된다
// - cacheLife('minutes'): 태그 갱신이 다른 서버 인스턴스에 닿지 않아도 1분 안에 새 데이터로 바뀐다
import { cacheLife, cacheTag } from "next/cache";
import { LEAGUE } from "@/config/league";
import { TEAM_CRESTS, type TeamCrestEntry } from "@/config/team-crests";
import { mergeCrests } from "@/lib/crests";
import { POSITION_ORDER } from "@/data/people";
import { TAGS } from "@/lib/cache-tags";
import type { ListKey } from "@/lib/content/lists";
import { resolveContent } from "@/lib/content/values";
import { dbSource } from "@/lib/data/db-source";
import type { DataSource } from "@/lib/data/source";
import { staticSource } from "@/lib/data/static-source";
import { resolveStatsSeason, withSeasonStats, type StatsSeason } from "@/lib/player-season";
import { byPostedDesc } from "@/lib/postings";
import { byRank, pastLeagues, seasonYear, type PastLeague } from "@/lib/standings";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { GkSeasonStat, KflLeague, Match, NewsCategory, NewsPost, Player, PlayerSeasonStat, Position, Posting, StandingRow } from "@/types";

function source(): DataSource {
  return isSupabaseConfigured() ? dbSource : staticSource;
}

/**
 * 실데이터(DB)를 보여주는 중인지. 연맹 시즌 제목·"자료: 한국풋살연맹" 표기는 이때만 붙인다
 * (정적 자리표시 데이터를 실제 기록처럼 보이게 하지 않는다 — BR-004, BR-008).
 */
export function isLiveData() {
  return isSupabaseConfigured();
}

const byKickoff = (a: Match, b: Match) => a.kickoff.localeCompare(b.kickoff);

// ── 구단 정보 ─────────────────────────────────

export async function getClubSettings() {
  "use cache";
  cacheTag(TAGS.club);
  cacheLife("minutes");
  return source().clubSettings();
}

export async function getHistory() {
  "use cache";
  cacheTag(TAGS.history);
  cacheLife("minutes");
  return source().history();
}

/** 배출 풋살 국가대표 (구단소개 표) — 관리자 › 구단정보에서 고친다 (D-043) */
export async function getNationalTeamAlumni() {
  "use cache";
  cacheTag(TAGS.alumni);
  cacheLife("minutes");
  return source().nationalTeamAlumni();
}

// ── 홈페이지 내용 (관리자 › 홈페이지 내용, D-046) ──

/** 화면에 쓸 값 전체 — 관리자가 바꾼 값, 없으면 코드 기본값 */
export async function getSiteContent() {
  "use cache";
  cacheTag(TAGS.content);
  cacheLife("minutes");
  return resolveContent(await source().siteContent());
}

async function getAllContentItems() {
  "use cache";
  cacheTag(TAGS.contentItems);
  cacheLife("minutes");
  return source().contentItems();
}

/** 목록 하나 — 표시 순서대로 */
export async function getContentList(list: ListKey) {
  return (await getAllContentItems()).filter((i) => i.list === list);
}

// ── 경기 ─────────────────────────────────────

export async function getMatches(): Promise<Match[]> {
  "use cache";
  cacheTag(TAGS.matches);
  cacheLife("minutes");
  return [...(await source().matches())].sort(byKickoff);
}

export async function getUpcomingMatches(): Promise<Match[]> {
  return (await getMatches()).filter((m) => m.status === "scheduled");
}

export async function getFinishedMatches(): Promise<Match[]> {
  return (await getMatches()).filter((m) => m.status === "finished").reverse();
}

/**
 * BR-003: 날짜가 아니라 상태값으로 판단 — 다음 홈경기 후보(예정 홈경기, 가까운 순) count 개.
 * 결과 없이 킥오프 2시간이 지난 경기를 건너뛰는 것은 브라우저가 한다 (D-104, 캐시 때문에 서버는 '지금'을 재지 않는다)
 */
export async function getNextHomeMatches(count: number): Promise<Match[]> {
  return (await getUpcomingMatches()).filter((m) => m.isHome).slice(0, count);
}

async function getAllStandings(): Promise<StandingRow[]> {
  "use cache";
  cacheTag(TAGS.standings);
  cacheLife("minutes");
  return source().standings();
}

/** 지금 시즌(LEAGUE.currentCompetition) 순위 — BR-001 정렬 */
export async function getStandings(): Promise<StandingRow[]> {
  return (await getAllStandings()).filter((r) => r.season === LEAGUE.currentCompetition).sort(byRank);
}

/** 지난 리그: 지금 시즌을 뺀 시즌별 최종 순위, 최근 시즌 먼저 (BR-016) */
export async function getPastLeagues(): Promise<PastLeague[]> {
  return pastLeagues(await getAllStandings(), LEAGUE.currentCompetition);
}

export async function getPastLeague(slug: string): Promise<PastLeague | undefined> {
  return (await getPastLeagues()).find((l) => l.slug === slug);
}

/** 그 시즌 연도의 종료 경기 (리그 + 플레이오프 등, 연도만 붙은 컵대회는 제외) — 최근 경기 먼저 */
export async function getSeasonResults(season: string): Promise<Match[]> {
  const year = seasonYear(season);
  if (!year) return [];
  return (await getFinishedMatches()).filter((m) => seasonYear(m.competition) === year);
}

// ── 구단소식 ─────────────────────────────────

async function getAllNews(): Promise<NewsPost[]> {
  "use cache";
  cacheTag(TAGS.news);
  cacheLife("minutes");
  // 날짜 내림차순 (같은 날짜면 소스 순서 = 최신 등록 먼저)
  return [...(await source().news())].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getNews(category?: NewsCategory): Promise<NewsPost[]> {
  const list = await getAllNews();
  return category ? list.filter((n) => n.category === category) : list;
}

export async function getNewsPost(category: NewsCategory, id: string) {
  return (await getAllNews()).find((n) => n.category === category && n.id === id);
}

// ── 포스팅 (바깥 글 모음) ─────────────────────

export async function getPostings(): Promise<Posting[]> {
  "use cache";
  cacheTag(TAGS.postings);
  cacheLife("minutes");
  return [...(await source().postings())].sort(byPostedDesc);
}

// ── 선수단 ───────────────────────────────────

export async function getPlayers(): Promise<Player[]> {
  "use cache";
  cacheTag(TAGS.players);
  cacheLife("minutes");
  return [...(await source().players())].sort(
    (a, b) =>
      POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) ||
      (a.number ?? 999) - (b.number ?? 999) ||
      // 등번호가 없으면(시즌 번호 확정 전) 이름순 — 새로고침마다 순서가 바뀌지 않게
      a.name.localeCompare(b.name, "ko"),
  );
}

export async function getPlayersByPosition(): Promise<Array<[Position, Player[]]>> {
  const players = await getPlayers();
  return POSITION_ORDER.map((p) => [p, players.filter((pl) => pl.position === p)]);
}

export async function getPlayer(slug: string) {
  return (await getPlayers()).find((p) => p.slug === slug);
}

export async function getStaff() {
  "use cache";
  cacheTag(TAGS.staff);
  cacheLife("minutes");
  return source().staff();
}

// ── 스폰서 ───────────────────────────────────

export async function getSponsors() {
  "use cache";
  cacheTag(TAGS.sponsors);
  cacheLife("minutes");
  return source().sponsors();
}

/** 상대팀 엠블럼 — 코드 목록(기본값) + 관리자가 올린 DB 줄 (D-094, I-048) */
export async function getTeamCrests(): Promise<TeamCrestEntry[]> {
  "use cache";
  cacheTag(TAGS.crests);
  cacheLife("minutes");
  return mergeCrests(TEAM_CRESTS, await source().teamCrests());
}

// ── 연맹 기록 (D-082, 명세 1.6 / 3.1, D-098) ─────────────────
// 관리자 [공개 켜기], 출전 줄 연결, 골키퍼 실점 저장이 updateTag(TAGS.records) 를 부른다. 서버 함수 반영은 1분 안(cacheLife)

export async function getKflLeagues(): Promise<KflLeague[]> {
  "use cache";
  cacheTag(TAGS.records);
  cacheLife("minutes");
  return source().kflLeagues();
}

export async function getSeasonStats(): Promise<PlayerSeasonStat[]> {
  "use cache";
  cacheTag(TAGS.records);
  cacheLife("minutes");
  return source().seasonStats();
}

export async function getGkSeason(): Promise<GkSeasonStat[]> {
  "use cache";
  cacheTag(TAGS.records);
  cacheLife("minutes");
  return source().gkSeason();
}

/** 보이는 기록 시즌 — 공개가 켜진 활성 리그, 없으면 고정 칸 시즌(LEAGUE.statsSeason) */
export async function getStatsSeason(): Promise<StatsSeason> {
  return resolveStatsSeason(await getKflLeagues(), LEAGUE.statsSeason, LEAGUE.statsLeagueName);
}

/** 기록 시즌 값으로 stats 를 바꾼 선수들 (선수 상세 미리보기 설명) — 공개가 꺼져 있으면 그대로. 목록 카드는 D-106 뒤로 기록을 쓰지 않는다 */
export async function withStats(players: Player[]): Promise<{ season: StatsSeason; players: Player[] }> {
  const season = await getStatsSeason();
  if (!season.league) return { season, players };
  const rows = await getSeasonStats();
  return { season, players: players.map((p) => withSeasonStats(p, season, rows)) };
}
