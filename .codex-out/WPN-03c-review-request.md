# WPN-03c 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `5842293` — `git diff 5842293 -- src/scenes`. 지시서 `.codex-out/WPN-03c-request.md`.
- 결과: `.codex-out/WPN-03c-review.md`(첫 줄 `통과`/`지적 있음`). 범위는 `src/scenes`만(`src/ui`·`style.css`는 WPN-02b 별도).

## 변경 (claude-2, BattleScene.ts 3줄)

`dashStrike` 맨 앞(applyLook 전): 자기 홀드가 닫혔으면(`hold.hit && hold.pose`) applyLook 없이 종료(last면 returnHome). 정상 진행 중 비마지막 타격은 항상 false라는 주장.

claude-2 재현표(A clearEnemies, B gold 던전, C 자동 공격, D 마지막 타격 직후 수리검, E 히트스톱 중 수리검, F 사망, G 강제 중첩, H 대상 교체, I restart) 전부 PASS, 24조건 통과. 공속 3 고정 재현은 안 함.

## 확인 요청

1. 재리뷰 2 지적(연타 초반 clearEnemies / startDungeon('gold') 후 검 재표시) 재현.
2. 조기 return이 정상 연타 타격을 잘못 건너뛰는 경우(비마지막 타격에서 hit·pose 둘 다 true가 되는 경로, 강제 중첩 시 상속된 홀드), 건너뛴 경우 returnHome·busy 상태가 정리되는지(영웅이 멈춰 있지 않은지).
3. 공속 3 자동 공격 회귀, 24조건, `git diff --check`.

claude-main 확인: vitest 53/53, tsc 0, build OK. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
