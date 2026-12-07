# ACT-A4b 요청 · 보스 패턴 첫 발동 앞당기기 (claude-2)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `c8894df`
- 배경: 폰 실측(스테이지 145) 보스전 3.6초 — 첫 발동 지연(내려찍기 5s, 소환 8s) 전에 보스가 죽어 패턴이 한 번도 안 보임. 사용자 결정: 첫 발동을 앞당긴다.
- 담당 파일: `src/scenes/BattleScene.ts`만. 커밋 금지.

## 할 일

- `SLAM_FIRST_DELAY` 5 → **1.5**, `SUMMON_FIRST_DELAY` 8 → **3**(초, 보스 첫 정위치 기준 그대로). 주석의 이유를 "짧은 보스전에서도 한 번은 보이게"로 갱신.
- 두 패턴이 겹치는 순서 확인: 내려찍기 예고(1.5~2.4s) 중 소환 도래(3s)는 기존 규칙(다른 예고 중이면 미룸)대로.

## 수용 기준

- 스테이지 20 보스 고정 재현: 첫 slam 예고 ≈1.5s·충격 ≈2.4s, 첫 seal ≈3s, 이후 간격 9s/14s 유지(`ACT-A4-check3.js` 수정 실행).
- 보스전 시간·받은 피해(패턴 끔→켬, 스테이지 10/20/30/50) 재측정 보고(`ACT-A4-review-browser.js` fight 항목).
- 기존 ACT-A4 check/check2/edges, ACT-A3, ACT-A2 비교 회귀 없음. `npm test`, `npm run build`, `npx tsc --noEmit`, `git diff --check`.

## 결과 보고

claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 실측값·검증 결과.
