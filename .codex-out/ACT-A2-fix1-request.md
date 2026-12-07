# ACT-A2 수정 1 (claude-2)

- 리뷰: `.codex-out/ACT-A2-review.md`(지적 있음, 중간 2). 비교 스크립트 `.codex-out/ACT-A2-review-browser.js`. 담당 파일·금지는 `.codex-out/ACT-A2-request.md`와 같다(`src/core`·`src/ui`·`tests`는 claude-1 ACT-A5a 수정 중이라 금지).

## 할 일

1. **[중간] 마커 시계를 장면 시계에 맞춘다.** 히트스톱 260ms 중 적 공격 피해가 기준 183ms → 450ms로 밀리고, 220ms 긴 스텝에서 237 → 303ms로 늦어진다. 원인: 마커가 히트스톱 중 update가 안 불려 멈추고, 복귀 뒤 100ms로 제한된 dt를 받는다. 마커 진행을 기준과 같은 장면 Clock(`this.time` 배율·timeScale 반영, dt 제한 없음)으로 돌린다. 포즈 진행(연출)은 지금처럼 두어도 되지만, 피해 마커는 기준 타이머와 같은 시각에 터져야 한다. 큰 dt에서 여러 마커가 한 스텝에 예정 순서대로 한 번씩 실행되는 현재 성질은 유지.
2. **[중간] 등록 프레임 보정(`lastDt`) 정리.** 영웅 update 이후(`postupdate`, 자동 스킬과 같은 순서)에 수리검을 시전하면 투척·피해가 약 33ms(2프레임) 늦다. 등록 시점에 그 스틱맨이 이번 스텝에 이미 갱신됐는지 구분해 보정하거나, 1번처럼 장면 Clock 기준 절대 시각으로 예약해 보정 자체를 없앤다.
3. 리뷰 비교 스크립트에 히트스톱·긴 스텝·postupdate 시전 조건을 포함해 기준과 ±1프레임 안인지 표로 보고. 그림자 난무·수리검의 기존 1프레임 차도 다시 확인.

## 검증

- `npm test`, `npm run build`, `git diff --check`. 커밋 금지.

## 결과 보고

claude-main 탭에 `orca orchestration send`로: 변경 내용, 시계 구조, 비교 표, 남은 위험.
