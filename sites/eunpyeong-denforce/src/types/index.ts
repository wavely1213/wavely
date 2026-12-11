// 도메인 타입 — 정적 데이터(src/data)와 DB(src/lib/data/db.ts) 양쪽이 같은 모양으로 채운다.

export type Position = "GK" | "FIXO" | "ALA" | "PIVO";

export type Player = {
  id: string;
  slug: string;
  number: number | null;
  name: string;
  position: Position;
  photo: string | null;
  birth: string | null; // YYYY-MM-DD
  heightCm: number | null;
  stats: { apps: number; goals: number; assists: number };
  /** 주장단 — 'C' 주장 / 'VC' 부주장 (D-093). 정적 데이터에는 없다 */
  captain?: "C" | "VC" | null;
};

/** 연맹 리그 (D-082) — stats_live 가 켜진 활성 리그가 선수 기록 시즌이 된다 (명세 1.6) */
export type KflLeague = {
  leagueSeq: number;
  /** 'YYYY-YY' */
  season: string;
  /** 대회 이름 — matches.competition 과 같다 */
  competition: string;
  active: boolean;
  statsLive: boolean;
};

/** 연맹 결과기록지 출전 줄에서 계산한 시즌 기록 (뷰 player_season_stats) */
export type PlayerSeasonStat = {
  competition: string;
  season: string;
  playerId: string;
  apps: number;
  starts: number;
  goals: number;
  yellows: number;
  reds: number;
};

/** 골키퍼 시즌 실점 — 구단 입력 (뷰 player_gk_season, D-098) */
export type GkSeasonStat = {
  competition: string;
  playerId: string;
  games: number;
  conceded: number;
};

export type Staff = {
  id: string;
  role: string;
  name: string;
  photo: string | null;
};

export type MatchStatus = "scheduled" | "finished";

export type Match = {
  id: string;
  competition: string;
  round: string;
  kickoff: string; // ISO 8601 (KST)
  venue: string;
  isHome: boolean;
  opponent: string;
  status: MatchStatus;
  score: { us: number; them: number } | null;
  /** 하이라이트·경기 전체 다시보기 영상 (https). 경기결과에서 새 창 버튼 */
  highlightUrl: string | null;
  replayUrl: string | null;
  /** 우리 팀 득점자 한 줄, 관리자 입력 그대로 (예: "원해연 2, 김민성") */
  scorers: string | null;
  /** 매치데이 포스터 (D-096) — 경기 날 0시 ~ 경기 끝 홈 팝업. 마이그레이션 전/정적 자료에는 없다 */
  matchdayPoster?: string | null;
  /** FULL TIME 포스터 (D-096) — 올라오면 그날 23:59 까지 홈 팝업 */
  fulltimePoster?: string | null;
  /** 포스터를 누르면 갈 인스타 게시물 (D-096, 새 창) */
  matchdayPost?: string | null;
  fulltimePost?: string | null;
  /** NEXT MATCH 포스터 (https) — 경기 전날까지 홈 팝업 (D-102) */
  nextPoster?: string | null;
  /** NEXT MATCH 포스터를 누르면 갈 인스타 게시물 */
  nextPost?: string | null;
  /** 선발 라인업 (https, 인스타 STARTING V 글) — 경기 날 올라오면 경기 끝까지 MATCH DAY 대신 홈 팝업 (D-103) */
  lineupPoster?: string | null;
  /** 선발 라인업을 누르면 갈 인스타 게시물 */
  lineupPost?: string | null;
};

export type StandingRow = {
  id: string;
  /** 시즌 = 대회명 ("키움증권 2026-27 FK리그1", 예전 시즌 "2025-26 FK1리그"). 지금 시즌은 LEAGUE.currentCompetition */
  season: string;
  team: string;
  played: number;
  win: number;
  draw: number;
  loss: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  isUs?: boolean;
};

export type NewsCategory = "notice" | "news" | "photo" | "video";

export type NewsPost = {
  id: string;
  category: NewsCategory;
  title: string;
  date: string; // YYYY-MM-DD · 날짜를 모르면 YYYY 또는 ""
  thumbnail: string | null; // 목록 카드용 대표 사진
  images: string[]; // 상세 화면 사진 (순서대로)
  summary: string;
  body: string[];
  videoUrl: string | null; // 구단영상 원본 주소 — 카드는 원본을 새 창으로, 상세는 표지 + 재생 버튼 (D-035, D-074)
  featured: boolean; // 구단소식 메인 배너 고정 (D-035)
};

/** 포스팅 분류: 구단이 올린 글 / 언론 기사 / 팬·외부 글 (D-022) / 한국풋살연맹 공식 영상 (D-032) */
export type PostingKind = "club" | "news" | "fan" | "league";

export type PostingPlatform = "naver_blog" | "naver_cafe" | "article" | "youtube" | "instagram" | "web";

/** 바깥 글 모음 — 카드를 누르면 원문(url)으로 간다 */
export type Posting = {
  id: string;
  kind: PostingKind;
  platform: PostingPlatform;
  title: string;
  author: string; // 블로그 이름·언론사·채널 이름
  url: string;
  thumbnail: string | null;
  date: string; // YYYY-MM-DD
};

export type SponsorTier = "naming" | "official" | "sub" | "partner";

export type Sponsor = {
  id: string;
  name: string;
  tier: SponsorTier;
  logo: string | null;
  url: string | null;
};

export type HistoryItem = { id: string; year: string; text: string };

/** 배출 풋살 국가대표 (구단소개 표, D-043) */
export type NationalTeamAlumnus = { id: string; name: string; position: string; years: string };

/** 관리자 화면에서 고치는 구단 정보 (단일) */
export type ClubSettings = {
  intro: string[]; // 문단 목록
  contactEmail: string | null;
  contactPhone: string | null;
  contactAddress: string | null;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  venueAddress: string | null;
  venueTransit: string | null;
  venueParking: string | null;
  /** 링크 미리보기 이미지 — 사이트 주소용·관리자 주소용. null 이면 기본 이미지 (D-037) */
  ogImageUrl: string | null;
  adminOgImageUrl: string | null;
  /** 링크 미리보기 제목·설명 — 홈페이지 주소용·관리자 주소용. null 이면 기본 문구 (D-038) */
  ogTitle: string | null;
  ogDescription: string | null;
  adminOgTitle: string | null;
  adminOgDescription: string | null;
};
