# WPN-03b 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `e6f79b2` — `git diff e6f79b2 -- src`. 지시서 `.codex-out/WPN-03b-request.md`.
- 결과: `.codex-out/WPN-03b-review.md`(첫 줄 `통과`/`지적 있음`). 독립 리뷰, 코드 수정·커밋 금지.

## 변경 (claude-2)

- `stickman.ts`: `play(frames,{onEnd})` — 시퀀스가 실제로 끝났을 때(히트스톱 정지 시간 제외) 또는 다른 `play()`로 대체·취소될 때 1회 호출.
- `BattleScene.ts`: 시간 계산 delayedCall 제거, 마지막 dashStrike의 play에 `onEnd=endSeqLook(look)`. 조기 해제(대상 없음/범위 밖/사망) 유지. `create`에서 shownLook·seqLook 초기화 후 `applyLook(equippedLook())`.
- `style.css` 끝 빈 줄 제거.

## 확인 요청

1. 재리뷰 2 지적 1·2 재현(`WPN-02-03-rereview2-browser.js`): 교체 타깃 일반타·강타 중 개입 모두 마지막 포즈 종료(`hero.seq.length=0`)까지 검, 이후 봉. restart 후 장착 외형.
2. `onEnd`가 누락·중복 호출되는 경로: 같은 시퀀스 재진입, 스킬 `play`가 마지막 시퀀스를 대체(claude-2는 이를 명시적 취소로 간주해 그때 장착 외형 적용 — 수용 가능한지), 사망·장면 종료, 히트스톱 중 대체.
3. claude-2가 미실행한 24조건 타이밍·피해·대상 스크립트(`WPN-02-03-rereview1-core.cjs`) 실행.

claude-main 확인: vitest 53/53, tsc 0, build OK, diff --check 통과. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
