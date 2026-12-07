# ACT-A5a 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `205d064`
- 대상(claude-1): `src/core/balance.ts`, `src/core/formulas.ts`, `src/ui/hud.ts`, `tests/core.test.ts`, `tests/balance.test.ts` — `git diff 205d064 -- src/core src/ui tests`. **`src/scenes/*`는 claude-2가 ACT-A2를 진행 중이라 이번 리뷰 대상이 아니다.** 지시서 `.codex-out/ACT-A5a-request.md`, 캡처 `.codex-out/ACT-A5a-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-1 보고 요약

- `dodge`(회피) 스탯: maxLevel 200, 해금 10, 비용 150×1.10^lv, 레벨당 0.15%p, 상한 30%. `HeroStats.dodge`, `rollDodge(h, rng)`(rng() < min(cap, dodge)).
- `combatPower`: 유효 체력 maxHp/(1−dodge)를 sqrt(HP) 항에 반영(0%면 기존과 동일).
- 구세이브: statLevels 기본값 병합으로 0. 시뮬: 회피 구매 포함 시 진행 3~4% 둔화(몹 피해 미모델링). 신규 테스트 8, 61/61, build OK.
- 회피 아이콘: `hud.ts`가 시작 시 body에 숨은 SVG `<symbol id=i-dodge>`를 삽입(index.html 스프라이트 미수정).

## 중점 확인

1. 상한·NaN/Infinity 방어, `rollDodge` 경계, 세이브 왕복·구세이브.
2. `combatPower` 변경이 기존 표시값(dodge 0)과 완전히 같은지, 전투력 비교 UI(장비 등)에 영향.
3. 기존 스탯의 수치·비용·강화 UI(꾹 누르기, 일괄 구매 등) 회귀, 강화 탭 행 수 증가로 360px 레이아웃 넘침 여부.
4. 동적 SVG 심볼 삽입이 중복 삽입·재렌더·`patchPanel`과 충돌하지 않는지. index.html로 옮기는 게 맞다면 지적.
5. 시뮬 테스트 단언 범위(0.7~1.15)가 의미 있는지.

## 결과

- `.codex-out/ACT-A5a-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.

---

## 재리뷰 1 요청 (2026-12-07)

- 수정 지시서 `.codex-out/ACT-A5a-fix1-request.md`. 대상은 같은 범위(`git diff 205d064 -- src/core src/ui tests`; `src/scenes`는 ACT-A2 리뷰 대상).
- claude-1 보고: `deserialize`의 statLevels를 `sanitizeStatLevels`로 모든 스탯 공통 정규화(비숫자·NaN·±Infinity·음수 → 0, 소수 내림, 유한 maxLevel 상한, 무한 상한 스탯은 유한 정수만). `dodgeChance(x)` 하나로 통일(비유한 → 0, 0~0.3). 테스트 3개 추가, 0% 전투력은 기준 공식 분리. 64/64.
- 확인: 지적 해소, 정상 세이브 불변(특히 큰 공격/체력 레벨), 문자열 "10" → 0 정책의 적절성.
- 결과는 `.codex-out/ACT-A5a-review.md`에 `## 재리뷰 1`로(첫 줄 갱신). 끝나면 claude-main에 알림. ACT-A2 리뷰가 진행 중이면 그 다음에.
