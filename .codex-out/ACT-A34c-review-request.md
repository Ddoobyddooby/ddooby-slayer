# ACT-A34c 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `faef6b9`
- 대상(claude-1): `src/core/*`, `tests/*` — `git diff faef6b9 -- src/core tests`. **`src/scenes`는 ACT-A2(별도 재리뷰) 대상이라 제외.** 지시서 `.codex-out/ACT-A34c-request.md`, 사용자 선택 `docs/DESIGN.md` 2026-12-07.
- 역할: 독립 리뷰. 코드 수정·커밋 금지. ACT-A2 재리뷰가 진행 중이면 그 다음에.

## claude-1 보고 요약

- `EnemyKind`·`ENEMY_KINDS`(근접 1/1/1, 원거리 HP0.6·공0.7·간격1.4 스테이지6~ 웨이브≤2, 돌진 HP1.8·공2.2·간격2.4 예고700ms 스테이지12~ 웨이브≤1), `ENEMY_MIX`, `BOSS_PATTERNS`(내려찍기 10~ ×1.5 예고900ms 반경90px 쿨9s, 소환 20~ 2마리 쿨14s 동시≤8 졸개 HP0.5·공0.7, 광폭화 30~ HP≤25% 1회 공×1.3 간격×0.85).
- `waveKinds(stage,n,rng)`, `bossPatternsAt(stage)`, `shouldEnrage(stage,hpRatio,already)`, `summonCount(stage,alive)`. 골드 배율 전부 1, 졸개는 처치 수·골드 미포함.
- 시뮬 최대 +8%(스테이지 100). 테스트 74/74.

## 중점 확인

1. `waveKinds` 결정성·해금 경계·근접 과반·웨이브 상한, 평균 HP≈1 주장(파밍 시간 불변)이 실제 처치 시간 기준으로도 맞는지(원거리는 후열이라 늦게 죽을 수 있음).
2. 보상 불변: 종류별 골드·처치 수, 졸개 제외 규칙이 퀘스트·업적 카운터와 충돌하지 않는지.
3. 시뮬 가정(슬램 50% 회피, 졸개 수명 3초)의 타당성과 ±10% 단언의 의미.
4. 세이브 영향 없음, 기존 스탯·회피·장비 회귀 없음.

## 결과

- `.codex-out/ACT-A34c-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭에 알림.
