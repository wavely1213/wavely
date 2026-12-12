// 인스타그램 게시물 → 사이트에 넣을 행 (D-065, BR-029) — AI 없이 정해진 규칙으로. 순수 함수만 (테스트: instagram-sync.test.ts).
// 판단이 필요한 값(포지션 없음, 같은 이름, 홈/원정, 경기 못 찾음)은 넣지 않거나 넣은 뒤 note 로 '확인 필요'를 남긴다.
import { kstDateTime, OWN_GOAL_NAMES, parseMatchday, parseNextMatch, parseResult, type IgPost, type IgPostType, type ResultHint } from "./embed.ts";
import { josa, nameSlug } from "./korean.ts";

export const ACCOUNT = "eunpyeong_denforce";
const SITE = "https://eunpyeong-fs.com";
/** 지금 시즌 공식 대회명 — src/config/league.ts LEAGUE.currentCompetition 과 같아야 한다 (테스트가 확인, D-072) */
export const LEAGUE_COMPETITION = "키움증권 2026-27 FK리그1";
/** 기사에 쓰는 리그 이름 */
export const LEAGUE_LABEL = "FK리그 1부(FK1)";

export type Position = "GK" | "FIXO" | "ALA" | "PIVO";
const POSITION_KO: Record<Position, string> = { GK: "골레이로", FIXO: "픽소", ALA: "아라", PIVO: "피보" };
const POSITION_WORD: Record<string, Position> = {
  골레이로: "GK", 골키퍼: "GK", GK: "GK", 픽소: "FIXO", FIXO: "FIXO", 아라: "ALA", ALA: "ALA", 피보: "PIVO", PIVO: "PIVO",
};

export function positionLabel(p: Position): string {
  return `${POSITION_KO[p]}(${p})`;
}

// ── 글 다듬기 ──

/** 글 줄 — 빈 줄과 해시태그만 있는 줄은 뺀다 (#태그#태그 처럼 붙어 있어도 한 번에 판단되는 식 — 되돌아가며 느려지지 않게) */
export function captionLines(caption: string): string[] {
  return caption
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^(?:#[^\s#]+\s*)+$/u.test(l));
}

/** 홈페이지에 넣을 글 — 중간점(·)을 쓰지 않는다 (BR-024) */
export function siteCaption(caption: string): string {
  return caption.replace(/ · /g, " / ").replace(/·/g, "/");
}

/**
 * 수학 영숫자(꾸밈 글자) — 블록 U+1D400~1D7FF + Letterlike 블록의 빈자리 글자(ℎ ℂ ℍ ℯ 등).
 * 이것만 NFKC 로 바꾼다: 전체에 걸면 'ㅣ'(호환 자모) '③' '…' 도 바뀐다 (I-053, 사이트 src/lib/postings.ts 와 같은 규칙)
 */
const MATH_ALNUM = /[\u{1D400}-\u{1D7FF}ℂℊ-ℎℐ-ℒℕℙ-ℝℤℨℬℭℯ-ℱℳℴ]/gu;

/**
 * 전각 영숫자/기호(U+FF01~FF5E, 'No.１０') — 반각으로 (전체 NFKC 를 좁히며 잃은 것, 배포 전 확인).
 * U+FF01~FF5E 를 글자 그대로 쓴다 — 배포 도구가 \u 이스케이프를 풀기 때문(배포본과 저장소를 바이트까지 같게)
 */
const FULLWIDTH = /[！-～]/g;

/**
 * 제목 앞뒤 구분자 — | ｜ ㅣ / ／ · • ・ : - – — 와 공백 (가운데 'GOALㅣflex', '2026/27' 은 그대로).
 * 맨 앞의 ':' 와 '-' 는 뒤에 공백, 다른 구분자, 글 끝이 올 때만 뗀다(':) 좋아요', '-5℃ 한파' 는 그대로).
 * 정규식 리터럴로 둔다 — 배포 도구가 문자열 안 역슬래시를 한 단계 풀면 모듈 로드가 멈추므로 (총괄 2026-11-12)
 */
const LEAD_SEP = /^((?:\p{Extended_Pictographic}|\u{FE0F}|\u{200D})*)(?:[|｜ㅣ/／·•・–—\s]|[:\-](?=[|｜ㅣ/／·•・:\-–—\s]|$))+/u;
const TRAIL_SEP = /[|｜ㅣ/／·•・:\-–—\s]+$/u;

/**
 * 캡션으로 만든 제목의 맨 앞과 맨 끝 구분자를 뗀다 (소유자 "제목 앞 | 자동으로 떼줘", 2026-11-12).
 * 맨 앞 이모지는 남기고 그 뒤 구분자만 뗀다('🔵| 2026/27' → '🔵 2026/27') — 포스팅은 꾸밈 글자를 그대로 저장하므로.
 */
export function trimTitleSeparators(s: string): string {
  const lead = s.trim().replace(LEAD_SEP, (_, emoji: string) => (emoji ? `${emoji} ` : ""));
  return lead.replace(TRAIL_SEP, "").trim();
}

/**
 * 이모지·꾸밈 글자 빼기 (𝑾𝑬𝑳𝑪𝑶𝑴𝑬 → WELCOME). 조합형(NFD) 한글은 NFC 로 모은다.
 * ™ ℹ 는 Extended_Pictographic 이지만 글자로 남긴다 — 사이트 plainText 와 결과를 맞춘다.
 */
export function plainText(s: string): string {
  return s
    .normalize("NFC")
    .replace(MATH_ALNUM, (c) => c.normalize("NFKC"))
    .replace(FULLWIDTH, (c) => c.normalize("NFKC"))
    .replace(/(?![™ℹ])[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 구단 이름 표기 — 화면에서는 '서울은평 덴포스' */
function clubName(s: string): string {
  return s.replace(/서울\s*은평\s*덴포스/g, "서울은평 덴포스");
}

function cut(s: string, max: number): string {
  const chars = [...s];
  return chars.length <= max ? s : `${chars.slice(0, max - 1).join("")}…`;
}

/** 게시 날짜 (한국 시간 YYYY-MM-DD) */
export function kstDate(unixSeconds: number): string {
  return kstDateTime(unixSeconds).slice(0, 10);
}

/** 시즌 — 5월부터 다음 시즌 (2026-10 → 2026-27, 2026-03 → 2025-26) */
export function seasonOf(date: string): string {
  const [y, m] = date.split("-").map(Number);
  const start = m >= 5 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** 기사 속 날짜 — "19일" */
function dayOf(date: string): string {
  return `${Number(date.slice(8, 10))}일`;
}

// ── 포스팅 (모든 게시물) ──

export type PostingDraft = { kind: "club"; platform: "instagram"; title: string; author: string; excerpt: string; url: string; posted_on: string };

/** 포스팅 — 제목은 첫 줄 (WELCOME·GOOD LUCK·MATCH DAY·STARTING V 처럼 머리말만 있는 글은 둘째 줄까지), 요약은 글 전체 */
export function postingDraft(post: IgPost, type: IgPostType): PostingDraft {
  const lines = captionLines(post.caption);
  const headerOnly = type === "welcome" || type === "farewell" || type === "matchday" || type === "lineup";
  const title = trimTitleSeparators((headerOnly ? lines.slice(0, 2) : lines.slice(0, 1)).join(" ")) || "구단 인스타그램 게시물";
  return {
    kind: "club",
    platform: "instagram",
    title: cut(title, 200),
    author: `@${ACCOUNT}`,
    excerpt: cut(lines.join(" "), 300),
    url: `https://www.instagram.com/p/${post.code}/`,
    posted_on: kstDate(post.takenAt),
  };
}

// ── 구단소식 ──

export type NewsDraft = {
  category: "news" | "video" | "photo";
  title: string;
  date: string;
  summary: string;
  body: string;
  images: string[];
  thumbnail_url: string | null;
  video_url: string | null;
  published: true;
};

/** 릴스 → 구단영상 (2026-10-17_instagram_reels.sql 과 같은 모양). imageUrl = 올린 표지 주소 */
export function reelNews(post: IgPost, imageUrl: string): NewsDraft {
  const lines = captionLines(post.caption);
  const date = kstDate(post.takenAt);
  // 득점/도움 표시는 첫 줄(제목) 아래에서만 찾는다 — "⚽️ 오늘의 훈련 현장" 같은 제목을 득점자로 읽지 않게
  const after = (mark: RegExp) => {
    const l = lines.slice(1).find((x) => mark.test(x));
    return l ? cut(plainText(l), 40) : "";
  };
  const scorer = after(/^⚽/u);
  const assist = after(/^📦/u);
  const summary = cut([scorer && `득점 ${scorer}`, assist && `도움 ${assist}`].filter(Boolean).join(" / "), 300);
  return {
    category: "video",
    title: cut(trimTitleSeparators(plainText(lines[0] ?? "")) || `구단 릴스 (${date})`, 120),
    date,
    summary,
    body: `${summary ? `${summary}\n\n` : ""}구단 공식 인스타그램(@${ACCOUNT}) 릴스 (${date})`,
    images: [],
    thumbnail_url: imageUrl,
    video_url: `https://www.instagram.com/reel/${post.code}/`,
    published: true,
  };
}

export type Welcome = { name: string; epithet: string; number: number | null; position: Position | null; quote: string | null };

/** 이름 자리에 올 수 없는 낱말 (alerts.ts STOP 과 같은 뜻) */
const NOT_NAME = new Set(["신규", "신인", "외국인", "새로운", "선수단", "유망주", "여러분", "모두", "모든", "우리", "구단", "골레이로", "골키퍼", "피보", "픽소", "아라"]);

function positionOf(word: string | undefined): Position | null {
  if (!word) return null;
  return POSITION_WORD[word.toUpperCase()] ?? POSITION_WORD[word] ?? null;
}

/**
 * WELCOME 글 — "서울은평덴포스가 지치지 않는 피보 박재희 선수를 영입했습니다."
 * 한 사람만 읽는다. 여러 명("아라 김종호, 피보 박재희 선수를")이나 이름이 아닌 말("신규 선수를")이면 null — 사람이 확인한다.
 */
export function parseWelcome(caption: string): Welcome | null {
  const text = plainText(caption);
  const m = /서울\s*은평\s*덴포스가\s+(.*?)\s*([가-힣]{2,4})\s*선수를\s*영입/.exec(text);
  if (!m || NOT_NAME.has(m[2])) return null;
  let epithet = m[1].trim();
  if (/[,，、]|\s(와|과|및)\s|선수/.test(epithet)) return null;
  // 등번호: 'No.10' 'No 10' '№10'
  const no = /(?:No\.?|№)\s*(\d{1,2})/i.exec(epithet);
  epithet = epithet.replace(/(?:No\.?|№)\s*\d{1,2}/i, "").trim();
  const words = epithet.split(/\s+/).filter(Boolean);
  if (words.filter((w) => positionOf(w)).length > 1) return null;
  // 포지션은 이름 바로 앞 낱말만 ("지치지 않는 피보 박재희")
  const position = positionOf(words[words.length - 1]);
  const q = captionLines(caption)
    .map(plainText)
    .find((l) => /합류로/.test(l));
  const quote = q ? clubName(q).replace(/부탁드립니다\.?$/, "부탁드린다").replace(/\.$/, "") : null;
  return { name: m[2], epithet, number: no ? Number(no[1]) : null, position, quote };
}

/** 영입 기사 (BR-020 기사형, 2026-10-20_instagram_welcome.sql 과 같은 틀). slug = 자동으로 추가한 선수 주소 */
export function welcomeNews(post: IgPost, w: Welcome, imageUrl: string, slug: string | null): NewsDraft {
  const date = kstDate(post.takenAt);
  const season = seasonOf(date);
  const pos = w.position ? POSITION_KO[w.position] : null;
  const title = w.epithet ? `서울은평 덴포스, '${w.epithet}' ${w.name} 영입` : `서울은평 덴포스, ${w.name} 영입`;
  const head = [w.number !== null && `등번호 ${w.number}번`, w.position && positionLabel(w.position)].filter(Boolean).join(" ");
  const summary = `${head ? `${head}, ` : ""}${season} 시즌 ${LEAGUE_LABEL}에서 함께한다`;
  const numberLine =
    w.number !== null ? ` ${josa(w.name, "은는")} ${season} 시즌 등번호 ${w.number}번을 ${pos ? `달고 ${pos} 포지션에서 뛴다.` : "단다."}` : "";
  const profile = [
    `${w.name} 프로필`,
    w.number !== null && `등번호: ${w.number}`,
    w.position && `포지션: ${positionLabel(w.position)}`,
    slug && `${SITE}/team/players/${slug}`,
  ].filter(Boolean);
  const body = [
    `서울은평 덴포스가 ${pos ? `${pos} ` : ""}${josa(w.name, "을를")} 영입했다.`,
    `서울은평 덴포스는 ${dayOf(date)} 구단 공식 SNS를 통해 ${w.epithet ? `'${w.epithet}' ` : ""}${w.name}의 합류 소식을 전했다.${numberLine}`,
    w.quote && `구단은 "${w.quote}"고 밝혔다.`,
    `서울은평 덴포스는 ${season} 시즌 ${LEAGUE_LABEL}에 나선다.`,
    profile.join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { category: "news", title: cut(title, 120), date, summary: cut(summary, 300), body, images: [imageUrl], thumbnail_url: null, video_url: null, published: true };
}

const STAFF_ROLE = "수석코치|골키퍼코치|피지컬코치|코치|감독|트레이너|단장|부단장|매니저";
export type Farewell = { name: string; role: string; transfer: boolean };

/** 떠난다는 말이 분명할 때만 — '동행합니다'(재계약), '잠시 떠나'(대표팀 소집) 같은 글은 작별이 아니다 */
const DEPART = /동행을?\s*마무리|이적(을\s*하며|하며|으로|하게)|작별|팀을\s*떠나게|은퇴/;
const NOT_DEPART = /잠시|동행합니다|동행을\s*이어|함께합니다|재계약|복귀/;

/**
 * GOOD LUCK / THANK YOU 글 — "박영완 선수가 이적을 하며 은평과의 동행을 마무리하게 됐습니다." / "장성호 감독과의 동행을 마무리합니다."
 * 한 사람만 읽는다. 여러 명("박종현, 김성국 선수가")이거나 떠난다는 말이 분명하지 않으면 null — 사람이 확인한다.
 */
export function parseFarewell(caption: string): Farewell | null {
  for (const line of captionLines(caption).map(plainText)) {
    if (!DEPART.test(line) || NOT_DEPART.test(line)) continue;
    const m = new RegExp(String.raw`([가-힣]{2,4})\s*(선수|${STAFF_ROLE})(?:님)?(?:가|이|과|와|과의|와의)?\s`).exec(line);
    if (!m || NOT_NAME.has(m[1])) continue;
    if (/[가-힣]{2,4}\s*(,|，|、|와|과|및)\s*$/.test(line.slice(0, m.index))) return null;
    return { name: m[1], role: m[2], transfer: /이적/.test(line) };
  }
  return null;
}

/** 작별 기사. position = 선수단에서 찾은 포지션 (한 명일 때만) */
export function farewellNews(post: IgPost, f: Farewell, imageUrl: string, position: Position | null): NewsDraft {
  const date = kstDate(post.takenAt);
  const base = { category: "news" as const, date, images: [imageUrl], thumbnail_url: null, video_url: null, published: true as const };
  if (f.role !== "선수") {
    const who = `${f.name} ${f.role}`;
    return {
      ...base,
      title: cut(`서울은평 덴포스, ${josa(who, "과와")} 동행 마무리`, 120),
      summary: `구단 공식 SNS로 ${josa(who, "과와")}의 작별 소식을 전했다`,
      body: [`서울은평 덴포스가 ${josa(who, "과와")}의 동행을 마무리했다.`, `서울은평 덴포스는 ${dayOf(date)} 구단 공식 SNS를 통해 작별 소식을 전하며 앞날을 응원했다.`].join("\n\n"),
    };
  }
  const who = position ? `${POSITION_KO[position]} ${f.name}` : f.name;
  return {
    ...base,
    title: cut(f.transfer ? `${f.name}, 이적으로 서울은평 덴포스와 동행 마무리` : `${f.name}, 서울은평 덴포스와 동행 마무리`, 120),
    summary: f.transfer ? `${who}, 새 팀에서 새로운 도전` : `${who}, 서울은평 덴포스와 작별`,
    body: [
      `서울은평 덴포스 ${josa(who, "이가")} ${f.transfer ? "이적하며 " : ""}팀과의 동행을 마무리했다.`,
      `서울은평 덴포스는 ${dayOf(date)} 구단 공식 SNS를 통해 ${f.name}의 ${f.transfer ? "이적" : "작별"} 소식을 전하며 그의 앞날을 응원했다.`,
    ].join("\n\n"),
  };
}

// ── 선수단 ──

export type RosterPlayer = { id: string; name: string; is_active: boolean; position: string; slug: string; number?: number | null };
export type NewPlayer = { slug: string; name: string; position: Position };

/** 영입 → 선수 추가 여부. 포지션이 글에 없거나 같은 이름이 있으면 추가하지 않고 확인을 남긴다 (BR-025 동명이인) */
export function planWelcome(w: Welcome, roster: readonly RosterPlayer[]): { add: NewPlayer | null; note: string | null } {
  const same = roster.filter((p) => p.name === w.name);
  if (same.length) {
    const state = same.some((p) => p.is_active) ? "활동 중인" : "활동이 꺼진";
    return { add: null, note: `${state} 같은 이름 선수(${w.name})가 있어 선수는 추가하지 않음 — 동명이인이면 관리자 › 선수에서 추가, 복귀면 활동 켜기` };
  }
  if (!w.position) return { add: null, note: `글에 포지션이 없어 선수는 추가하지 않음 — 관리자 › 선수에서 ${w.name} 추가` };
  const base = nameSlug(w.name);
  if (!base) return { add: null, note: `선수 주소를 만들지 못함 — 관리자 › 선수에서 ${w.name} 추가` };
  const taken = new Set(roster.map((p) => p.slug));
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  return { add: { slug, name: w.name, position: w.position }, note: null };
}

/**
 * 작별 → 활동 끄기 (같은 이름 활동 선수가 딱 한 명일 때만) + 작별 기사 여부.
 * 선수를 못 찾거나 여럿이면 기사도 넣지 않는다 (잘못 읽은 글로 엉뚱한 기사가 나가지 않게). 스태프는 기사만, 명단은 직접 정리.
 * 활동을 자동으로 끈 것은 다른 사람일 수 있어 확인 메모를 남긴다.
 */
export function planFarewell(f: Farewell, roster: readonly RosterPlayer[]): { deactivate: RosterPlayer | null; publish: boolean; note: string | null } {
  if (f.role !== "선수") return { deactivate: null, publish: true, note: `${f.name} ${f.role} — 관리자 › 코칭스태프에서 정리` };
  const active = roster.filter((p) => p.is_active && p.name === f.name);
  if (active.length === 1) return { deactivate: active[0], publish: true, note: `${f.name} 선수 활동을 자동으로 껐음 — 다른 사람이면 관리자 › 선수에서 다시 켜기` };
  if (active.length === 0) return { deactivate: null, publish: false, note: `활동 선수 중 ${f.name}을(를) 찾지 못해 기사도 넣지 않음 — 선수단 확인` };
  return { deactivate: null, publish: false, note: `같은 이름 활동 선수 ${active.length}명(${f.name}) — 관리자 › 선수에서 직접 활동 끄기, 기사는 직접 쓰기` };
}

// ── 경기 ──

export type MatchLite = {
  id: string;
  kickoff: string;
  opponent: string;
  status: string;
  score_us: number | null;
  score_them: number | null;
  venue?: string;
  /** 기사 제목/본문용 (matches select * 로 읽는다) */
  competition?: string;
  round?: string;
  is_home?: boolean;
  /** 득점자 (다시 시도할 때 메모 판단) */
  scorers?: string | null;
  /** 매치데이 팝업 포스터를 누르면 갈 게시물 (D-096). 열이 없는 DB(마이그레이션 전)에서는 키 자체가 없다 */
  matchday_post_url?: string | null;
  fulltime_post_url?: string | null;
  /** 매치데이 / FULL TIME 포스터 그림 — 드라이브가 없을 때 MATCH DAY / 경기결과 글 첫 그림으로 (D-112, D-113) */
  matchday_poster_url?: string | null;
  fulltime_poster_url?: string | null;
  /** NEXT MATCH 포스터와 게시물 (D-102). 마이그레이션 전 DB 에서는 키가 없다 */
  next_poster_url?: string | null;
  next_post_url?: string | null;
  /** 선발 라인업 포스터와 게시물 (D-103). 마이그레이션 전 DB 에서는 키가 없다 */
  lineup_poster_url?: string | null;
  lineup_post_url?: string | null;
};
export type MatchDraft = { competition: string; round: string; kickoff: string; venue: string; is_home: boolean; opponent: string; status: "scheduled" };

/** 팀 이름 비교 — 띄어쓰기·대소문자 무시 */
export function sameTeam(a: string, b: string): boolean {
  const n = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  return n(a) === n(b);
}

/** 대회/라운드 줄 → 대회 이름·라운드 ("15라운드" → 리그 15R, "2026 FK CUP 3R", "PLAYOFF") */
export function competitionOf(heading: string, date: string): { competition: string; round: string } {
  const season = seasonOf(date);
  const year = date.slice(0, 4);
  // \b 는 한글 뒤에서 동작하지 않아 '라운드' 는 그대로, 'R' 은 뒤에 영문이 없을 때만
  const round = /(\d+)\s*(?:라운드|R(?![a-z]))/i.exec(heading)?.[1];
  const r = round ? `${round}R` : "";
  if (/FK\s*CUP/i.test(heading)) return { competition: `${year} FK CUP`, round: r };
  if (/FA\s*컵/i.test(heading)) return { competition: `${year} FA컵`, round: r };
  if (/PLAY\s*OFF|플레이오프/i.test(heading)) return { competition: `${season} 승강 플레이오프`, round: "" };
  // 리그 라운드: 지금 시즌이면 공식 대회명 그대로, 다른 시즌이면 후원사 없이 '{시즌} FK리그1'
  if (round) return { competition: LEAGUE_COMPETITION.includes(` ${season} `) || LEAGUE_COMPETITION.startsWith(`${season} `) ? LEAGUE_COMPETITION : `${season} FK리그1`, round: r };
  return { competition: cut(heading || "경기", 60), round: "" };
}

/** MATCH DAY → 경기 일정. 같은 날 경기가 이미 있으면 넣지 않는다 */
export function planMatchday(post: IgPost, matches: readonly MatchLite[]): { insert: MatchDraft | null; note: string | null } {
  const hint = parseMatchday(post.caption);
  const date = kstDate(post.takenAt);
  if (!hint.opponent || !hint.time) return { insert: null, note: "MATCH DAY 글에서 상대/시간을 읽지 못함 — 관리자 › 경기에서 입력" };
  const kickoff = `${date}T${hint.time.padStart(5, "0")}:00+09:00`;
  const sameDay = matches.filter((m) => kstDateTime(Date.parse(m.kickoff) / 1000).slice(0, 10) === date);
  const same = sameDay.find((m) => sameTeam(m.opponent, hint.opponent!));
  if (same) {
    // 이미 있는 경기 — 시간/경기장이 글과 다르면 알린다 (고치지는 않음)
    const time = kstDateTime(Date.parse(same.kickoff) / 1000).slice(11, 16);
    const diff = [time !== hint.time && `시간 ${time} → 글 ${hint.time}`, hint.venue && same.venue !== undefined && same.venue !== hint.venue && `경기장 ${same.venue || "없음"} → 글 ${hint.venue}`].filter(Boolean);
    return { insert: null, note: diff.length ? `이미 있는 ${hint.opponent} 경기와 다름 (${diff.join(", ")}) — 관리자 › 경기에서 확인` : null };
  }
  if (sameDay.length) return { insert: null, note: `${date}에 다른 상대(${sameDay[0].opponent}) 경기가 이미 있음 — 글의 상대는 ${hint.opponent}, 확인 필요` };
  const venue = cut(hint.venue ?? "", 60);
  const isHome = /은평/.test(venue);
  const { competition, round } = competitionOf(hint.heading, date);
  return {
    insert: { competition, round, kickoff, venue, is_home: isHome, opponent: cut(hint.opponent, 40), status: "scheduled" },
    note: isHome ? null : `원정 경기로 넣음 (경기장: ${venue || "없음"}) — 중립/홈 경기면 관리자 › 경기에서 고치기`,
  };
}

export type PostLink = { matchId: string; field: "matchday_post_url" | "fulltime_post_url"; url: string };

/**
 * 매치데이 팝업 포스터를 누르면 갈 인스타 게시물 (D-096) — MATCH DAY 글은 같은 날 같은 상대 경기의 matchday_post_url,
 * 경기결과 글은 최근 7일 안 같은 상대 경기의 fulltime_post_url. 칸이 비어 있을 때만(관리자 값 우선).
 * 열이 없는 DB(키 없음)거나 글에서 상대를 못 읽으면 null. 포스터 그림은 드라이브(matchday-poster-sync)가 먼저, 없으면 MATCH DAY 글 첫 그림(matchdayPosterTarget, D-112).
 */
export function postLinkTarget(post: IgPost, type: IgPostType, matches: readonly MatchLite[]): PostLink | null {
  const url = `https://www.instagram.com/p/${post.code}/`;
  let m: MatchLite | undefined;
  let field: PostLink["field"];
  if (type === "matchday") {
    const hint = parseMatchday(post.caption);
    if (!hint.opponent) return null;
    const date = kstDate(post.takenAt);
    m = matches.find((x) => kstDateTime(Date.parse(x.kickoff) / 1000).slice(0, 10) === date && sameTeam(x.opponent, hint.opponent!));
    field = "matchday_post_url";
  } else if (type === "result") {
    m = resultMatch(post, matches);
    field = "fulltime_post_url";
  } else return null;
  if (!m || !(field in m) || m[field]) return null;
  return { matchId: m.id, field, url };
}

/** 경기결과 글의 경기 — 최근 7일 안(킥오프가 글보다 1시간 넘게 뒤가 아닌) 같은 상대 경기 중 가장 최근. 상대를 못 읽으면 undefined */
function resultMatch(post: IgPost, matches: readonly MatchLite[]): MatchLite | undefined {
  const r = parseResult(post.caption);
  if (!r.opponent) return undefined;
  const at = post.takenAt * 1000;
  return matches
    .filter((x) => sameTeam(x.opponent, r.opponent!) && Date.parse(x.kickoff) <= at + 3_600_000 && Date.parse(x.kickoff) >= at - 7 * 86_400_000)
    .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff))[0];
}


/**
 * MATCH DAY 글 첫 그림 → 그 경기의 매치데이 포스터 칸 (D-112) — 드라이브 폴더(matchday-poster-sync)에 포스터가 없을 때 대신 쓴다.
 * 같은 서울 날짜 + 같은 상대 경기(postLinkTarget 과 같은 규칙), 칸이 비어 있고 넣었거나 관리자가 지운 기록(applied)이 없을 때만 그 경기 id.
 * 드라이브가 먼저 넣었으면 그대로 둔다. 열이 없는 DB 면 null.
 */
export function matchdayPosterTarget(post: IgPost, matches: readonly MatchLite[], applied: ReadonlySet<string>): string | null {
  const hint = parseMatchday(post.caption);
  if (!hint.opponent) return null;
  const date = kstDate(post.takenAt);
  const m = matches.find((x) => kstDateTime(Date.parse(x.kickoff) / 1000).slice(0, 10) === date && sameTeam(x.opponent, hint.opponent!));
  return emptyPosterField(m, "matchday_poster_url", applied) ? m!.id : null;
}

/**
 * FULL TIME / 경기결과 글 첫 그림 → 그 경기의 FULL TIME 포스터 칸 (D-113) — 매치데이 포스터(D-112)와 같은 규칙.
 * 경기는 postLinkTarget 결과 글과 같다(최근 7일 같은 상대). 팝업은 사이트가 경기 날 창(그날 자정까지)에서만 띄운다.
 */
export function fulltimePosterTarget(post: IgPost, matches: readonly MatchLite[], applied: ReadonlySet<string>): string | null {
  const m = resultMatch(post, matches);
  return emptyPosterField(m, "fulltime_poster_url", applied) ? m!.id : null;
}

/** 포스터 칸을 채워도 되는지 — 경기가 있고, 열이 있고(마이그레이션 뒤), 비어 있고, 넣었거나 관리자가 지운 기록이 없을 때 */
function emptyPosterField(m: MatchLite | undefined, field: "matchday_poster_url" | "fulltime_poster_url", applied: ReadonlySet<string>): boolean {
  return Boolean(m && field in m && !m[field] && !applied.has(appliedNextKey(m.id, field)));
}

export type NextFields = "next_poster_url" | "next_post_url";
export type LineupFields = "lineup_poster_url" | "lineup_post_url";

/**
 * 포스터 글(NEXT MATCH, 선발 라인업) → 그 경기의 포스터/게시물 두 칸. 글 모양이 같아 parseNextMatch 로 읽는다.
 * 같은 서울 날짜 + 같은 상대(띄어쓰기, 대소문자 무시) 경기가 정확히 하나일 때만. 홈/원정은 보지 않는다.
 * 채울 칸 = 지금 비어 있고, 넣었거나 관리자가 지운 기록(applied)이 없는 칸. 열이 없는 DB(마이그레이션 전)면 아무것도 안 한다. 못 찾으면 메모만.
 */
function planPosterPair<F extends NextFields | LineupFields>(
  post: IgPost,
  matches: readonly MatchLite[],
  applied: ReadonlySet<string>,
  label: string,
  manual: string,
  pair: readonly [F, F],
): { matchId: string; fields: F[]; postUrl: string } | { note: string | null } {
  const h = parseNextMatch(post.caption, post.takenAt);
  if (!h.opponent || !h.date) return { note: `${label} 글에서 상대/날짜를 읽지 못함 — 관리자 › 경기에서 ${manual} 직접` };
  const hits = matches.filter((m) => kstDateTime(Date.parse(m.kickoff) / 1000).slice(0, 10) === h.date && sameTeam(m.opponent, h.opponent!));
  if (hits.length !== 1)
    return { note: hits.length ? `${label}: ${h.date} ${h.opponent} 경기가 ${hits.length}개 — 연결하지 않음` : `${label}: ${h.date} ${h.opponent} 경기를 찾지 못함 — 연결하지 않음` };
  const m = hits[0];
  if (!(pair[0] in m)) return { note: null };
  const fields = pair.filter((f) => !m[f] && !applied.has(appliedNextKey(m.id, f)));
  return { matchId: m.id, fields, postUrl: `https://www.instagram.com/p/${post.code}/` };
}

/** NEXT MATCH 글 → 그 경기의 NEXT 포스터/게시물 칸 (D-102) */
export function planNextMatch(
  post: IgPost,
  matches: readonly MatchLite[],
  applied: ReadonlySet<string>,
): { matchId: string; fields: NextFields[]; postUrl: string } | { note: string | null } {
  return planPosterPair(post, matches, applied, "NEXT MATCH", "NEXT MATCH 포스터를", ["next_poster_url", "next_post_url"]);
}

/** 선발 라인업 글 → 그 경기의 선발 라인업 포스터/게시물 칸 (D-103). 규칙은 NEXT MATCH 와 같다 */
export function planLineup(
  post: IgPost,
  matches: readonly MatchLite[],
  applied: ReadonlySet<string>,
): { matchId: string; fields: LineupFields[]; postUrl: string } | { note: string | null } {
  return planPosterPair(post, matches, applied, "선발 라인업", "선발 라인업을", ["lineup_poster_url", "lineup_post_url"]);
}

export const appliedNextKey = (matchId: string, field: string) => `${matchId}:${field}`;

/** [이름, 골 수] → "김영록 2, 윤창욱" (한 골이면 숫자 없음) */
export function ballScorersText(list: ReadonlyArray<readonly [string, number]>): string | null {
  if (!list.length) return null;
  return cut(list.map(([name, n]) => (n > 1 ? `${name} ${n}` : name)).join(", "), 300);
}

export type ResultUpdate = { id: string; status: "finished"; score_us: number; score_them: number; scorers: string | null };
/** 득점자 확인에 쓰는 명단 — 활동 선수 */
export type ScorerRoster = ReadonlyArray<{ name: string; number?: number | null; is_active: boolean }>;

const UNREADABLE_SCORERS = "득점 줄을 다 읽지 못함 — 확인 필요, 관리자 › 경기에서 득점자 입력";

/**
 * 득점 조각 → 득점자 글 (총괄 4차 검토: 확실할 때만).
 * 이름은 활동 선수 이름과 정확히 같아야 한다('이름(No.N)' 이면 그 번호의 같은 이름 선수). 자책골은 OWN_GOAL_NAMES 만.
 * 합(자책골 포함) = 우리 점수일 때만 글. 못 읽은 조각/명단에 없는 이름이면 'unreadable', 다 읽었는데 합이 다르면 'mismatch'.
 */
export function resultScorers(
  goals: ResultHint["goals"],
  scoreUs: number,
  roster: ScorerRoster,
): { scorers: string | null; problem: "unreadable" | "mismatch" | null } {
  if (goals === null) return { scorers: null, problem: "unreadable" };
  const active = roster.filter((p) => p.is_active);
  const list: Array<[string, number]> = [];
  let total = 0;
  for (const [raw, n] of goals) {
    const name = raw.replace(/\s+/g, " ").trim();
    total += n;
    if (OWN_GOAL_NAMES.includes(name)) continue;
    const no = /^(.+?)\s*\(\s*No\.\s*(\d{1,2})\s*\)$/i.exec(name);
    // 동명이인(활동 선수 둘 이상)은 번호가 있어야 하고, 글에도 '이름(No.N)' 그대로 남긴다 — 번호 없으면 누군지 몰라 못 읽음
    const ok = no
      ? active.some((p) => p.name === no[1].trim() && p.number === Number(no[2]))
      : active.filter((p) => p.name === name).length === 1;
    if (!ok) return { scorers: null, problem: "unreadable" };
    const label = no ? `${no[1].trim()}(No.${Number(no[2])})` : name;
    const prev = list.find((x) => x[0] === label);
    if (prev) prev[1] += n;
    else list.push([label, n]);
  }
  if (goals.length === 0) return { scorers: null, problem: scoreUs > 0 ? "unreadable" : null };
  if (total !== scoreUs) return { scorers: null, problem: "mismatch" };
  return { scorers: ballScorersText(list), problem: null };
}

/** 경기결과 → 최근 7일 안 같은 상대 경기에 점수/득점. 이미 결과가 있으면 그대로 둔다 */
export function planResult(post: IgPost, matches: readonly MatchLite[], roster: ScorerRoster = []): { update: ResultUpdate | null; note: string | null } {
  const r = parseResult(post.caption);
  if (r.scoreUs === null || r.scoreThem === null || !r.opponent)
    return { update: null, note: `경기결과 글의 점수를 쓰지 않음 (${r.scoreIssue ?? "상대를 읽지 못함"}${r.opponent ? `, 상대 ${r.opponent}` : ""}) — 확인 필요, 관리자 › 경기에서 입력` };
  const at = post.takenAt * 1000;
  const found = matches
    .filter((m) => sameTeam(m.opponent, r.opponent!) && Date.parse(m.kickoff) <= at + 3_600_000 && Date.parse(m.kickoff) >= at - 7 * 86_400_000)
    .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff))[0];
  const score = `${r.scoreUs}:${r.scoreThem}`;
  if (!found) return { update: null, note: `최근 7일 안 ${r.opponent} 경기를 찾지 못함 (결과 ${score}) — 관리자 › 경기에서 입력` };
  const s = resultScorers(r.goals, r.scoreUs, roster);
  // 득점 줄을 다 읽었는데 합이 점수와 다르면 점수도 믿지 않는다
  if (s.problem === "mismatch") return { update: null, note: `경기결과 글의 득점 합이 점수(${score})와 다름 — 확인 필요, 관리자 › 경기에서 입력` };
  if (found.status === "finished") {
    const same = found.score_us === r.scoreUs && found.score_them === r.scoreThem;
    if (!same) return { update: null, note: `이미 입력된 결과(${found.score_us}:${found.score_them})와 글(${score})이 다름 — 확인 필요` };
    // 다시 시도할 때도 메모가 남게 — 같은 점수로 이미 넣었지만 득점자가 비어 있고 글의 득점 줄을 다 읽지 못했으면 다시 알린다
    return { update: null, note: s.problem === "unreadable" && !found.scorers ? UNREADABLE_SCORERS : null };
  }
  return {
    update: { id: found.id, status: "finished", score_us: r.scoreUs, score_them: r.scoreThem, scorers: s.scorers },
    note: s.problem === "unreadable" ? UNREADABLE_SCORERS : null,
  };
}

// ── 경기 글 → 구단 소식 (총괄 2026-11-16, 소유자 ㄱㄱ: 인스타 경기 글을 구단 소식에도) ──
// 라운드/상대/일시/장소/홈원정은 글이 아니라 연결된 경기 행에서. 경기를 못 찾으면 기사를 만들지 않고 메모.

/** 화면에 쓰는 우리 구단 이름 */
export const CLUB_NAME = "서울은평 덴포스";
const WEEKDAY = "일월화수목금토";

/** 경기 시각 → '11.15 (일) 14:00' (한국 시간) */
export function matchWhen(kickoff: string): string {
  const d = new Date(Date.parse(kickoff) + 9 * 3_600_000);
  const mm = d.getUTCMonth() + 1;
  return `${mm}.${String(d.getUTCDate()).padStart(2, "0")} (${WEEKDAY[d.getUTCDay()]}) ${d.toISOString().slice(11, 16)}`;
}

/**
 * 이 글이 가리키는 경기 행. 못 찾거나 여럿이면 null.
 *  MATCH DAY, 선발 라인업 — 글 날짜(서울)와 같은 날 + 같은 상대 / 경기결과 — 최근 7일 같은 상대(점수를 못 읽어도 '🆚 상대' 로)
 *  MATCH PHOTO — 최근 7일 안 경기가 정확히 하나이고 그게 3일 안 (연속 경기 때 앞 경기 사진이 뒤 경기에 붙지 않게)
 */
export function matchForPost(post: IgPost, type: IgPostType, matches: readonly MatchLite[]): MatchLite | null {
  const at = post.takenAt * 1000;
  if (type === "matchday" || type === "lineup") {
    const hint = parseMatchday(post.caption);
    if (!hint.opponent) return null;
    const date = kstDate(post.takenAt);
    const found = matches.filter((x) => kstDateTime(Date.parse(x.kickoff) / 1000).slice(0, 10) === date && sameTeam(x.opponent, hint.opponent!));
    return found.length === 1 ? found[0] : null;
  }
  if (type === "result") {
    const r = parseResult(post.caption);
    if (!r.opponent) return null;
    const found = matches
      .filter((x) => sameTeam(x.opponent, r.opponent!) && Date.parse(x.kickoff) <= at + 3_600_000 && Date.parse(x.kickoff) >= at - 7 * 86_400_000)
      .sort((a, b) => Date.parse(b.kickoff) - Date.parse(a.kickoff));
    return found[0] ?? null;
  }
  if (type === "photo") {
    const week = matches.filter((x) => Date.parse(x.kickoff) <= at && Date.parse(x.kickoff) >= at - 7 * 86_400_000);
    return week.length === 1 && Date.parse(week[0].kickoff) >= at - 3 * 86_400_000 ? week[0] : null;
  }
  return null;
}

/** '[1R] ' 같은 머리 — 라운드가 없으면 빈칸 */
const roundTag = (m: MatchLite, suffix = "") => (m.round ? `[${m.round}${suffix}] ` : "");
/** 본문용 글 — 꾸민 글씨는 보통 글자로, 이모지 빼고, 해시태그 줄 빼고 */
const captionBody = (post: IgPost) => captionLines(siteCaption(post.caption)).map(plainText).filter(Boolean).join("\n");
const igLink = (post: IgPost) => `구단 공식 인스타그램 게시물: https://www.instagram.com/p/${post.code}/`;

/** MATCH DAY → 구단뉴스 '[1R] 노원제너FS전 매치데이 — 11.15 (일) 14:00 파주NFC풋살장' */
/**
 * withCaption: 그 글 처리에서 확인 필요 메모가 하나라도 생겼으면 false — 글(캡션)을 본문에 싣지 않고 경기 행 값만
 * (제목은 DB 3:3 인데 본문에 글의 2:3 이 같이 나가지 않게)
 */
export function matchdayNews(post: IgPost, m: MatchLite, imageUrl: string | null, withCaption = true): NewsDraft {
  const when = matchWhen(m.kickoff);
  const place = m.venue ? ` ${m.venue}` : "";
  const title = `${roundTag(m)}${m.opponent}전 매치데이 — ${when}${place}`;
  const summary = `${[m.competition, m.round].filter(Boolean).join(" ")} ${m.opponent}전, ${when}${place}${m.is_home === undefined ? "" : m.is_home ? " (홈)" : " (원정)"}`.trim();
  const body = [summary, withCaption ? captionBody(post) : "", igLink(post)].filter(Boolean).join("\n\n");
  return { category: "news", title: cut(title, 120), date: kstDate(post.takenAt), summary: cut(summary, 300), body, images: imageUrl ? [imageUrl] : [], thumbnail_url: null, video_url: null, published: true };
}

/**
 * 같은 경기 기사 확인 날짜 범위 (서울 'YYYY-MM-DD', 양끝 포함) — 경기 전날 ~ 경기 8일 뒤.
 * 제목에 시즌/날짜가 없는 기사(선발 라인업, 사진, 점수 없는 결과)가 다른 시즌 같은 라운드·상대 기사와 겹쳐 빠지지 않게 (D-103 검토)
 */
export function sameMatchNewsRange(kickoff: string): { from: string; to: string } {
  const k = Date.parse(kickoff) / 1000;
  return { from: kstDate(k - 86_400), to: kstDate(k + 8 * 86_400) };
}

/** 선발 라인업 → 구단뉴스 '[4R] 화성FS전 선발 라인업' (D-103). 요약/본문은 매치데이 기사와 같은 모양, withCaption 도 같다 */
export function lineupNews(post: IgPost, m: MatchLite, imageUrl: string | null, withCaption = true): NewsDraft {
  const when = matchWhen(m.kickoff);
  const place = m.venue ? ` ${m.venue}` : "";
  const title = `${roundTag(m)}${m.opponent}전 선발 라인업`;
  const summary = `${[m.competition, m.round].filter(Boolean).join(" ")} ${m.opponent}전 선발 라인업, ${when}${place}${m.is_home === undefined ? "" : m.is_home ? " (홈)" : " (원정)"}`.trim();
  const body = [summary, withCaption ? captionBody(post) : "", igLink(post)].filter(Boolean).join("\n\n");
  return { category: "news", title: cut(title, 120), date: kstDate(post.takenAt), summary: cut(summary, 300), body, images: imageUrl ? [imageUrl] : [], thumbnail_url: null, video_url: null, published: true };
}

/**
 * FULL TIME / 경기결과 → 구단뉴스. 경기 행이 종료(점수 있음)면 '[1R 결과] 노원제너FS 7 : 0 서울은평 덴포스'(홈팀 먼저),
 * 아니면 '[1R] 노원제너FS전 경기 결과' (점수 없이). 점수는 글이 아니라 DB 값(동기화가 쓴 값이든 관리자 값이든).
 */
/** 결과 기사 점수 줄 (홈팀 먼저). 경기 행이 종료가 아니면 null */
function resultLine(m: MatchLite): string | null {
  if (m.status !== "finished" || m.score_us === null || m.score_them === null) return null;
  return m.is_home !== false ? `${CLUB_NAME} ${m.score_us} : ${m.score_them} ${m.opponent}` : `${m.opponent} ${m.score_them} : ${m.score_us} ${CLUB_NAME}`;
}

/** 같은 경기 결과 기사로 볼 제목들 — 점수 제목 + 점수 없는 제목 (같은 경기 두 번째 글이면 넣지 않게) */
export function resultTitles(m: MatchLite): string[] {
  const line = resultLine(m);
  return [...(line ? [cut(`${roundTag(m, " 결과")}${line}`, 120)] : []), cut(`${roundTag(m)}${m.opponent}전 경기 결과`, 120)];
}

export function resultNews(post: IgPost | null, m: MatchLite, imageUrl: string | null, date: string, withCaption = true): NewsDraft {
  const line = resultLine(m);
  const known = line !== null;
  const title = line ? `${roundTag(m, " 결과")}${line}` : `${roundTag(m)}${m.opponent}전 경기 결과`;
  const comp = [m.competition, m.round].filter(Boolean).join(" ");
  const summary = `${comp} ${m.opponent}전${line ? ` ${line}` : " 경기 결과"} (${matchWhen(m.kickoff)}${m.venue ? ` ${m.venue}` : ""})`.trim();
  const scorers = known && m.scorers ? `득점: ${m.scorers}` : "";
  const body = [summary, scorers, post && withCaption ? captionBody(post) : "", post ? igLink(post) : ""].filter(Boolean).join("\n\n");
  return { category: "news", title: cut(title, 120), date, summary: cut(summary, 300), body, images: imageUrl ? [imageUrl] : [], thumbnail_url: null, video_url: null, published: true };
}

/** MATCH PHOTO → 구단사진 '1R 노원제너FS전 경기 사진' */
export function photoNews(post: IgPost, m: MatchLite, imageUrls: string[], withCaption = true): NewsDraft {
  const title = `${m.round ? `${m.round} ` : ""}${m.opponent}전 경기 사진`;
  const summary = `${[m.competition, m.round].filter(Boolean).join(" ")} ${m.opponent}전 (${matchWhen(m.kickoff)}${m.venue ? ` ${m.venue}` : ""})`.trim();
  const body = [summary, withCaption ? captionBody(post) : "", igLink(post)].filter(Boolean).join("\n\n");
  return { category: "photo", title: cut(title, 120), date: kstDate(post.takenAt), summary: cut(summary, 300), body, images: imageUrls, thumbnail_url: null, video_url: null, published: true };
}
