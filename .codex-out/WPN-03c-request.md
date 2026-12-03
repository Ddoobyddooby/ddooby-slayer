# WPN-03c · 취소된 후속 타격이 옛 무기를 다시 그리지 않게 (claude-2)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `5842293`
- 근거: `.codex-out/WPN-03b-review.md` `## 재리뷰 2` 지적 1(중간). 새 작업이므로 재리뷰 2회 가능.

## 문제

검 첫 일반타 대시 직후 봉 장착 → `clearEnemies()` 또는 `startDungeon('gold')`. 호출 직후 잠금이 비고 봉이 표시되지만, 이미 예약된 후속 `dashStrike`가 대상 유효성 검사 **전에** `applyLook(look)`으로 검을 다시 그리고, 1.1초 뒤에도 잠금·포즈가 빈 채 검이 남음. `src/scenes/BattleScene.ts:842–843,891–893,980–985,1024–1037`.

## 할 일

- 예약된 후속 `dashStrike`가 자기 시퀀스(홀드)가 이미 닫혔거나 다른 홀드로 대체됐으면 외형을 적용하지 않고 종료하게 한다(예: 홀드 식별자/세대 비교, 또는 대상 검사 뒤로 `applyLook` 이동 + 홀드 유효성 검사). `closeHold`에서 남은 예약 타이머를 취소하는 방식도 가능하되, 정상 연타의 교체 타깃·피해 시점은 보존.
- 재현: 연타 1타 대시 직후 봉 장착 + `clearEnemies()` / `startDungeon('gold')` → 1.1초 뒤까지 봉 유지.
- 회귀: 공속 3 자동 공격(2번째부터 봉), 교체 대상 일반타, 강타 중 수리검, 히트스톱 중 수리검, 강제 중첩, 사망, restart — 재현 스크립트는 `.codex-out/WPN-02-03-rereview2-browser.js` 및 codex-main의 WPN-03b 재리뷰 스크립트 참고. **직접 재실행해 결과 표로 보고.**
- 24조건 `.codex-out/WPN-02-03-rereview1-core.cjs` 직접 실행.

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`
- 건드리지 말 것: `src/ui/*`, `src/style.css`(WPN-02b 미커밋), `src/core/*`, 문서. 커밋 금지.

## 검증·보고

`npx vitest run`, `npx tsc --noEmit`, `npx vite build`, `git diff --check`. 캡처 `.codex-out/WPN-03-shots/c-*.png`. claude-main에 변경, 재현 표, 24조건, 남은 위험.
