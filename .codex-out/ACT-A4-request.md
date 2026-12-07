# ACT-A4 요청 · 보스 패턴 3종 씬 구현 (claude-2)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `4536e5d`
- 사용자 지시: A2→A3→A4→A5→A6 순. 시안은 추천 조합(`docs/DESIGN.md` 2026-12-07): 내려찍기 1안(바닥 먹 원), 졸개 소환 1안(먹인장 두 개), 광폭화 1안(먹 번짐, 몸만 검붉게·망토색 유지). 그림 `.codex-out/ACT-DES/a4-slam-1.png`·`a4-summon-1.png`·`a4-rage-1.png`, 메모 `.codex-out/ACT-DES-image.md` 20~22줄.
- 먼저 읽을 것: `src/core/balance.ts` `BOSS_PATTERNS`(:138), `src/core/formulas.ts` `bossPatternsAt`·`shouldEnrage`·`summonCount`(:234~), `src/scenes/BattleScene.ts` `spawnEnemy`(:729)·`killEnemy`(~:880, 보스·mob 분기 :910~)·`enemyTurns`(:1273)·`canHurt`·`strikeHero`·`enemyAttack`(~:1310)·보스 실패/스폰(:1480, :1769~), ACT-A3 돌진 예고·투사체 수명 처리.

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`, `src/scenes/fxPool.ts`
- 금지: `src/core/*`(수치·API), `src/ui/*`, 문서, `assets/`. 커밋 금지.

## 범위 결정(claude-main)

- 패턴은 **스테이지 보스에만**, 기준은 `store.state.stage`. 던전 보스는 지금처럼 패턴 없음.

## 할 일

1. **내려찍기(stage≥10):** 보스 일반 공격과 별개로 `cooldownSec`(9s)마다. 예고 시작 순간 영웅 발밑 중심으로 바닥 먹 원(화면 깊이에 맞춘 타원, 반지름 `radiusPx` 90) `telegraphMs`(900) 동안 진해짐 → 충격 시점에 영웅 중심이 원 안이면 보스 공격력×`dmgMul`(1.5) 타격(`strikeHero` 경유: 빗나감 대신 "원 밖이면 피해 없음", 회피 규칙 적용). 표시와 판정은 같은 월드 범위 값. 충격 후 테두리·먼지 잠깐. 보스 사망·실패·영웅 사망·씬 재시작 시 예고 즉시 제거·피해 0.
2. **졸개 소환(stage≥20):** `cooldownSec`(14s)마다 `summonCount(stage, alive)`만큼 빈 자리에 먹인장 → 연기 → 졸개 등장. 졸개는 근접 일반 적 수치×`minionHpMul`(0.5)·`minionAtkMul`(0.7). **처치해도 `mobKilled`·처치 수·퀘스트 카운터·골드 없음**(`countsAsKill=false`, `goldMul=0`). 보스가 죽거나 실패하면 남은 졸개 즉시 정리(보상 없음). 졸개가 남아 있어도 다음 웨이브·보스 종료 판정이 꼬이지 않게.
3. **광폭화(stage≥30):** 살아 있는 보스에만 `shouldEnrage(stage, hpRatio, enraged)` 호출(ACT-A34c 낮음 지적: HP 0에도 참). 최초 1회: 숙임 + 발밑 먹 번짐 → 몸만 검붉은 틴트(망토색 유지) + 가는 먹 테두리. 이후 공격력×`atkMul`(1.3), 보스 쪽 공격 간격×`intervalMul`(0.85).
4. **ACT-A3d 낮음 지적:** `segHitsBox`의 `[r0, r1] = [r1, r0]` 구조분해 교환 2곳을 스칼라 임시 변수/min·max로(배열 리터럴 0).
5. 패턴 타이머·예고·졸개는 일시정지·히트스톱에서 멈추고, 보스 등장 직후 바로 패턴이 겹쳐 나오지 않게 첫 발동 지연을 둔다(씬 상수, 값 보고).

## 수용 기준

- 스테이지 9 이하 보스: 기존과 동작·rng 소비 동일. 10/20/30 경계에서 각 패턴이 해금.
- 내려찍기: 예고 실측 ≈900ms, 원 안 피해=보스 공격력×1.5, 원 밖 0, 회피 시 0. 예고 중 보스 사망·실패·영웅 사망 → 표시 0·피해 0.
- 소환: 동시 적 ≤ 8, 졸개 처치 시 처치 수·골드·퀘스트 불변, 보스 사망·실패 시 졸개 0, 이후 다음 스테이지 진행 정상.
- 광폭화: 1회만, HP 0 사망 시 발동 안 함, 공격력·간격 배수 적용, 망토색 유지.
- 캡처(412×860, `.codex-out/ACT-A4-shots/`): 내려찍기 예고·충격, 소환 인장·등장, 광폭화 전후.
- 가능하면 스테이지 10/20/30/50 보스전 소요 시간(패턴 전후) 측정 보고 — ACT-A34c 진행 속도 ±10% 확인용.
- `npm test`, `npm run build`, `npx tsc --noEmit`, `git diff --check` 통과. ACT-A2·A3 기존 검증 스크립트 회귀 없음.

## 결과 보고

claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`로: 변경 파일, 첫 발동 지연 등 새 씬 상수, 졸개 처리 경로, 검증 결과, 캡처 경로, 보스전 시간, 남은 위험.
