// 선발 라인업 글 → 경기의 선발 라인업 포스터/게시물 칸 + 구단뉴스 (D-103) — 실행: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyPost, parseNextMatch, type IgPost } from "../supabase/functions/instagram-sync/embed.ts";
import { appliedNextKey, lineupNews, matchForPost, planLineup, planNextMatch, postingDraft, sameMatchNewsRange, type MatchLite } from "../supabase/functions/instagram-sync/plan.ts";

// 실제 글 DgjX32YJnWf (2026-12-05 13:02 KST) — 첫 줄은 수학 굵은 글자
const LINEUP = "𝗦𝗧𝗔𝗥𝗧𝗜𝗡𝗚 𝗩\n\n🆚 화성FS\n⏰ 12.05 (토) 14:00\n📍 은평다목적체육관\n📺 Youtube 생중계[한국풋살연맹KFL], SOOP\n\n#덴포스 #서울은평덴포스 #fk리그";
// 같은 경기 NEXT MATCH 글
const NEXT = "NEXT MATCH 🔵⚪️\n\n🆚 화성FS\n⏰ 12.05 (토) 14:00\n📍 은평다목적체육관\n📺 Youtube 생중계[한국풋살연맹KFL], SOOP\n\n#서울은평덴포스 #덴포스 #fk리그";
const T = Date.parse("2026-12-05T04:02:34Z") / 1000;
const post = (caption = LINEUP, takenAt = T): IgPost => ({ code: "DgjX32YJnWf", id: "1", typename: "GraphImage", isVideo: false, takenAt, caption, displayUrl: "" });
const R4: MatchLite = {
  id: "m4",
  kickoff: "2026-12-05T05:00:00Z",
  opponent: "화성FS",
  status: "scheduled",
  score_us: null,
  score_them: null,
  venue: "은평다목적체육관",
  competition: "키움증권 2026-27 FK리그1",
  round: "4R",
  is_home: true,
  next_poster_url: null,
  next_post_url: null,
  lineup_poster_url: null,
  lineup_post_url: null,
};
const POST_URL = "https://www.instagram.com/p/DgjX32YJnWf/";
const IMG = "https://x.supabase.co/storage/v1/object/public/media/news/ig-DgjX32YJnWf-1.jpg";
const c = (caption: string) => classifyPost({ caption, isVideo: false });

test("classifyPost: 실제 STARTING V 글(수학 굵은 글자)은 lineup, 같은 경기 NEXT MATCH 글은 그대로 nextmatch", () => {
  assert.equal(c(LINEUP), "lineup");
  assert.equal(c(NEXT), "nextmatch");
});

test("classifyPost: 첫 줄이 (꾸밈) 선발 라인업 머리말 (꾸밈) 뿐이면 lineup — 대소문자, 띄어쓰기, 꾸밈 허용", () => {
  for (const head of [
    "STARTING V",
    "Starting 5",
    "STARTING FIVE",
    "STARTING XI",
    "STARTING",
    "STARTING LINEUP",
    "starting line-up",
    "STARTING LINE UP",
    "STARTING MEMBER",
    "STARTING MEMBERS",
    "LINE UP",
    "LINEUP 🔵⚪️",
    "🔵 Line-Up ⚪️",
    "선발 라인업",
    "선발라인업",
    "선발 명단",
    "선발",
    "STARTING Ⅴ",
    "𝑺𝑻𝑨𝑹𝑻𝑰𝑵𝑮 𝑽 🔵⚪️",
    "[STARTING V]",
  ])
    assert.equal(c(`${head}\n\n🆚 화성FS\n⏰ 12.05 (토) 14:00`), "lineup", head);
});

test("classifyPost: 첫 줄에 다른 말이 있으면 lineup 이 아니다", () => {
  assert.equal(c("STARTING 멤버 공개합니다\n🆚 화성FS"), "other");
  assert.equal(c("오늘의 선발 라인업을 공개합니다"), "other");
  assert.equal(c("LINE UP 공개 🔥"), "other");
  assert.equal(c("선발 투수"), "other");
  assert.equal(c("STARTING VOICE"), "other");
  assert.equal(c("응원 감사합니다\nSTARTING V"), "other", "둘째 줄 머리말은 보지 않는다");
});

test("classifyPost: 첫 줄이 선발 라인업이면 본문의 WELCOME / THANK YOU / MATCH DAY 보다 먼저, 다른 머리말 첫 줄은 그대로", () => {
  assert.equal(c("STARTING V\n\nMATCH DAY 🔵⚪️\n🆚 화성FS"), "lineup");
  assert.equal(c("STARTING V\n\n응원 THANK YOU"), "lineup");
  assert.equal(c("𝑴𝑨𝑻𝑪𝑯 𝑫𝑨𝒀 🔵⚪️\nSTARTING V"), "matchday");
  assert.equal(c("𝑭𝑼𝑳𝑳 𝑻𝑰𝑴𝑬\nSTARTING V"), "result");
  assert.equal(c("NEXT MATCH\nLINE UP"), "nextmatch");
  assert.equal(c("MATCH PHOTO📷\n선발 라인업"), "photo");
  assert.equal(classifyPost({ caption: LINEUP, isVideo: true }), "reel", "영상은 글과 상관없이 릴스");
});

test("parseNextMatch: 선발 라인업 글도 같은 모양으로 상대/날짜/시각", () => {
  assert.deepEqual(parseNextMatch(LINEUP, T), { opponent: "화성FS", date: "2026-12-05", time: "14:00" });
});

test("planLineup: 같은 서울 날짜 + 같은 상대 경기 하나 → 선발 라인업 빈 칸 둘 (NEXT 칸은 건드리지 않음)", () => {
  assert.deepEqual(planLineup(post(), [R4], new Set()), { matchId: "m4", fields: ["lineup_poster_url", "lineup_post_url"], postUrl: POST_URL });
  // NEXT 칸이 차 있거나 NEXT 기록이 있어도 선발 라인업 칸과는 따로
  const nextDone = { ...R4, next_poster_url: "https://x/next.jpg", next_post_url: "https://www.instagram.com/p/N/" };
  const nextApplied = new Set([appliedNextKey("m4", "next_poster_url"), appliedNextKey("m4", "next_post_url")]);
  assert.deepEqual(planLineup(post(), [nextDone], nextApplied), { matchId: "m4", fields: ["lineup_poster_url", "lineup_post_url"], postUrl: POST_URL });
  // 거꾸로 선발 라인업 기록은 NEXT MATCH 칸을 막지 않는다
  const lineupApplied = new Set([appliedNextKey("m4", "lineup_poster_url"), appliedNextKey("m4", "lineup_post_url")]);
  assert.deepEqual(planNextMatch(post(NEXT), [R4], lineupApplied), { matchId: "m4", fields: ["next_poster_url", "next_post_url"], postUrl: POST_URL });
});

test("planLineup: 이미 값이 있거나, 넣었거나 관리자가 지운 칸은 다시 채우지 않는다", () => {
  assert.deepEqual(planLineup(post(), [{ ...R4, lineup_poster_url: "https://x/admin.jpg" }], new Set()), { matchId: "m4", fields: ["lineup_post_url"], postUrl: POST_URL });
  assert.deepEqual(planLineup(post(), [R4], new Set([appliedNextKey("m4", "lineup_post_url")])), { matchId: "m4", fields: ["lineup_poster_url"], postUrl: POST_URL });
  const both = new Set([appliedNextKey("m4", "lineup_poster_url"), appliedNextKey("m4", "lineup_post_url")]);
  assert.deepEqual(planLineup(post(), [R4], both), { matchId: "m4", fields: [], postUrl: POST_URL });
});

test("planLineup: 못 찾거나 둘 이상이면 메모만, 글을 못 읽으면 직접 하라는 메모, 열이 없는 DB 면 아무것도 안 함", () => {
  assert.deepEqual(planLineup(post(), [{ ...R4, opponent: "용인지솔FS" }], new Set()), { note: "선발 라인업: 2026-12-05 화성FS 경기를 찾지 못함 — 연결하지 않음" });
  assert.deepEqual(planLineup(post(), [R4, { ...R4, id: "dup" }], new Set()), { note: "선발 라인업: 2026-12-05 화성FS 경기가 2개 — 연결하지 않음" });
  assert.deepEqual(planLineup(post("STARTING V\n\n📍 은평다목적체육관"), [R4], new Set()), {
    note: "선발 라인업 글에서 상대/날짜를 읽지 못함 — 관리자 › 경기에서 선발 라인업을 직접",
  });
  const old: MatchLite = { ...R4 };
  delete old.lineup_poster_url;
  delete old.lineup_post_url;
  assert.deepEqual(planLineup(post(), [old], new Set()), { note: null });
});

test("matchForPost: 선발 라인업은 매치데이와 같은 규칙 (글 날짜 서울 + 같은 상대 하나)", () => {
  assert.equal(matchForPost(post(), "lineup", [R4])?.id, "m4");
  assert.equal(matchForPost(post(), "lineup", [{ ...R4, opponent: "화성 fs" }])?.id, "m4");
  assert.equal(matchForPost(post(), "lineup", [{ ...R4, kickoff: "2026-12-06T05:00:00Z" }]), null);
  assert.equal(matchForPost(post(), "lineup", [R4, { ...R4, id: "dup" }]), null);
});

test("lineupNews: '[4R] 화성FS전 선발 라인업', 구단뉴스, 본문은 글(보통 글자, 해시태그 빼고) + 인스타 링크", () => {
  const d = lineupNews(post(), R4, IMG);
  assert.equal(d.category, "news");
  assert.equal(d.title, "[4R] 화성FS전 선발 라인업");
  assert.equal(d.summary, "키움증권 2026-27 FK리그1 4R 화성FS전 선발 라인업, 12.05 (토) 14:00 은평다목적체육관 (홈)");
  assert.equal(d.date, "2026-12-05");
  assert.deepEqual(d.images, [IMG]);
  assert.match(d.body, /^키움증권/);
  assert.match(d.body, /STARTING V/);
  assert.doesNotMatch(d.body, /𝗦|#서울은평덴포스|·/u);
  assert.match(d.body, /https:\/\/www\.instagram\.com\/p\/DgjX32YJnWf\/$/);
  assert.ok(!/·/.test(d.title + d.summary), "중간점 없음 (BR-024)");
  assert.deepEqual(lineupNews(post(), R4, null).images, []);
  // 라운드 없으면 머리 없이, 확인 필요 메모가 있던 글은 본문에 글을 싣지 않는다
  assert.equal(lineupNews(post(), { ...R4, round: "" }, IMG).title, "화성FS전 선발 라인업");
  assert.doesNotMatch(lineupNews(post(), R4, IMG, false).body, /STARTING/);
});

test("postingDraft: 선발 라인업 글은 머리말 글처럼 둘째 줄까지 제목 (STARTING V + 상대)", () => {
  const p = postingDraft(post(), "lineup");
  assert.equal(p.title, "𝗦𝗧𝗔𝗥𝗧𝗜𝗡𝗚 𝗩 🆚 화성FS");
  assert.equal(p.url, POST_URL);
  assert.equal(p.posted_on, "2026-12-05");
  assert.notEqual(p.title, postingDraft(post(), "other").title);
});

test("관리자 › 인스타 자동 반영: 종류 이름 '선발 라인업'", async () => {
  const { instagramKindLabel } = await import("../src/lib/admin/instagram.ts");
  assert.equal(instagramKindLabel("lineup"), "선발 라인업");
  assert.equal(instagramKindLabel("nextmatch"), "넥스트매치");
});

test("classifyPost: 키캡 숫자, ZWJ 이모지, 피부색, 국기 꾸밈이 붙은 선발 라인업 머리말도 lineup (검토 2026-12-05)", () => {
  for (const first of ["STARTING 5️⃣", "STARTING 5️⃣ 🔵⚪️", "STARTING Ⅴ 🏃‍♂️", "STARTING V 👍🏻", "STARTING V 🇰🇷"]) {
    assert.equal(classifyPost({ caption: `${first}\n\n🆚 화성FS\n⏰ 12.05 (토) 14:00`, isVideo: false }), "lineup", first);
  }
  // 첫 줄에 다른 말이 있으면 여전히 아니다
  assert.notEqual(classifyPost({ caption: "STARTING 5️⃣ 공개합니다\n\n🆚 화성FS", isVideo: false }), "lineup");
});

test("sameMatchNewsRange: 같은 경기 기사 확인은 경기 전날 ~ 8일 뒤 서울 날짜만 (다른 시즌 같은 제목과 겹치지 않음)", () => {
  assert.deepEqual(sameMatchNewsRange("2026-12-05T05:00:00Z"), { from: "2026-12-04", to: "2026-12-13" });
  // 서울 자정 넘는 킥오프 (UTC 15:30 = 서울 다음 날 00:30)
  assert.deepEqual(sameMatchNewsRange("2026-12-05T15:30:00Z"), { from: "2026-12-05", to: "2026-12-14" });
  // 다음 시즌 같은 라운드·상대 경기의 범위는 이번 시즌 기사 날짜(2026-12-05)를 넣지 않는다
  const next = sameMatchNewsRange("2027-12-04T05:00:00Z");
  assert.ok(!("2026-12-05" >= next.from && "2026-12-05" <= next.to));
});
