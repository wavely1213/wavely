"use client";

import { AdminForm } from "@/components/admin/AdminForm";
import { ImageField, Row, SelectField, TextField } from "@/components/admin/fields";
import { LEAGUE } from "@/config/league";
import { isoToKst, type ActionState } from "@/lib/admin/form";
import type { MatchRow } from "@/lib/data/rows";
import { GkConcededField, type GkInitialRow, type GkPlayer } from "./GkConcededField";
import { MATCH_SIDE_OPTIONS, MATCH_STATUS_OPTIONS } from "./labels";

export function MatchForm({
  action,
  initial,
  defaultVenue,
  gk,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: MatchRow;
  /** 새 경기의 기본 장소 — 관리자 › 홈페이지 내용 › 기본 정보 '홈구장 이름' (D-046) */
  defaultVenue?: string;
  /** 골키퍼 실점 칸 (D-098) — 수정 화면에서만. 새 경기는 저장한 뒤 수정에서 넣는다 */
  gk?: { players: GkPlayer[]; rows: GkInitialRow[] };
}) {
  const kickoff = initial ? isoToKst(initial.kickoff) : null;

  return (
    <AdminForm action={action}>
      <Row>
        <TextField
          name="competition"
          label="대회"
          required
          maxLength={60}
          defaultValue={initial?.competition ?? LEAGUE.currentCompetition}
        />
        <TextField name="round" label="라운드" maxLength={30} placeholder="예: 3R" defaultValue={initial?.round} />
      </Row>
      <Row>
        <TextField name="kickoff_date" label="날짜" type="date" required defaultValue={kickoff?.date} />
        <TextField name="kickoff_time" label="시간" type="time" required hint="한국 시간" defaultValue={kickoff?.time} />
      </Row>
      <Row>
        <TextField name="venue" label="장소" maxLength={60} defaultValue={initial?.venue ?? defaultVenue} />
        <SelectField
          name="is_home"
          label="홈/원정"
          required
          options={MATCH_SIDE_OPTIONS}
          defaultValue={initial ? (initial.is_home ? "home" : "away") : undefined}
        />
      </Row>
      <Row>
        <TextField name="opponent" label="상대" required maxLength={40} defaultValue={initial?.opponent} />
        <SelectField
          name="status"
          label="상태"
          required
          options={MATCH_STATUS_OPTIONS}
          defaultValue={initial?.status}
        />
      </Row>
      <Row>
        <TextField
          name="score_us"
          label="우리 득점"
          type="number"
          hint="상태가 '종료'면 필수 (0~99)"
          defaultValue={initial?.score_us}
        />
        <TextField
          name="score_them"
          label="상대 득점"
          type="number"
          hint="'예정'이면 입력해도 저장되지 않습니다"
          defaultValue={initial?.score_them}
        />
      </Row>
      {/* 경기결과 화면: 영상 버튼(새 창)·득점자 줄. 비워 두면 보이지 않는다 */}
      <Row>
        <TextField
          name="highlight_url"
          label="하이라이트 영상"
          type="url"
          maxLength={500}
          placeholder="https://"
          hint="경기결과의 '하이라이트' 버튼 (유튜브 등 https 주소)"
          defaultValue={initial?.highlight_url}
        />
        <TextField
          name="replay_url"
          label="다시보기 영상"
          type="url"
          maxLength={500}
          placeholder="https://"
          hint="경기결과의 '다시보기' 버튼 (경기 전체/생중계 영상)"
          defaultValue={initial?.replay_url}
        />
      </Row>
      <TextField
        name="scorers"
        label="득점자"
        maxLength={300}
        placeholder="예: 원해연 2, 김민성"
        hint="우리 팀만, 쉼표로 구분. 상태가 '종료'일 때만 저장됩니다"
        defaultValue={initial?.scorers}
      />
      {gk && <GkConcededField players={gk.players} initial={gk.rows} />}
      {/* D-096: 경기 날 홈 화면 팝업. 드라이브 포스터 폴더의 날짜 폴더에서 빈 칸에만 자동으로 들어온다. 여기서 올리면 그 값이 우선 */}
      <Row>
        <ImageField
          name="matchday_poster"
          label="MATCH DAY 포스터"
          hint="경기 날 0시부터 경기 끝까지 홈 팝업. 지우면 자동으로 다시 채우지 않습니다"
          currentUrl={initial?.matchday_poster_url}
        />
        <ImageField
          name="fulltime_poster"
          label="FULL TIME 포스터"
          hint="올라오면 그날 23:59 까지 홈 팝업. 지우면 자동으로 다시 채우지 않습니다"
          currentUrl={initial?.fulltime_poster_url}
        />
      </Row>
      {/* D-103: 선발 라인업 — 경기 날 인스타 STARTING V 글이 올라오면 빈 칸에 자동으로 들어온다. 경기 끝까지 MATCH DAY 대신 홈 팝업(FULL TIME 이 먼저) */}
      <Row>
        <ImageField
          name="lineup_poster"
          label="선발 라인업 포스터"
          hint="경기 날 올라오면 경기 끝까지 MATCH DAY 대신 홈 팝업(FULL TIME 이 먼저). 인스타 STARTING V 글이 올라오면 빈 칸에 자동으로 들어옵니다. 지우면 자동으로 다시 채우지 않습니다"
          currentUrl={initial?.lineup_poster_url}
        />
        <TextField
          name="lineup_post_url"
          label="선발 라인업 게시물"
          type="url"
          maxLength={500}
          placeholder="https://www.instagram.com/p/…"
          hint="선발 라인업을 누르면 갈 인스타 게시물 (새 창). 인스타 STARTING V 글이 올라오면 빈 칸에 자동으로 들어옵니다. 지우면 자동으로 다시 채우지 않습니다"
          defaultValue={initial?.lineup_post_url}
        />
      </Row>
      {/* D-102: NEXT MATCH — 포스터가 생긴 때부터 경기 전날 23:59 까지 홈 팝업. 인스타 NEXT MATCH 글이 올라오면 빈 칸에 자동으로 들어온다 */}
      <Row>
        <ImageField
          name="next_poster"
          label="NEXT MATCH 포스터"
          hint="경기 전날 23:59 까지 홈 팝업(그날 다른 경기 팝업이 없을 때). 지우면 자동으로 다시 채우지 않습니다"
          currentUrl={initial?.next_poster_url}
        />
        <TextField
          name="next_post_url"
          label="NEXT MATCH 게시물"
          type="url"
          maxLength={500}
          placeholder="https://www.instagram.com/p/…"
          hint="NEXT MATCH 포스터를 누르면 갈 인스타 게시물 (새 창). 인스타 NEXT MATCH 글이 올라오면 빈 칸에 자동으로 들어옵니다"
          defaultValue={initial?.next_post_url}
        />
      </Row>
      {/* 폼을 연 때의 행 시각 — 그사이 동기화(영상, 결과, 포스터)나 다른 관리자가 바꿨으면 저장을 막는다 (낡은 값으로 덮지 않게) */}
      {initial?.updated_at && <input type="hidden" name="updated_at_initial" value={initial.updated_at} />}
      {/* 폼을 연 때의 게시물 값 — 저장할 때 이것과 비교해 바뀐 칸만 보낸다 (그사이 자동으로 채워진 칸을 지우지 않게) */}
      <input type="hidden" name="matchday_post_url_initial" value={initial?.matchday_post_url ?? ""} />
      <input type="hidden" name="fulltime_post_url_initial" value={initial?.fulltime_post_url ?? ""} />
      <input type="hidden" name="next_post_url_initial" value={initial?.next_post_url ?? ""} />
      <input type="hidden" name="lineup_post_url_initial" value={initial?.lineup_post_url ?? ""} />
      <Row>
        <TextField
          name="matchday_post_url"
          label="MATCH DAY 게시물"
          type="url"
          maxLength={500}
          placeholder="https://www.instagram.com/p/…"
          hint="포스터를 누르면 갈 인스타 게시물 (새 창). 인스타 MATCH DAY 글이 올라오면 빈 칸에 자동으로 들어옵니다"
          defaultValue={initial?.matchday_post_url}
        />
        <TextField
          name="fulltime_post_url"
          label="FULL TIME 게시물"
          type="url"
          maxLength={500}
          placeholder="https://www.instagram.com/p/…"
          hint="FULL TIME 포스터를 누르면 갈 게시물. 인스타 경기결과 글이 올라오면 빈 칸에 자동으로 들어옵니다"
          defaultValue={initial?.fulltime_post_url}
        />
      </Row>
    </AdminForm>
  );
}
