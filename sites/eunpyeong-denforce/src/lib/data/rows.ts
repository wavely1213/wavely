// DB 행(snake_case) ↔ 도메인 타입 변환. 공개 페이지와 관리자 화면이 함께 쓴다.
// 순수 함수만 둔다 (테스트: rows.test.ts).
import type {
  ClubSettings,
  GkSeasonStat,
  HistoryItem,
  KflLeague,
  Match,
  NationalTeamAlumnus,
  NewsCategory,
  NewsPost,
  Player,
  PlayerSeasonStat,
  Position,
  Posting,
  PostingKind,
  PostingPlatform,
  Sponsor,
  SponsorTier,
  Staff,
  StandingRow,
} from "@/types";
import type { TeamCrestEntry } from "@/config/team-crests";
import type { ContentItem } from "@/lib/content/lists";

export type PlayerRow = {
  id: string;
  slug: string;
  number: number | null;
  name: string;
  position: Position;
  photo_url: string | null;
  birth: string | null;
  height_cm: number | null;
  apps: number;
  goals: number;
  assists: number;
  is_active: boolean;
  /** 마이그레이션(20261114120000) 전 DB 에는 열이 없다 */
  captain?: "C" | "VC" | null;
};

export type StaffRow = { id: string; role: string; name: string; photo_url: string | null; sort_order: number };

export type MatchRow = {
  id: string;
  competition: string;
  round: string;
  kickoff: string;
  venue: string;
  is_home: boolean;
  opponent: string;
  status: "scheduled" | "finished";
  score_us: number | null;
  score_them: number | null;
  highlight_url: string | null;
  replay_url: string | null;
  scorers: string | null;
  /** 마이그레이션(20261114150000) 전 DB 에는 열이 없다 (D-096) */
  matchday_poster_url?: string | null;
  fulltime_poster_url?: string | null;
  matchday_post_url?: string | null;
  fulltime_post_url?: string | null;
  next_poster_url?: string | null;
  next_post_url?: string | null;
  lineup_poster_url?: string | null;
  lineup_post_url?: string | null;
  /** 관리자 폼이 연 때의 값 — 저장할 때 그사이 바뀌었는지 본다 (공개 조회에는 쓰지 않음) */
  updated_at?: string;
};

export type StandingDbRow = {
  id: string;
  season: string;
  team: string;
  win: number;
  draw: number;
  loss: number;
  goals_for: number;
  goals_against: number;
  played: number;
  points: number;
  is_us: boolean;
};

export type NewsRow = {
  id: string;
  category: NewsCategory;
  title: string;
  date: string;
  thumbnail_url: string | null;
  images: string[];
  summary: string;
  body: string;
  video_url: string | null;
  featured: boolean;
  published: boolean;
  created_at: string;
  /** 올린 사람 로그인 계정 ID — 검토 대기/미디어 자기 글 (D-057, I-042). 이전 글은 null */
  created_by: string | null;
};

export type PostingRow = {
  id: string;
  kind: PostingKind;
  platform: PostingPlatform;
  title: string;
  author: string;
  excerpt: string;
  url: string;
  thumbnail_url: string | null;
  posted_on: string;
  published: boolean;
  created_at: string;
  /** 올린 사람 로그인 계정 ID — 검토 대기/미디어 자기 글 (D-057, I-042). 이전 글은 null */
  created_by: string | null;
};

export type SponsorRow = {
  id: string;
  name: string;
  tier: SponsorTier;
  logo_url: string | null;
  url: string | null;
  sort_order: number;
};

export type HistoryRow = { id: string; year: string; text: string; sort_order: number };

export type AlumniRow = { id: string; name: string; position: string; years: string; sort_order: number };

export type ClubSettingsRow = {
  intro: string;
  contact_email: string | null;
  contact_phone: string | null;
  contact_address: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  venue_address: string | null;
  venue_transit: string | null;
  venue_parking: string | null;
  /** 링크 미리보기 이미지·제목·설명 (D-037·D-038) — 미리보기 폼만 고친다. 구단정보 폼 저장에는 들어가지 않는다 */
  og_image_url?: string | null;
  admin_og_image_url?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  admin_og_title?: string | null;
  admin_og_description?: string | null;
};

/** 빈 줄로 나눈 본문 → 문단 배열 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** team_crests (D-094) */
export type TeamCrestRow = {
  name: string;
  aliases: string[] | null;
  file_url: string | null;
  file_on_light_url: string | null;
  width: number | null;
  height: number | null;
  source: string | null;
  note: string | null;
  updated_at: string | null;
};

export const toTeamCrest = (r: TeamCrestRow): TeamCrestEntry => ({
  name: r.name,
  aliases: r.aliases ?? [],
  file: r.file_url,
  ...(r.file_on_light_url ? { fileOnLight: r.file_on_light_url } : {}),
  pixels: r.width && r.height ? [r.width, r.height] : null,
  source: r.source,
  fetchedAt: r.updated_at ? r.updated_at.slice(0, 10) : null,
  note: r.note ?? "",
});

export const toPlayer = (r: PlayerRow): Player => ({
  id: r.id,
  slug: r.slug,
  number: r.number,
  name: r.name,
  position: r.position,
  photo: r.photo_url,
  birth: r.birth,
  heightCm: r.height_cm,
  stats: { apps: r.apps, goals: r.goals, assists: r.assists },
  captain: r.captain ?? null,
});

export const toStaff = (r: StaffRow): Staff => ({ id: r.id, role: r.role, name: r.name, photo: r.photo_url });

export const toMatch = (r: MatchRow): Match => ({
  id: r.id,
  competition: r.competition,
  round: r.round,
  kickoff: r.kickoff,
  venue: r.venue,
  isHome: r.is_home,
  opponent: r.opponent,
  status: r.status,
  score:
    r.status === "finished" && r.score_us !== null && r.score_them !== null
      ? { us: r.score_us, them: r.score_them }
      : null,
  // 마이그레이션(20261018100000) 전 DB 에는 열이 없다
  highlightUrl: r.highlight_url ?? null,
  replayUrl: r.replay_url ?? null,
  scorers: r.scorers ?? null,
  matchdayPoster: r.matchday_poster_url ?? null,
  fulltimePoster: r.fulltime_poster_url ?? null,
  matchdayPost: r.matchday_post_url ?? null,
  fulltimePost: r.fulltime_post_url ?? null,
  nextPoster: r.next_poster_url ?? null,
  nextPost: r.next_post_url ?? null,
  lineupPoster: r.lineup_poster_url ?? null,
  lineupPost: r.lineup_post_url ?? null,
});

export const toStanding = (r: StandingDbRow): StandingRow => ({
  id: r.id,
  season: r.season,
  team: r.team,
  played: r.played,
  win: r.win,
  draw: r.draw,
  loss: r.loss,
  goalsFor: r.goals_for,
  goalsAgainst: r.goals_against,
  points: r.points,
  isUs: r.is_us,
});

/** BR-015: 썸네일이 없으면 첫 사진을 목록 카드에 쓴다 */
export const toNewsPost = (r: NewsRow): NewsPost => {
  const images = r.images ?? []; // 마이그레이션 전 DB 에는 열이 없다
  return {
    id: r.id,
    category: r.category,
    title: r.title,
    date: r.date,
    thumbnail: r.thumbnail_url ?? images[0] ?? null,
    images,
    summary: r.summary,
    body: splitParagraphs(r.body),
    videoUrl: r.video_url ?? null, // 마이그레이션 전 DB 에는 열이 없다
    featured: r.featured ?? false,
  };
};

/** 공개 조회에 쓰는 열 (요약·공개 여부·등록 시각 제외) */
export type PublicPostingRow = Pick<PostingRow, "id" | "kind" | "platform" | "title" | "author" | "url" | "thumbnail_url" | "posted_on">;

export const toPosting = (r: PublicPostingRow): Posting => ({
  id: r.id,
  kind: r.kind,
  platform: r.platform,
  title: r.title,
  author: r.author,
  url: r.url,
  thumbnail: r.thumbnail_url,
  date: r.posted_on,
});

export const toSponsor = (r: SponsorRow): Sponsor => ({
  id: r.id,
  name: r.name,
  tier: r.tier,
  logo: r.logo_url,
  url: r.url,
});

export const toHistoryItem = (r: HistoryRow): HistoryItem => ({ id: r.id, year: r.year, text: r.text });

export const toAlumnus = (r: AlumniRow): NationalTeamAlumnus => ({ id: r.id, name: r.name, position: r.position, years: r.years });

export const toClubSettings = (r: ClubSettingsRow): ClubSettings => ({
  intro: splitParagraphs(r.intro),
  contactEmail: r.contact_email,
  contactPhone: r.contact_phone,
  contactAddress: r.contact_address,
  instagramUrl: r.instagram_url,
  youtubeUrl: r.youtube_url,
  venueAddress: r.venue_address,
  venueTransit: r.venue_transit,
  venueParking: r.venue_parking,
  ogImageUrl: r.og_image_url ?? null,
  adminOgImageUrl: r.admin_og_image_url ?? null,
  ogTitle: r.og_title ?? null,
  ogDescription: r.og_description ?? null,
  adminOgTitle: r.admin_og_title ?? null,
  adminOgDescription: r.admin_og_description ?? null,
});

/** 홈페이지 내용 한 칸 (D-046) */
export type SiteContentRow = { key: string; value: string };

/** 홈페이지 내용 목록 한 줄 (D-046) */
export type ContentItemRow = {
  id: string;
  list: string;
  title: string;
  body: string;
  link: string;
  image_url: string | null;
  sort_order: number;
};

export const toContentItem = (r: ContentItemRow): ContentItem => ({
  id: r.id,
  list: r.list,
  title: r.title,
  body: r.body,
  link: r.link,
  image: r.image_url,
  sortOrder: r.sort_order,
});

/** 저장된 칸들 → { key: value } */
export function contentMap(rows: SiteContentRow[]): Record<string, string> {
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ── 연맹 기록 (D-082, D-098) ─────────────────────

export type KflLeagueRow = { league_seq: number; season: string; competition: string; active: boolean; stats_live: boolean };
export const toKflLeague = (r: KflLeagueRow): KflLeague => ({
  leagueSeq: r.league_seq,
  season: r.season,
  competition: r.competition,
  active: r.active,
  statsLive: r.stats_live,
});

export type SeasonStatRow = { competition: string; season: string; player_id: string; apps: number; starts: number; goals: number; yellows: number; reds: number };
export const toSeasonStat = (r: SeasonStatRow): PlayerSeasonStat => ({
  competition: r.competition,
  season: r.season,
  playerId: r.player_id,
  apps: r.apps,
  starts: r.starts,
  goals: r.goals,
  yellows: r.yellows,
  reds: r.reds,
});

export type GkSeasonRow = { competition: string; player_id: string; games: number; conceded: number };
export const toGkSeason = (r: GkSeasonRow): GkSeasonStat => ({ competition: r.competition, playerId: r.player_id, games: r.games, conceded: r.conceded });
