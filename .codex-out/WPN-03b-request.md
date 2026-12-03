# WPN-03b · 공격 시퀀스 외형 해제 시점 정리 (claude-2)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `e6f79b2`
- 근거: `.codex-out/WPN-02-03-review.md` `## 재리뷰 2` 지적 1(중간)·2(낮음), 재현 `.codex-out/WPN-02-03-rereview2-browser.js`

## 할 일

1. **중간:** 히트스톱 동안 Stickman 포즈는 멈추지만 장면 타이머(delayedCall)는 흘러, 마지막 해제 시점에 `hero.busy=true`, `hero.seq.length=1`인데 장착 무기로 바뀐다. 시간 계산 대신 **마지막 포즈가 실제로 끝났을 때**(Stickman 시퀀스 종료 콜백/이벤트 등) 또는 명시적 취소(대상 없음·범위 밖·사망) 시점에 `endSeqLook()`을 호출하도록. `src/scenes/BattleScene.ts:955–958,1053,1071`, `src/scenes/stickman.ts:365–387`.
2. **낮음:** `scene.restart()` 뒤 `seqLook`·`shownLook`이 남아 봉 장착인데 검이 그려진다. `create`에서 두 필드를 초기화하고 새 영웅에 현재 장착 외형을 적용. `BattleScene.ts:189–191,222–229`.
3. `src/style.css:1606` 파일 끝 빈 줄 제거(`git diff --check` 통과).

## 수용 기준

- 재리뷰 2 재현(교체 타깃 일반타, 강타 중 봉 장착+수리검): 마지막 포즈가 끝날 때까지 검, 끝난 뒤 봉. 장면 재시작 후 다음 공격이 장착 무기로 그려짐.
- 타이밍·피해·대상 불변(재리뷰 24조건 기준 `.codex-out/WPN-02-03-rereview1-core.cjs`).
- `npx vitest run`, `npx tsc --noEmit`, `npx vite build`, `git diff --check`.

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`, `src/style.css`(3번 빈 줄만)
- 건드리지 말 것: 그 외 전부. 커밋 금지.

## 보고

claude-main에 변경 내용, 검증 결과, 캡처(`.codex-out/WPN-03-shots/b-*.png`), 남은 위험.
