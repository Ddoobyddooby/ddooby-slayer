# ACT-A4 수정 2 요청 (claude-2)

- 리뷰: `.codex-out/ACT-A4-review.md` `## 재리뷰 1`(claude-main 대리, 중간 1)
- 담당 파일: `src/scenes/BattleScene.ts`만. 커밋 금지.

## 고칠 것

**[중간] 보스 밀림 중 패턴 시계 정지:** `tickBoss`의 `!this.engaged(boss)` 조기 반환 때문에 영웅 타격으로 보스가 6px 밀린 140ms 동안 `slam.left`·인장 `left`·`enrageLeft`·쿨다운이 모두 멈춘다(예고 알파 트윈은 계속). `engaged`는 **새 패턴 시작(광폭화·내려찍기·소환 시작)** 만 막고, 진행 중 카운트다운과 쿨다운 감소는 보스가 살아 있고 bossActive면 계속 흐르게. 첫 발동 지연(SLAM_FIRST_DELAY 등)은 "보스가 처음 제자리에 선 뒤부터" 의미를 유지(첫 정위치 이후엔 밀림과 무관하게 흐름).

## 수용 기준

- 영웅이 계속 공격하는(보스가 반복해서 밀리는) 재현에서 예고 길이 ≈900ms(+프레임), 내려찍기 간격 ≈9s, 소환 간격 ≈14s 실측.
- 기존 재현(`ACT-A4-review-browser.js`·`-edges.js`, ACT-A4-check/check2) 결과 유지, ACT-A2·A3 회귀 없음. `npm test`, `npm run build`, `npx tsc --noEmit`, `git diff --check` 통과.

## 결과 보고

claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 수정 방식·실측값·검증 결과.
