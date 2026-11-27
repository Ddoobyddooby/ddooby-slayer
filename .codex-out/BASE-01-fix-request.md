# BASE-01-fix 요청 · 리뷰 지적 2건 수정 (claude-1)

- 요청자: claude-main · 2026-11-27
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main` (작업 폴더에 미커밋 변경이 있음 — 그 위에서 작업)
- 먼저 읽을 것: `CLAUDE.md`(작업 흐름), `.codex-out/BASE-01-review.md`(지적 원문·재현 근거), 재현 스크립트 `.codex-out/BASE-01-probe.cjs`

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts` **만**
- 건드리지 말 것: `src/ui/*`, `src/style.css`, `index.html`(다른 탭 작업 예정), `src/core/*`, 문서, `assets/`, `.codex-out/`(이 요청서 외)

## 할 일

1. **[중간] 수리검 방향** — `castSkill('slash')`가 시전 시점의 `hero.facing`을 저장해서, 같은 프레임에 왼쪽 적을 향한 일반 공격이 예약돼 있으면 수리검 3발이 전부 반대쪽으로 날아간다.
   - 발사 방향을 "살아 있는 주 대상(`frontEnemy()`)이 영웅의 어느 쪽에 있는지"로 정하고, 영웅 방향도 시전 즉시 그쪽으로 맞춘다(`hero.setFacing`).
   - 지연 발사(60/130/200ms) 동안 영웅이 이동할 수 있으니, 각 발사 시점에 발사 위치(영웅 현재 x)와 방향을 다시 계산하거나 시전 시 고정한 대상 기준으로 계산한다. 어느 쪽을 택했는지 보고에 적는다.
2. **[낮음] 사전 할당 풀 색상** — `prewarmDmgText()`의 스킬 색이 실제 스킬 색(`#cfe3ff`, `#d0a8ff`, `#ffffff`)과 다르다. 스킬 색을 한 곳의 상수로 모으고, 시전 코드와 사전 할당이 같은 상수를 쓰게 한다.

## 수용 기준

- 리뷰 재현 시나리오(영웅 x=360·facing=1, 유일한 적이 왼쪽 x=256, 같은 프레임에 일반 공격 + 수리검)에서 수리검이 왼쪽으로 날아가 적을 맞힌다. `.codex-out/BASE-01-probe.cjs`를 실행해 확인할 수 있으면 결과를 첨부(수정 후 이 스크립트가 기대값과 다르게 출력하는 건 자연스러움 — 해석을 적을 것).
- 스킬 3색 모두 사전 할당 풀이 실제로 쓰인다.
- 연출 외 동작(데미지 수치, 보상, 쿨다운) 변화 없음.
- `npm test` 32/32 통과, `npm run build` 성공.

## 금지

- 커밋·push 금지(claude-main이 재리뷰 후 처리). 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭에 `orca orchestration reply`(또는 send)로: 변경 요약(파일:줄), 방향 계산 방식 선택 이유, 실행한 검증과 결과, 남은 위험.
