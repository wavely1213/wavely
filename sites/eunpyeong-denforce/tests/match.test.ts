// 경기 목록 묶기·라벨 단위 테스트 — 실행: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatKickoffFull } from "../src/lib/format.ts";
import {
  crestInitial,
  crestInitialShort,
  teamNameSegments,
  venueNameSegments,
  groupByCompetition,
  hasMatchDetails,
  homeMatchItems,
  matchLabel,
  matchVideoLinks,
  msUntilPendingChange,
  NEXT_CANDIDATES,
  pendingCount,
  RESULT_PENDING_AFTER_MS,
  RESULT_PENDING_LABEL,
  scheduleEmptyLinks,
} from "../src/lib/match.ts";
import type { Match } from "../src/types/index.ts";

const m = (id: string, competition: string, round = ""): Match => ({
  id, competition, round, kickoff: "2026-01-01T00:00:00+09:00", venue: "", isHome: true, opponent: "A", status: "finished", score: { us: 1, them: 0 },
  highlightUrl: null, replayUrl: null, scorers: null,
});

test("groupByCompetition: 연속된 같은 대회끼리 묶고 순서 유지", () => {
  const g = groupByCompetition([m("1", "CUP"), m("2", "FK1"), m("3", "FK1"), m("4", "CUP")]);
  assert.deepEqual(g.map((x) => [x.competition, x.matches.map((y) => y.id)]), [["CUP", ["1"]], ["FK1", ["2", "3"]], ["CUP", ["4"]]]);
  assert.deepEqual(groupByCompetition([]), []);
});

test("matchLabel: 라운드가 없으면 구분점 없이 대회명만", () => {
  assert.equal(matchLabel(m("1", "2025-26 FK1리그", "1R")), "2025-26 FK1리그 / 1R");
  assert.equal(matchLabel(m("1", "2026 FK CUP")), "2026 FK CUP");
});

test("formatKickoffFull: 연맹 표기 YYYY-MM-DD (요일) + HH:MM, 한국 시간 기준", () => {
  assert.deepEqual(formatKickoffFull("2025-11-15T15:00:00+09:00"), { date: "2025-11-15 (토)", time: "15:00" });
  // UTC 로 저장된 값도 한국 날짜로 (UTC 2026-08-24 23:30 = KST 08-25 08:30)
  assert.deepEqual(formatKickoffFull("2026-08-24T23:30:00Z"), { date: "2026-08-25 (화)", time: "08:30" });
});

test("homeMatchItems: 지난 1 + 다음 + 그다음 (3칸) / 지난 경기 없어도 예정은 최대 2(그다음 경기 한 번) / 예정 없으면 최근 결과 3", () => {
  const f = [{ id: "f1" }, { id: "f2" }, { id: "f3" }, { id: "f4" }] as Match[];
  const u = [{ id: "u1" }, { id: "u2" }, { id: "u3" }] as Match[];
  const ids = (xs: Array<{ match: Match; label: string }>) => xs.map((x) => `${x.match.id}:${x.label}`);
  assert.deepEqual(ids(homeMatchItems(f, u)), ["f1:지난 경기", "u1:다음 경기", "u2:그다음 경기"]);
  assert.deepEqual(ids(homeMatchItems([], u)), ["u1:다음 경기", "u2:그다음 경기"]);
  assert.deepEqual(ids(homeMatchItems(f, [])), ["f1:지난 경기", "f2:지난 경기", "f3:지난 경기"]);
  assert.deepEqual(ids(homeMatchItems(f, u.slice(0, 1))), ["f1:지난 경기", "u1:다음 경기"]);
  assert.deepEqual(homeMatchItems([], []), []);
});

// 결과 없이 킥오프 2시간이 지난 경기는 다음 경기에서 빠진다 (D-104) — 2026-12-05 4R 화성FS 14:00 홈, 결과가 19:00 까지 안 들어옴
const K4 = "2026-12-05T14:00:00+09:00";
const K5 = "2026-12-13T15:00:00+09:00";
const K6 = "2026-12-20T14:00:00+09:00";
const at = (iso: string, plusMs = 0) => Date.parse(iso) + plusMs;
const MIN = 60_000;
const HOUR = 60 * MIN;
const sched = (id: string, kickoff: string, isHome = true): Match => ({ ...m(id, "FK1"), kickoff, isHome, status: "scheduled", score: null });
const r4 = sched("r4", K4);
const r5 = sched("r5", K5, false);
const r6 = sched("r6", K6);
const done = (x: Match): Match => ({ ...x, status: "finished", score: { us: 2, them: 2 } });
const kickoffs = (xs: Match[]) => xs.slice(0, NEXT_CANDIDATES).map((x) => x.kickoff);
const ids = (xs: Array<{ match: Match; label: string }>) => xs.map((x) => `${x.match.id}:${x.label}`);
/** 경기 띠가 그 시각에 고르는 칸 (MatchStrip + PendingSwitch 와 같은 계산) */
const stripAt = (finished: Match[], upcoming: Match[], now: number) =>
  ids(homeMatchItems(finished, upcoming, { pending: pendingCount(kickoffs(upcoming), now) }));
/** 히어로가 그 시각에 고르는 다음 홈경기 (Hero + PendingSwitch 와 같은 계산, 후보는 getNextHomeMatches) */
const heroAt = (upcoming: Match[], now: number) => {
  const homes = upcoming.filter((x) => x.isHome).slice(0, NEXT_CANDIDATES);
  return homes[pendingCount(kickoffs(homes), now)]?.id;
};

test("pendingCount: 킥오프 + 2시간부터 '결과 집계 중', 앞에서부터만 센다", () => {
  assert.equal(RESULT_PENDING_AFTER_MS, 2 * HOUR);
  assert.equal(pendingCount([K4, K5], at(K4, -HOUR)), 0);
  assert.equal(pendingCount([K4, K5], at(K4)), 0);
  assert.equal(pendingCount([K4, K5], at(K4, 2 * HOUR - MIN)), 0);
  assert.equal(pendingCount([K4, K5], at(K4, 2 * HOUR - 1)), 0);
  assert.equal(pendingCount([K4, K5], at(K4, 2 * HOUR)), 1);
  assert.equal(pendingCount([K4, K5], at(K4, 5 * HOUR)), 1);
  assert.equal(pendingCount([K4, K5], at(K5, 2 * HOUR)), 2);
  assert.equal(pendingCount([], at(K4, 5 * HOUR)), 0);
  // 날짜 오류 경기에서 멈춘다 (그 뒤 경기도 세지 않음)
  assert.equal(pendingCount(["nope", K4], at(K4, 5 * HOUR)), 0);
});

test("msUntilPendingChange: 다음에 '결과 집계 중'이 되는 때까지, 없으면 null", () => {
  assert.equal(msUntilPendingChange([K4, K5], at(K4)), 2 * HOUR);
  assert.equal(msUntilPendingChange([K4, K5], at(K4, 2 * HOUR)), at(K5, 2 * HOUR) - at(K4, 2 * HOUR));
  assert.equal(msUntilPendingChange([K4, K5], at(K5, 3 * HOUR)), null);
  assert.equal(msUntilPendingChange([], at(K4)), null);
  assert.equal(msUntilPendingChange(["nope"], at(K4)), null);
});

test("다음 홈경기(히어로): 킥오프 전 / +1시간 59분은 그 경기, +2시간부터 다음 홈경기, 결과가 들어와도 다음 홈경기", () => {
  const upcoming = [r4, r5, r6];
  assert.equal(heroAt(upcoming, at(K4, -3 * HOUR)), "r4");
  assert.equal(heroAt(upcoming, at(K4, 119 * MIN)), "r4");
  // 원정(r5)은 건너뛰고 다음 홈경기
  assert.equal(heroAt(upcoming, at(K4, 2 * HOUR)), "r6");
  assert.equal(heroAt(upcoming, at(K4, 5 * HOUR)), "r6");
  // 결과 입력 뒤(서버 후보에서 빠짐) — 같은 시각에 같은 답
  assert.equal(heroAt([r5, r6], at(K4, 5 * HOUR)), "r6");
  assert.equal(heroAt([r5, r6], at(K4, 119 * MIN)), "r6");
  // 남은 홈경기가 없으면 카드 없음
  assert.equal(heroAt([r4, r5], at(K4, 2 * HOUR)), undefined);
});

test("경기 띠: +2시간부터 그 경기가 지난 경기 자리에 '결과 집계 중', 다음 경기는 그 뒤부터 / 결과가 들어오면 '지난 경기'", () => {
  const f3 = { ...m("r3", "FK1"), kickoff: "2026-11-29T14:00:00+09:00" };
  const upcoming = [r4, r5, r6];
  assert.deepEqual(stripAt([f3], upcoming, at(K4, -HOUR)), ["r3:지난 경기", "r4:다음 경기", "r5:그다음 경기"]);
  assert.deepEqual(stripAt([f3], upcoming, at(K4, 119 * MIN)), ["r3:지난 경기", "r4:다음 경기", "r5:그다음 경기"]);
  assert.deepEqual(stripAt([f3], upcoming, at(K4, 2 * HOUR)), ["r4:결과 집계 중", "r5:다음 경기", "r6:그다음 경기"]);
  assert.deepEqual(stripAt([f3], upcoming, at(K4, 5 * HOUR)), ["r4:결과 집계 중", "r5:다음 경기", "r6:그다음 경기"]);
  // 결과가 들어옴 → 종료 경기
  assert.deepEqual(stripAt([done(r4), f3], [r5, r6], at(K4, 5 * HOUR)), ["r4:지난 경기", "r5:다음 경기", "r6:그다음 경기"]);
  // 두 경기 결과가 밀림 — 가장 최근 경기 하나만 지난 경기 자리
  assert.deepEqual(stripAt([f3], upcoming, at(K5, 2 * HOUR)), ["r5:결과 집계 중", "r6:다음 경기"]);
});

test("경기 띠: 결과가 밀린 옛 경기보다 방금 끝난 경기가 지난 경기 자리 (킥오프 늦은 순)", () => {
  // 4R 결과가 안 들어온 채 5R 이 관리자 '결과로 저장'으로 끝남 → 5R 이 지난 경기, 4R 은 가려짐
  assert.deepEqual(stripAt([done(r5)], [r4, r6], at(K5, 3 * HOUR)), ["r5:지난 경기", "r6:다음 경기"]);
  assert.deepEqual(ids(homeMatchItems([done(r5)], [r4, r6], { pending: 1 })), ["r5:지난 경기", "r6:다음 경기"]);
  // 휴식기(예정 없음): 킥오프 늦은 순으로 3칸
  assert.deepEqual(ids(homeMatchItems([done(r5)], [r4], { pending: 1 })), ["r5:지난 경기", "r4:결과 집계 중"]);
});

test("경기 띠: 시즌 마지막 경기 결과가 안 들어오면 '결과 집계 중' + 최근 결과 (휴식기 3칸)", () => {
  const f = [{ ...m("f1", "FK1") }, { ...m("f2", "FK1") }, { ...m("f3", "FK1") }];
  assert.deepEqual(stripAt(f, [r4], at(K4, HOUR)), ["f1:지난 경기", "r4:다음 경기"]);
  assert.deepEqual(stripAt(f, [r4], at(K4, 2 * HOUR)), ["r4:결과 집계 중", "f1:지난 경기", "f2:지난 경기"]);
  assert.deepEqual(stripAt([], [r4], at(K4, 2 * HOUR)), ["r4:결과 집계 중"]);
  // 같은 계산을 pending 숫자로 바로
  assert.deepEqual(ids(homeMatchItems(f, [r4, r5, r6], { pending: 1 })), ["r4:결과 집계 중", "r5:다음 경기", "r6:그다음 경기"]);
  assert.deepEqual(ids(homeMatchItems(f, [r4, r5, r6], { pending: 0 })), ids(homeMatchItems(f, [r4, r5, r6])));
  assert.equal(RESULT_PENDING_LABEL, "결과 집계 중");
});

test("crestInitial: 팀 이름 앞 2글자", () => {
  assert.equal(crestInitial("고양불스풋살클럽"), "고양");
  assert.equal(crestInitial(" 인천ZD스포츠"), "인천");
  assert.equal(crestInitial("A"), "A");
});

test("hasMatchDetails: 종료 경기이고 득점자나 영상이 있을 때만", () => {
  assert.equal(hasMatchDetails(m("1", "A")), false);
  assert.equal(hasMatchDetails({ ...m("1", "A"), scorers: "원해연 2, 김민성" }), true);
  assert.equal(hasMatchDetails({ ...m("1", "A"), replayUrl: "https://youtu.be/r" }), true);
  assert.equal(hasMatchDetails({ ...m("1", "A"), replayUrl: "http://a.kr/v" }), false);
  // 예정 경기는 주소가 있어도 결과 줄을 만들지 않는다
  assert.equal(hasMatchDetails({ ...m("1", "A"), status: "scheduled", score: null, highlightUrl: "https://youtu.be/h" }), false);
});

test("matchVideoLinks: 하이라이트 → 다시보기 순, 주소 있는 것만, 화면 읽기 이름은 버튼 글자 + 경기 (홈팀 먼저)", () => {
  const base = { ...m("1", "2025-26 FK1리그", "1R"), kickoff: "2025-11-15T15:00:00+09:00", opponent: "강원FS" };
  assert.deepEqual(matchVideoLinks(base, "서울은평 덴포스"), []);
  const both = matchVideoLinks({ ...base, highlightUrl: "https://youtu.be/h", replayUrl: "https://youtu.be/r" }, "서울은평 덴포스");
  assert.deepEqual(both.map((v) => [v.kind, v.label, v.url]), [
    ["highlight", "하이라이트", "https://youtu.be/h"],
    ["replay", "다시보기", "https://youtu.be/r"],
  ]);
  assert.equal(both[0].ariaLabel, "하이라이트 영상 - 2025-11-15 (토) 서울은평 덴포스 vs 강원FS (새 창)");
  // 원정 경기는 상대가 먼저 (BR-002)
  const away = matchVideoLinks({ ...base, isHome: false, replayUrl: "https://youtu.be/r" }, "서울은평 덴포스");
  assert.deepEqual(away.map((v) => v.kind), ["replay"]);
  assert.equal(away[0].ariaLabel, "다시보기 영상 - 2025-11-15 (토) 강원FS vs 서울은평 덴포스 (새 창)");
  // 화면 글에는 중간점을 쓰지 않는다 (BR-024)
  assert.ok(both.every((v) => !v.ariaLabel.includes("·")));
  // https 가 아닌 주소는 버튼을 만들지 않는다
  assert.deepEqual(matchVideoLinks({ ...base, highlightUrl: "javascript:alert(1)", replayUrl: "http://a.kr/v" }, "서울은평 덴포스"), []);
});

test("scheduleEmptyLinks: 리그순위 / 지난 경기 결과 / 인스타그램(주소가 있을 때만, 새 창)", () => {
  assert.deepEqual(scheduleEmptyLinks("https://www.instagram.com/eunpyeong_denforce"), [
    { label: "리그순위", href: "/match/standings", external: false },
    { label: "지난 경기 결과", href: "/match/results", external: false },
    { label: "일정 발표 소식 받기", href: "https://www.instagram.com/eunpyeong_denforce", external: true },
  ]);
  assert.deepEqual(scheduleEmptyLinks(null).map((l) => l.label), ["리그순위", "지난 경기 결과"]);
});

test("teamNameSegments: 띄어쓰기 없는 긴 이름은 뒷말 앞에서 나눔, 띄어쓰기 있거나 짧으면 그대로", () => {
  assert.deepEqual(teamNameSegments("고양불스풋살클럽"), ["고양불스", "풋살클럽"]);
  assert.deepEqual(teamNameSegments("전주시민풋살구단"), ["전주시민", "풋살구단"]);
  assert.deepEqual(teamNameSegments("인천ZD스포츠"), ["인천ZD", "스포츠"]);
  assert.deepEqual(teamNameSegments("용인지솔FS"), ["용인지솔", "FS"]);
  assert.deepEqual(teamNameSegments("서울은평 덴포스"), ["서울은평 덴포스"]);
  assert.deepEqual(teamNameSegments("강원FS"), ["강원", "FS"]);
  assert.deepEqual(teamNameSegments("FS"), ["FS"]);
});

test("crestInitialShort: 표(24) 대체 방패는 한 글자, 영문이면 대문자", () => {
  assert.equal(crestInitialShort("경기LBFS"), "경");
  assert.equal(crestInitialShort("LBFS"), "L");
  assert.equal(crestInitialShort(" lbfs"), "L");
  assert.equal(crestInitialShort("인천ZD스포츠"), "인");
  assert.equal(crestInitialShort(""), "");
});

test("venueNameSegments: 끝말(체육관/경기장/트레이닝센터 등) 앞에서 나눔, 없거나 짧으면 그대로 (재검증 #10)", () => {
  assert.deepEqual(venueNameSegments("노원월계구민체육관"), ["노원월계구민", "체육관"]);
  assert.deepEqual(venueNameSegments("전주매그풋살경기장"), ["전주매그풋살", "경기장"]);
  assert.deepEqual(venueNameSegments("경기LBFS트레이닝센터"), ["경기LBFS", "트레이닝센터"]);
  assert.deepEqual(venueNameSegments("은평구민체육센터"), ["은평구민체육", "센터"]);
  assert.deepEqual(venueNameSegments("체육관"), ["체육관"]);
  // 띄어쓰기가 있으면 나누지 않는다 — 공백에서 줄바뀜 (재검증 2차 #5)
  assert.deepEqual(venueNameSegments("고양시 실내풋살장"), ["고양시 실내풋살장"]);
  assert.deepEqual(venueNameSegments("단양군 국민체육센터"), ["단양군 국민체육센터"]);
  assert.deepEqual(venueNameSegments("미정"), ["미정"]);
});
