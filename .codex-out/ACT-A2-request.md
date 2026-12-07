# ACT-A2 요청 · 피해 시점을 동작 프레임에 맞추기 (claude-2)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `205d064`
- 사용자 결정(2026-12-07): 전투 손맛 개선 묶음 A2→A3·A4·A5·A6 진행. 이 작업이 기반이다(뒤의 원거리 적·보스 패턴·회피·마무리 동작이 모두 이 구조 위에 올라간다).
- 문제: 주인공·적 공격의 피해 시점이 포즈 재생과 별개로 `time.delayedCall(windup…)` 타이머로 잡혀 있다(`BattleScene.ts` delayedCall 15곳, 예: `enemyAttack`의 180/230ms, `dashStrike`의 `impactAt`). 포즈 길이나 공속이 바뀌면 동작과 피해가 어긋날 수 있고, 연출을 바꿀 때마다 숫자 두 곳을 맞춰야 한다.
- 먼저 읽을 것: `CLAUDE.md`, `src/scenes/stickman.ts` `play()`(:290)·`onEnd`·`busy`, `BattleScene.ts` `heroAttack`(:883)·`dashStrike`(:1034)·`enemyAttack`·`castSkill`(:1250)·HIT-01 사거리 판정, WPN-03b `LookHold`.

## 담당 파일

- 수정 가능: `src/scenes/stickman.ts`, `src/scenes/BattleScene.ts`
- 건드리지 말 것: `src/core/*`(claude-1이 ACT-A5a 진행 중), `src/ui/*`, `tests/*`, 문서, `assets/`

## 할 일

1. `Stickman.play`에 프레임 이벤트를 추가한다. 예: 프레임 항목에 표시(`hit`)를 달거나 `opts.onFrame(index)`/`opts.onHit`. 그 포즈에 **도달하는 순간** 콜백. 중간에 다른 `play`로 끊기면 콜백 정책(취소/즉시 실행)을 정하고 이유를 적는다 — 피해가 사라지거나 두 번 들어가면 안 된다.
2. 주인공 평타(대시·찌르기·발차기·연타), 적 평타(일반·보스), 피해가 있는 스킬을 이 이벤트로 옮긴다. 피해 시점 타이머(`delayedCall`)를 가능한 한 없앤다. 연출용 타이머(귀환, 잔상 등)는 남겨도 된다 — 남긴 것 목록과 이유.
3. **체감 타이밍 불변**: 기준 커밋 대비 피해 시점이 ±1프레임(약 17ms) 안이어야 한다. 공속 1·2·3에서 비교 표.
4. HIT-01 판정(반대편 24px·거리 상한), 히트스톱, WPN-03b `LookHold` 해제 조건, `closeHold`, 사망·`clearEnemies`가 그대로 동작해야 한다. 히트스톱(정지) 중 이벤트가 밀리는지 확인.

## 수용 기준

- 비교 표(기준 vs 변경 피해 시점, 공속 1·2·3, 평타·적·보스·스킬 각각), 브라우저 로그로 측정.
- 전투 수치·보상·공격 간격 불변. `npm test`·`npm run build` 성공. 폰 프레임은 claude-main이 측정.

## 금지

- 커밋·push 금지. 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭에 `orca orchestration send`로: 변경 내용(API 시그니처), 끊김 정책, 남긴 타이머 목록, 비교 표, 남은 위험.
