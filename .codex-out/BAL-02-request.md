# BAL-02 요청 · 보스까지 처치 수 24, 진행 속도 유지 (claude-1)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `cfe7ae6`
- 사용자 결정(2026-11-29): 보스까지 처치 수 **16 → 24**, **전체 진행 속도는 지금과 비슷하게** 유지. 보스 자동 도전 규칙(모든 사망 시 자동 해제, 버튼 누르면 다시 자동)은 **변경 없음**.
- 동시 진행: claude-2가 BOSS-01(`src/scenes/stickman.ts`, `src/scenes/BattleScene.ts`)을 작업한다.
- 먼저 읽을 것: `CLAUDE.md`, `SPEC.md` 3장·4장(AC-3 진행 속도), `src/core/balance.ts`, `tests/balance.test.ts`

## 담당 파일

- 수정 가능: `src/core/balance.ts`, `src/core/quests.ts`, `tests/*`, `SPEC.md`(수치 문장만)
- 건드리지 말 것: `src/scenes/*`, `src/ui/*`, `src/style.css`, 그 외 문서, `assets/`

## 할 일

1. `STAGE.mobsPerStage` 16 → 24.
2. 진행 속도 유지를 위해 몹 하나당 값을 2/3로: `mobHpBase` 9 → 6, `goldBase` 1.5 → 1.0.
3. 보스 체력·골드는 지금과 같게: `bossHpMul` 20 → 30, `bossGoldMul` 16 → 24 (보스 = 몹 × 배수이므로).
4. 방치·패시브 골드도 지금과 같게: `IDLE.killsPerMin` 20 → 30, `passiveMobGoldPerSec` 0.4 → 0.6.
5. 처치 수가 1.5배 빨리 쌓이므로: 일일 퀘스트 "몬스터 300마리" → 450(`quests.ts` 라벨 포함), 처치 업적 목표 `100·2^t` → `150·2^t`(라벨 확인). 다른 퀘스트·업적은 그대로.
6. `SPEC.md`의 "스테이지당 몹 16마리" 같은 수치 문장을 24로. 코드 외 다른 문서는 claude-main이 정리한다.
7. 위 2~4의 수치가 "몹 2/3, 보스·방치 동일"이라는 의도를 `balance.ts` 주석으로 남긴다.

## 수용 기준

- `npm test` 전부 통과. `tests/balance.test.ts` 출력의 스테이지 도달 시간을 **변경 전/후** 나란히 보고. 변경 전 기준: `10:6.4m 20:14.3m 30:24.2m 50:41.2m 80:69.6m 100:98.4m 150:274.2m`. 각 지점 ±15% 이내면 "유지"로 본다. 벗어나면 원인과 보정안 제시(임의로 다른 수치를 크게 바꾸지 말 것).
- 보스 체력·공격·골드, 방치 보상, 패시브 수입이 같은 스테이지 기준으로 변경 전과 같음을 테스트 또는 계산으로 보이기.
- 기존 세이브 호환: `stageKills`가 16 이상인 세이브(예: 16/16 보스 대기)를 불러와도 문제없음(24 기준으로 이어서 진행).
- `npm run build` 성공.

## 금지

- 커밋·push 금지. 전투 연출·HUD 변경 금지.

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 수치 표, 시뮬레이션 전/후, 퀘스트·업적 변경, 테스트 결과, 남은 위험.
