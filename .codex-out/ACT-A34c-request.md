# ACT-A34c 요청 · 새 적 2종·보스 패턴 수치와 출현 규칙 (claude-1, 코어만)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `faef6b9`(ACT-A5a)
- 사용자 결정(2026-12-07, `docs/DESIGN.md` 결정 기록): 원거리 적(청록 삿갓 투척수, 직선 수리검, 후열 정지), 돌진 적(사각 방패, 부채꼴 예고 후 방패 밀기), 보스 패턴 3종(먹 원 내려찍기, 먹인장 졸개 소환, 체력 조건 광폭화). 시안 `.codex-out/ACT-DES-image.md`. 화면 구현은 claude-2가 ACT-A3/ACT-A4에서 이 API를 쓴다.
- 먼저 읽을 것: `CLAUDE.md`, `src/core/balance.ts` `STAGE`, `src/core/formulas.ts` `stageInfo`(:167), `tests/balance.test.ts` 시뮬.

## 담당 파일

- 수정 가능: `src/core/*`, `tests/*`
- 건드리지 말 것: `src/scenes/*`(claude-2), `src/ui/*`, 문서, `assets/`

## 할 일 (수치는 모두 우리 값, 근거를 주석과 보고에)

1. `EnemyKind = 'melee' | 'ranged' | 'charger'`와 `ENEMY_KINDS` 표: 체력·공격 배율(일반 근접 기준), 공격 간격 배율, 해금 스테이지, 웨이브 안 최대 수. 원거리는 약하지만 뒤에서 계속, 돌진은 드물고 한 방이 큼(예고 시간 포함).
2. 순수 함수 `waveKinds(stage, n, rng): EnemyKind[]` — 스테이지별 구성. 초반(해금 전)은 전부 근접, 이후 비율이 서서히 늘되 근접이 다수. 결정적(rng 주입).
3. `BOSS_PATTERNS`: 내려찍기(피해 배율, 예고 ms, 범위 반경 — 범위는 씬 좌표라 px 값을 여기 두되 주석으로 표시), 소환(졸개 수, 재사용 대기, 동시 적 상한 준수), 광폭화(발동 체력 비율, 공격력·공격 간격 배율, 1회만). 해금 스테이지(초반 보스는 패턴 없음 → 점진).
4. 보상: 적 종류별 골드는 같은 처치 수 기준 기존과 같게(진행 속도 유지). 소환된 졸개는 처치 수·골드에 넣을지 결정하고 이유.
5. 밸런스 시뮬에 새 적·보스 패턴 반영(가능한 범위에서) 후 진행 속도 전/후 비교 — 목표 ±10% 이내.

## 수용 기준

- 테스트: `waveKinds` 결정성·해금 경계·비율, 패턴 해금, 광폭화 1회, 구세이브 영향 없음, 시뮬 비교.
- `npm test`·`npm run build` 성공. 커밋·push 금지.

## 결과 보고

claude-main 탭에 `orca orchestration send`로: API 시그니처, 수치 표와 근거, 시뮬 전/후, 남은 위험.
