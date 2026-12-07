# ACT-A3 요청 · 원거리·돌진 적 + 회피 전투 연동 (claude-2)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `f3b1c98`
- 사용자 지시: "전투 손맛/액션 등 체감이 큰 것부터 — A2, A3, A4, A5, A6 순서로." 시안은 사용자가 추천 조합 선택(`docs/DESIGN.md` 2026-12-07 줄).
- 먼저 읽을 것: `CLAUDE.md`, `docs/DESIGN.md` 2026-12-07 결정, 시안 `.codex-out/ACT-DES/a3-ranged-1.png`·`a3-charge-2.png`, 메모 `.codex-out/ACT-DES-image.md`, 코어 API `src/core/balance.ts` `ENEMY_KINDS`·`ENEMY_MIX`(:99~), `src/core/formulas.ts` `waveKinds`(:213)·`rollDodge`(:138), 씬 `src/scenes/BattleScene.ts` `spawnWave`(:621)·`spawnEnemy`(:643)·`stopX`(:723)·`killEnemy`(:783)·`enemyAttack`(:1191)·`endDungeon`(:1672), ACT-A2 마커 API(`src/scenes/stickman.ts` `play` HitMark·`Stickman.after`).

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`, `src/scenes/fxPool.ts`(필요 시)
- 건드리지 말 것: `src/core/*`(수치·API 변경 금지 — 필요하면 보고), `src/ui/*`, 문서, `assets/`

## 할 일

1. **웨이브 구성:** 일반 스테이지 웨이브는 `waveKinds(stage, n, rng)`로 종류를 정한다(던전·보스는 근접 그대로). 적 HP·공격력·공격 간격에 `ENEMY_KINDS[kind]`의 배수 적용. 골드 보상 공식은 바꾸지 않는다(`goldMul` 1).
2. **원거리 적(1안, 청록 삿갓 투척수):** 후열(근접보다 영웅에서 더 먼 정지 위치)에 서서 직선 수리검을 던진다. 투사체가 영웅에 닿는 순간 피해. 영웅이 돌진으로 비켜 있으면 HIT-01과 같이 "빗나감". 투사체는 풀 재사용, 적이 죽거나 웨이브·던전이 정리되면 함께 사라진다.
3. **돌진 적(2안, 사각 방패):** `telegraphMs`(700ms) 동안 바닥 부채꼴 예고 → 방패 밀기 한 방. 예고 중 적이 죽으면 공격 취소.
4. **회피(A5 연동):** 적 타격(근접·원거리·돌진·보스 일반)이 맞는 판정일 때 `rollDodge(heroStats, rng)`가 참이면 피해·피격 포즈·흔들림 없이 "회피" 글자(빗나감과 같은 크기, 구분되는 색 하나 — 제안 후 캡처). 빗나감 판정이 먼저, 회피는 그다음.
5. **ACT-A2 리뷰 중간 지적 해결:** 골드 던전 종료 정리 타이머와 적 타격 마커가 같은 스텝에 만료되면 타격이 먼저 실행돼 피해가 난다(`.codex-out/ACT-A2-review.md` 재리뷰 2). 정리·취소와 타격이 같은 순서 체계를 쓰게 하거나, 타격 콜백에서 던전 종료 예정 상태를 확인해 막는다. 새 투사체·돌진 피해도 같은 규칙.
6. 처치 경로: 원거리·돌진 적은 일반 처치(`killEnemy`)·처치 수·보상 그대로. (보스 졸개는 ACT-A4 범위 — 이번엔 만들지 않음.)

## 수용 기준

- 스테이지 5 이하 웨이브는 기존과 같은 구성·타이밍(근접만). 스테이지 6+에서 원거리, 12+에서 돌진이 나온다.
- 원거리 투사체: 돌진으로 비켜 있으면 빗나감, 적 사망·웨이브 종료·던전 종료·씬 재시작 후 남는 투사체·피해 0.
- 돌진: 예고 중 사망 시 피해 0. 예고 길이 실측 ≈700ms.
- 회피: 고정 rng로 회피/명중 모두 재현, 회피 시 HP 불변.
- ACT-A2 지적 조건(던전 정리 300ms + 적 타격 180ms, 220ms 스텝)에서 피해 0.
- 캡처(412×860, `.codex-out/ACT-A3-shots/`): 원거리 투척, 돌진 예고, 회피 글자, 빗나감 글자.
- `npm test`, `npm run build`, `npx tsc --noEmit` 성공. 가능하면 브라우저 프레임 측정(적 5 + 투사체) 수치 보고.

## 금지

- 커밋·push 금지. 수치 변경 금지. 참고 게임 에셋·수치 복제 금지.

## 결과 보고

claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`로: 변경 파일, 종류별 정지 위치·투사체 속도 값(씬 상수), 회피 글자 색, 5번 해결 방식, 실행한 검증과 결과, 캡처 경로, 남은 위험.
