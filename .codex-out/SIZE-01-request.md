# SIZE-01 요청 · 영웅을 일반 적 크기로 (claude-2)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `3f65dcd`
- 사용자 결정(2026-11-29): 영웅·일반 적·보스를 **같은 크기**로. 영웅을 일반 적 크기로 줄인다. 영웅 배율 `HERO_SCALE` 1.55 → **1.23**(일반 적 1.15~1.31의 가운데). 적·보스 크기는 그대로.
- 먼저 읽을 것: `CLAUDE.md`, `.codex-out/BOSS-01-request.md`(직전 작업)

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, 필요하면 `src/scenes/stickman.ts`
- 건드리지 말 것: `src/core/*`, `tests/*`, `src/ui/*`, `src/style.css`, `BootScene.ts`, `backdrop.ts`, 문서, `assets/`

## 할 일

1. `HERO_SCALE`을 1.23으로.
2. 영웅이 1.55배라고 가정한 고정 좌표·거리를 영웅 크기에 맞게 정리(가능하면 `HERO_SCALE` 기준 계산으로). 확인할 곳 예: 영웅 체력바 높이(`drawHeroBar`의 `GROUND_Y - 186`), 영웅 피격 데미지 숫자 높이(`GROUND_Y - 200`), 살기 오라(타원 크기·위치), 속도선 높이, 수리검 발사 높이, 그림자 난무·일섬의 영웅 위치, 회전 링/이펙트 높이, `STRIKE_DIST`·`ENGAGE_GAP`(영웅이 작아져 적과 겹치거나 너무 떨어지지 않게), 점프베기 높이, 잔상, 연막 위치. 바꾼 값과 이유를 목록으로.
3. 영웅과 적이 같은 크기로 나란히 섰을 때 자연스럽게(머리 높이 비슷, 칼이 적에게 닿는 거리).

## 수용 기준

- 브라우저 캡처: 대기·돌진 연타·묵직한 기술(점프베기 포함)·스킬 4종(수리검·그림자 난무·일섬·살기)·보스전 각 1장 이상, `.codex-out/SIZE-01-shots/`.
- 전투 수치·보상·타이밍 변화 없음. `npm test`·`npm run build` 성공.

## 금지

- 커밋·push 금지. 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 값 목록, 캡처 경로, 검증 결과, 남은 위험.
