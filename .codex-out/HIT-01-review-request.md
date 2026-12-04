# HIT-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-04 · 기준 커밋 `228329c`
- 대상(claude-2): `src/scenes/BattleScene.ts` — `git diff 228329c -- src/scenes/`. 지시서 `.codex-out/HIT-01-request.md`, 캡처 `.codex-out/HIT-01-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증용 스크립트·캡처는 `.codex-out/` 아래 허용).

## claude-2 보고 요약

- `enemyAttack` 피해 시점에 `(HERO_X - hero.root.x) * e.side > ENEMY_HIT_SLACK(24)`이면 빗나감: 피해·번쩍임·피격 포즈·보스 흔들림·사망 판정 생략, 회색 "빗나감" 글자. 간격·순번·연출 불변, 빗나가도 차례 소모.
- 근거: 주인공이 HERO_X에 있으면 이동량 0 → 슬롯 0~2·보스 항상 명중. 반대편 슬롯0 일반 대시 36px·발차기 46px·슬롯1·2 70px+ → 빗나감. 찌르기(+22 → 14px)는 명중.
- 검증: 중앙 고정 14초 10회 전부 명중 / 중앙-60px 고정 시 반대편 5회 전부 빗나감, 같은 편 5회 명중. 보스·슬롯1·2는 산식만. test 53/53, build OK.

## 중점 확인

1. 판정식의 부호·기준점: `HERO_X` 기준 "반대편 이동량"이 의도(대시로 반대편에 가 있으면 빗나감, 가운데·같은 편이면 명중)와 맞는지. 같은 편 적에게 너무 붙거나 지나쳐 간 경우, `returnHome` 트윈 중, 스킬(그림자 난무·일섬 등)로 주인공이 크게 이동한 경우.
2. 주인공이 가운데에 있을 때 보스·슬롯 0~2 공격이 절대 빗나가지 않는지(보스 돌진 40px 포함). 가능하면 보스전 실측.
3. 빗나감 분기에서 사망 판정·`heroDead`·체력바·상태가 어긋나지 않는지, "빗나감" 글자가 기존 피해 숫자와 겹치거나 성능 문제를 만들지 않는지.
4. 전투 수치·보상·공격 간격 불변.

## 결과

- `.codex-out/HIT-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.

---

## 재리뷰 1 요청 (2026-12-04)

- 수정 지시서 `.codex-out/HIT-01-fix1-request.md`. 대상 `git diff 228329c -- src/scenes/`.
- claude-2 보고: 반대편 24px 규칙 유지 + `|e.root.x - hero.root.x| > |stopX(e)-HERO_X| + ENEMY_HIT_REACH_EXTRA(40)`이면 빗나감. '빗나감'은 전용 `DmgKind 'miss'`(22px 회색, pop 1, 발 기준 -110*HK), 풀 키 kind|fill. 리뷰 스크립트 재현: 중앙 7/7 명중, 24/25px 경계 정상, x650 일섬 빗나감, 치명 회피 생존. 캡처 `HIT-01-shots/fix1-miss-style.png`.
- 확인: 지적 1·2 해소, 같은 편 근접 대시·찌르기·발차기 착지점에서 명중 유지(특히 슬롯 1·2 적에게 붙었을 때 다른 같은 편 적과의 거리), 새 DmgKind가 풀·기존 피해 숫자에 영향 없는지.
- 결과는 `.codex-out/HIT-01-review.md`에 `## 재리뷰 1`로(첫 줄 상태 갱신). 끝나면 claude-main에 알림.
