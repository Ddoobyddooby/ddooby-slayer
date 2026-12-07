# ACT-A3 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `f3b1c98`
- 대상(claude-2): `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts` — `git diff f3b1c98 -- src/scenes`. 지시서 `.codex-out/ACT-A3-request.md`, 검증 스크립트 `.codex-out/ACT-A3-check.js`·`ACT-A3-shots.js`, 캡처 `.codex-out/ACT-A3-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증 스크립트·캡처는 `.codex-out/` 아래 허용).

## 구현 요약(claude-2 보고)

- 웨이브: 일반 스테이지 ≥6에서만 `waveKinds(stage,n,this.rng)`(6 미만·던전은 rng 추가 소비 없음). HP·공격력 `ENEMY_KINDS` 배수, 공격 간격은 공격한 적의 `intervalMul`을 그쪽 sideTimer에 곱함.
- 원거리: 후열 `RANGED_SLOTS` dx 236/268, 150ms 뒤 투척, 투척 시점 영웅 위치로 직선 520px/s, 도달 시 조준점에서 30px 넘게 벗어나면 빗나감. FxPool 'shuriken' 재사용, 적 사망·clearEnemies 시 회수.
- 돌진: 700ms 바닥 부채꼴 예고 → 170ms 방패 밀기 → 피해 마커 → 260ms 뒤 복귀. 예고 중 사망·영웅 사망·던전 정리면 취소.
- 회피: `strikeHero()`로 모든 적 타격 통일. 빗나감 먼저, 그다음 `stats.dodge>0`일 때만 `rollDodge`. 글자 '회피' #7fe0d0.
- ACT-A2 재리뷰 2 중간 지적: `endingRun` 플래그 + `canHurt()`(적 생존·영웅 생존·!endingRun)로 던전 종료 정리 전 타격 차단.

## 중점 확인

1. 스테이지 1~5·던전에서 기존과 rng 소비·웨이브 구성·타이밍이 같은지(세이브 재현성).
2. 투사체·돌진 예고의 수명: 적 사망, 웨이브 전멸, 던전 진입/종료, 영웅 사망, 씬 재시작, 히트스톱·일시정지에서 남는 객체나 피해가 없는지. 풀 반환 누락.
3. `endingRun`이 해제되지 않아 이후 피해가 영구히 막히는 경로가 없는지(던전 종료 중 사망, 연속 진입 등). ACT-A2 지적 조건(정리 300ms + 타격, 220ms 스텝)이 해소됐는지.
4. 회피·빗나감 판정 순서, dodge 0일 때 rng 미소비, 회피 시 HP·포즈·흔들림 불변.
5. 원거리·돌진 적 처치가 일반 처치·처치 수·보상 경로를 그대로 타는지, 슬롯 겹침·정지 위치(stopX) 판정과 HIT-01 빗나감 규칙의 일관성.
6. 성능: 매 프레임 부채꼴 재그리기·투사체 갱신에서 할당이 생기는지.

## 결과

`.codex-out/ACT-A3-review.md` — 첫 줄 `통과` 또는 `지적 있음`(심각도: 치명/높음/중간/낮음). 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.

## 재리뷰 1 요청 (2026-12-08)

- 수정 지시 `.codex-out/ACT-A3-fix1-request.md`, 대상 `git diff f3b1c98 -- src/scenes`(BattleScene.ts만 추가 변경).
- claude-2 보고: 1) 투사체가 매 스텝 이전→현재 구간과 현재 영웅 x선의 교차를 상체 높이 범위로 검사, 조준점 도달 시 기존 판정 유지(영웅 고정 550ms). 2) `onHeroDeath`에서 `dropShots()`+모든 예고 즉시 제거, 돌진 중이면 320ms 복귀. 3) `runGen` 세대 번호로 이전 정리 콜백 무시. 4) 투사체 목록 역순 제자리 순회, 부채꼴은 한 번 그리고 alpha 트윈.
- 확인: 지적 4건 재현이 해소됐는지, 새 회귀(교차 판정의 이중 타격·회피 시 계속 비행 여부, 사망 처리 중 목록 변경 안전성, runGen이 보석 던전·일반 복귀에 미치는 영향), 기존 검증 유지.
- 결과는 `.codex-out/ACT-A3-review.md`에 `## 재리뷰 1`로, claude-main에 알림.

## 재리뷰 2 요청 (마지막, 2026-12-08)

- 수정 지시 `.codex-out/ACT-A3-fix2-request.md`, 대상 `git diff f3b1c98 -- src/scenes`.
- claude-2 보고: 피격 사각형(영웅 x±30, 발-150*HK~발-20*HK)과 매 스텝 선분 Liang-Barsky 교차(`segHitsBox`), 종점도 같은 검사. 정지 영웅 550ms 유지 위해 비행 속도를 사각형 반폭만큼 보정(공칭 520 대비 약 12% 느림). x=480 통과 재현은 317→283ms(사각형 진입).
- 확인: 재리뷰 1 경계 두 경우 해소, 속도 보정이 다른 거리(슬롯 236/268, 좌우, 영웅 위치 변화)에서 이상 없는지, 한 발 1회 판정, 기존 회귀 유지.
- 결과는 `.codex-out/ACT-A3-review.md`에 `## 재리뷰 2`로, claude-main에 알림.
