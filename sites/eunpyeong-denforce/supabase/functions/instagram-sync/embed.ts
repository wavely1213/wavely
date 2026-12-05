// 구단 인스타그램 새 게시물 확인 (D-064) — 공개 프로필 임베드 HTML 읽기 + 게시물 종류 나누기. 순수 함수만 (테스트: instagram-embed.test.ts).
// 프로필 임베드(instagram.com/<계정>/embed/)는 로그인 없이 최근 게시물 6개를 HTML 안의 contextJSON 에 담아 준다.
// 종류별 사이트 반영 규칙은 DOMAIN_KNOWLEDGE BR-029.

export type IgPostType = "reel" | "welcome" | "farewell" | "matchday" | "nextmatch" | "lineup" | "result" | "photo" | "other";

export type IgPost = {
  code: string;
  id: string;
  /** GraphImage / GraphVideo / GraphSidecar */
  typename: string;
  isVideo: boolean;
  /** 게시 시각 (unix 초) */
  takenAt: number;
  caption: string;
  displayUrl: string;
};

type MediaNode = {
  __typename?: string;
  id?: string;
  shortcode?: string;
  is_video?: boolean;
  taken_at_timestamp?: number;
  display_url?: string;
  edge_media_to_caption?: { edges?: { node?: { text?: string } }[] };
};

/** 임베드 HTML → 게시물 목록 (최신순 그대로). contextJSON 이 없거나 모양이 바뀌면 오류 — 조용히 0개로 넘어가지 않게 */
export function parseProfileEmbed(html: string): IgPost[] {
  const m = /"contextJSON":("(?:[^"\\]|\\.)*")/.exec(html);
  if (!m) throw new Error("contextJSON 없음 — 인스타그램 임베드 모양이 바뀌었거나 막혔습니다");
  const context = JSON.parse(JSON.parse(m[1]) as string) as { context?: { graphql_media?: { shortcode_media?: MediaNode }[] } };
  const list = context.context?.graphql_media;
  if (!Array.isArray(list)) throw new Error("graphql_media 없음 — 인스타그램 임베드 모양이 바뀌었습니다");
  return list.map(({ shortcode_media: n }) => {
    if (!n?.shortcode || !n.id || typeof n.taken_at_timestamp !== "number") throw new Error("게시물 칸이 빠졌습니다 (shortcode/id/taken_at)");
    return {
      code: n.shortcode,
      id: n.id,
      typename: n.__typename ?? "",
      isVideo: n.is_video === true,
      takenAt: n.taken_at_timestamp,
      caption: n.edge_media_to_caption?.edges?.[0]?.node?.text ?? "",
      displayUrl: n.display_url ?? "",
    };
  });
}

/** 게시물 종류 — 글 첫 부분의 구단 머리말로 나눈다 (𝑾𝑬𝑳𝑪𝑶𝑴𝑬 같은 꾸밈 글자는 NFKC 로 보통 글자로) */
export function classifyPost(post: Pick<IgPost, "caption" | "isVideo">): IgPostType {
  if (post.isVideo) return "reel";
  const head = post.caption.normalize("NFKC").slice(0, 80).toUpperCase();
  // 결과 글은 첫 줄로만, 다른 종류보다 먼저 (총괄 4차 검토 2026-11-15):
  //  FULL TIME — 첫 줄 전체가 꾸밈/공백/구두점 + (라운드) + FULL TIME + 꾸밈/공백/구두점 ('FULL TIME 까지 함께 뛰겠습니다' 는 아님)
  //  경기결과 — 첫 줄에 있을 때만
  const first = (head.split("\n").find((l) => l.trim()) ?? "").trim();
  if (/^[\p{Extended_Pictographic}\p{Variation_Selector}\p{P}\p{Z}\s]*(?:\d+\s*R\s*)?FULL[\s-]?TIME[\p{Extended_Pictographic}\p{Variation_Selector}\p{P}\p{Z}\s]*$/u.test(first)) return "result";
  if (/경기 ?결과/.test(first)) return "result";
  // NEXT MATCH — 첫 줄이 (꾸밈) NEXT MATCH (꾸밈) 일 때만 (D-102). MATCH DAY 보다 먼저
  if (/^[\p{Extended_Pictographic}\p{Variation_Selector}\p{P}\p{Z}\s]*NEXT\s*MATCH[\p{Extended_Pictographic}\p{Variation_Selector}\p{P}\p{Z}\s]*$/u.test(first)) return "nextmatch";
  // 선발 라인업 — 첫 줄이 (꾸밈) 머리말 (꾸밈) 일 때만 (D-103, '𝗦𝗧𝗔𝗥𝗧𝗜𝗡𝗚 𝗩' → STARTING V). 'STARTING 멤버 공개합니다' 는 아님.
  // WELCOME / MATCH DAY 보다 먼저 — 본문에 다른 머리말이 있어도 첫 줄이 정한다.
  // 꾸밈에 키캡(5️⃣ 의 U+20E3)·ZWJ 이모지·피부색·국기 조각도 넣는다 (검토 2026-12-05)
  if (/^[\p{Extended_Pictographic}\p{Variation_Selector}\p{Emoji_Modifier}\p{Regional_Indicator}\p{M}\p{Cf}\p{P}\p{Z}\s]*(?:STARTING(?:\s*(?:V|5|FIVE|XI|LINE[\s-]?UP|MEMBERS?))?|LINE[\s-]?UP|선발(?:\s*(?:라인업|명단))?)[\p{Extended_Pictographic}\p{Variation_Selector}\p{Emoji_Modifier}\p{Regional_Indicator}\p{M}\p{Cf}\p{P}\p{Z}\s]*$/u.test(first)) return "lineup";
  if (/WELCOME/.test(head)) return "welcome";
  if (/GOOD ?LUCK|THANK ?YOU/.test(head)) return "farewell";
  if (/MATCH ?DAY/.test(head)) return "matchday";
  if (/MATCH ?PHOTO/.test(head)) return "photo";
  return "other";
}

/** unix 초 → 한국 시간 "YYYY-MM-DD HH:MM" */
export function kstDateTime(unixSeconds: number): string {
  return new Date((unixSeconds + 9 * 3600) * 1000).toISOString().slice(0, 16).replace("T", " ");
}

/** 우리 구단 이름 — 줄여 쓴 이름(은평덴포스, 덴포스, 은평FS)과 영문도 */
const CLUB = /서울\s*은평|은평\s*(덴포스|FS)|덴포스|EUNPYEONG|DENFORCE/i;

/** "13:00", "오후 2:00", "2:00 PM" → 24시간 "HH:MM". 오전/오후 표시 없이 9시 전이면 잘못 읽었을 수 있어 null */
export function kickoffTime(text: string): string | null {
  const m = /(\d{1,2}):(\d{2})/.exec(text);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2];
  const pm = /오후|PM|P\.M\./i.test(text);
  const am = /오전|AM|A\.M\./i.test(text);
  if (pm && h < 12) h += 12;
  if (am && h === 12) h = 0;
  if (h > 23 || Number(min) > 59) return null;
  if (!pm && !am && h < 9) return null;
  return `${String(h).padStart(2, "0")}:${min}`;
}

export type MatchdayHint = { heading: string; opponent: string | null; time: string | null; venue: string | null };

/**
 * MATCH DAY 글 → 대회/라운드 줄, 상대, 시작 시각, 경기장. 예:
 * "🔵MATCH DAY⚪️\n\n15라운드\n🆚 서울은평덴포스 vs 전주시민풋살구단\n🕑 13:00\n📍 은평다목적체육관"
 * 홈/원정은 글에 없다 — 반영할 때 경기장·연맹 일정으로 정한다.
 */
export function parseMatchday(caption: string): MatchdayHint {
  const lines = caption.split("\n").map((l) => l.trim()).filter(Boolean);
  const vsAt = lines.findIndex((l) => /\bvs\b/i.test(l));
  // 상대만 적힌 '🆚 상대' 줄 위까지가 머리말 (2026-27 모양)
  const soloVs = vsAt < 0 ? lines.findIndex((l) => l.startsWith("🆚")) : -1;
  const end = vsAt >= 0 ? vsAt : soloVs >= 0 ? soloVs : 1;
  const heading = lines.slice(1, end).filter((l) => !l.startsWith("#")).join(" ");
  let opponent: string | null = null;
  if (vsAt >= 0) {
    const sides = lines[vsAt].replace(/^🆚\s*/u, "").split(/\s+vs\s+/i).map((s) => s.trim());
    // 한쪽만 우리 구단일 때만 — 둘 다 아니거나 둘 다면 상대를 모른다
    const ours = sides.filter((s) => CLUB.test(s));
    if (sides.length === 2 && ours.length === 1) opponent = sides.find((s) => !CLUB.test(s)) ?? null;
  }
  // 2026-27 모양: '🆚 노원제너FS' (상대만), '⏰ 11.15 (일) 14:00'
  if (vsAt < 0) {
    const only = lines.find((l) => l.startsWith("🆚"))?.replace(/^🆚\s*/u, "").trim();
    if (only && !CLUB.test(only)) opponent = only;
  }
  const time = kickoffTime(lines.find((l) => l.startsWith("🕑") || l.startsWith("⏰")) ?? "");
  const venue = lines.find((l) => l.startsWith("📍"))?.replace(/^📍\s*/u, "") || null;
  return { heading, opponent, time, venue };
}

export type NextMatchHint = { opponent: string | null; date: string | null; time: string | null };

/**
 * NEXT MATCH 글 → 상대, 경기 날짜(서울 'YYYY-MM-DD'), 시각 (D-102). 예:
 * "NEXT MATCH 🔵⚪️\n\n🆚 용인지솔FS\n⏰ 11.21 (토) 14:00\n📍 파주NFC풋살장"
 * 날짜에 연도가 없어, 글 올린 날(서울) 이후 가장 가까운 그 월.일로 본다(12월 글의 1월 경기는 다음 해).
 * 선발 라인업 글(D-103, 'STARTING V\n\n🆚 화성FS\n⏰ 12.05 (토) 14:00 …')도 같은 모양이라 이것으로 읽는다.
 */
export function parseNextMatch(caption: string, takenAt: number): NextMatchHint {
  const { opponent, time } = parseMatchday(caption);
  const clock = caption.split("\n").map((l) => l.trim()).find((l) => l.startsWith("⏰") || l.startsWith("🕑")) ?? "";
  const md = /(\d{1,2})\s*[./]\s*(\d{1,2})/.exec(clock);
  let date: string | null = null;
  if (md) {
    const month = Number(md[1]);
    const day = Number(md[2]);
    const posted = kstDateTime(takenAt).slice(0, 10);
    let year = Number(posted.slice(0, 4));
    const pad = (n: number) => String(n).padStart(2, "0");
    if (`${year}-${pad(month)}-${pad(day)}` < posted) year += 1;
    const d = new Date(Date.UTC(year, month - 1, day));
    // 2.30 처럼 없는 날짜는 버린다
    if (month >= 1 && month <= 12 && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) date = `${year}-${pad(month)}-${pad(day)}`;
  }
  return { opponent, date, time };
}

export type ResultHint = {
  opponent: string | null;
  scoreUs: number | null;
  scoreThem: number | null;
  /** 점수를 쓰지 않는 이유 (메모용). null 이면 점수 있음 */
  scoreIssue: string | null;
  /**
   * 득점 조각 [글의 이름 그대로, 골 수] — 이름이 선수인지는 planResult 가 명단으로 확인한다.
   * 자책골은 이름 '자책골'. 득점 줄이 없으면 [], 모양이 어긋난 조각이 있으면 null.
   */
  goals: Array<[string, number]> | null;
};

/** 자책골 표기 — 정확히 이것만 */
export const OWN_GOAL_NAMES = ["자책골", "O.G", "OG", "상대 자책골"];

const DECOR = "[\\p{Extended_Pictographic}\\p{Variation_Selector}\\s]";
/** 줄 앞뒤 꾸밈 이모지(🔵 … ⚪️) 떼기 */
const trimDecor = (l: string) => l.replace(new RegExp(`^${DECOR}+|${DECOR}+$`, "gu"), "");
/** 시계 이모지 줄과 날짜(11.15, 11/15)가 든 줄 — 점수 꼴을 셀 때 뺀다 */
const isTimeOrDateLine = (l: string) => /^[⏰⏱⌚🕐-🕧]/u.test(l) || /\d{1,2}\s*[./]\s*\d{1,2}/.test(l);
/** 점수 꼴: N : N, N:N, N-N, N – N */
const SCORE_ANY = /\d+\s*[:\-–]\s*\d+/g;
/** 점수 줄에 있으면 안 되는 표시 (전반/후반/최종/HT 등 어떤 것이든) */
const MARKER = /전반|후반|최종|연장|승부차기|하프|\bHT\b|H\.T|HALF|FULL|결과|점수|스코어|\bPK\b/i;

/** '⚽ 김영록 2, 윤창욱' / '⚽ 김영록 2골' — 쉼표로 나눈 조각마다 [이름, 골 수]. 골 수는 '2골' 또는 띄어 쓴 숫자만 */
function ballPieces(lines: readonly string[]): Array<[string, number]> | null {
  const out: Array<[string, number]> = [];
  for (const line of lines) {
    if (!line.startsWith("⚽")) continue;
    for (const raw of line.replace(/^(?:⚽️?\s*)+/u, "").split(/[,，]/)) {
      const part = raw.trim();
      if (!part) continue;
      const m = /^(.+?)(?:\s+(\d{1,2})\s*골?|\s*(\d{1,2})\s*골)?$/u.exec(part);
      if (!m || !m[1].trim()) return null;
      out.push([m[1].trim(), Number(m[2] ?? m[3] ?? 1)]);
    }
  }
  return out;
}

const HALF = "(?:전반|후반|연장)";
const MINUTE = "'?\\d{1,3}(?:′|분|')?";
/** '백승하 전반 5, 후반 6, 14' / "O.G 후반 '6" (2025-26 모양) — 골 수 = 분 개수 */
const NAME_FIRST = new RegExp(`^(\\S+)\\s+${HALF}\\s*${MINUTE}((?:\\s*,\\s*(?:${HALF}\\s*)?${MINUTE})*)$`, "u");

/** 분 표기 득점 줄 (⚽ 없는 글) — 줄 하나 = 한 선수, 모양이 어긋난 줄이 있으면 null */
function minutePieces(lines: readonly string[]): Array<[string, number]> | null {
  const out: Array<[string, number]> = [];
  for (const line of lines) {
    const m = NAME_FIRST.exec(trimDecor(line));
    if (!m) return null;
    out.push([m[1], 1 + (m[2].match(/\d{1,3}/g) ?? []).length]);
  }
  return out;
}

/**
 * 경기결과 글 → 상대, 점수, 득점 조각 (총괄 4차 검토: 단순 + 엄격, 틀린 값보다 빈 칸 + 메모).
 * 점수: 시계/날짜 줄을 뺀 글 전체에서 점수 꼴이 정확히 1개이고, 그 줄이 꾸밈 이모지 말고
 *       '우리 N : N 상대' / '상대 N : N 우리' 뿐일 때만(우리 구단 이름이 정확히 한쪽, 전반/최종/HT 같은 표시 없음).
 * 득점: ⚽ 줄이 있으면 그것만, 없으면 점수 줄 뒤의 전반/후반/연장 든 줄(분 표기).
 */
export function parseResult(caption: string): ResultHint {
  const lines = caption.split("\n").map((l) => l.trim()).filter(Boolean);
  const counted = lines.filter((l) => !isTimeOrDateLine(l) && !l.startsWith("#"));
  const scoreLines = counted.filter((l) => (l.match(SCORE_ANY) ?? []).length > 0);
  const total = counted.reduce((n, l) => n + (l.match(SCORE_ANY) ?? []).length, 0);
  let opponent: string | null = null;
  let scoreUs: number | null = null;
  let scoreThem: number | null = null;
  let scoreIssue: string | null = null;
  let scoreLine: string | null = null;
  if (total === 0) scoreIssue = "점수 줄 없음";
  else if (total > 1) scoreIssue = `점수 꼴이 ${total}개 (전반/최종 등) — 어느 것이 최종인지 모름`;
  else {
    const line = trimDecor(scoreLines[0]);
    const m = /^(.+?)\s+(\d+)\s*[:\-–]\s*(\d+)\s+(.+)$/.exec(line);
    if (!m || MARKER.test(line)) scoreIssue = "점수 줄에 팀 이름 말고 다른 글자가 있음";
    else {
      const [left, a, b, right] = [m[1].trim(), Number(m[2]), Number(m[3]), m[4].trim()];
      if (CLUB.test(left) && !CLUB.test(right)) [opponent, scoreUs, scoreThem] = [right, a, b];
      else if (CLUB.test(right) && !CLUB.test(left)) [opponent, scoreUs, scoreThem] = [left, b, a];
      else scoreIssue = "점수 줄에서 우리 팀이 어느 쪽인지 모름";
      if (scoreUs !== null) scoreLine = scoreLines[0];
    }
  }
  // 상대가 '🆚 노원제너FS' 줄에만 있는 모양 (2026-27) — 게시물 링크용
  if (!opponent) {
    const vs = lines.find((l) => l.startsWith("🆚"))?.replace(/^🆚\s*/u, "").trim();
    if (vs && !/\bvs\b/i.test(vs) && !CLUB.test(vs)) opponent = vs;
  }
  const hasBall = lines.some((l) => l.startsWith("⚽"));
  const after = scoreLine ? lines.slice(lines.indexOf(scoreLine) + 1) : [];
  const goals = hasBall ? ballPieces(lines) : minutePieces(after.filter((l) => !l.startsWith("#") && /(전반|후반|연장)/.test(l)));
  return { opponent, scoreUs, scoreThem, scoreIssue: scoreUs === null ? (scoreIssue ?? "점수를 읽지 못함") : null, goals };
}

/** 사이트에 이미 넣은 게시물 코드 — postings.url 의 /p/<코드>/ 또는 /reel/<코드>/ (계정 이름이 낀 주소도). 모든 구단 게시물은 포스팅에 들어간다 (BR-029) */
export function knownCodes(urls: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const u of urls) {
    const m = /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|tv)\/([A-Za-z0-9_-]+)/.exec(u);
    if (m) out.add(m[1]);
  }
  return out;
}
