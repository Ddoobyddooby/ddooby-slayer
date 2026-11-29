# BAL-02 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `2417d26`
- 대상(claude-1): `src/core/balance.ts`, `src/core/quests.ts`, `tests/core.test.ts`, `tests/meta.test.ts`, `SPEC.md`(수치 문장) — `git diff 2417d26 -- src/core tests SPEC.md`. 지시서 `.codex-out/BAL-02-request.md`, 후속 `.codex-out/BAL-02-followup.md`(사용자가 B안 선택).
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 의도 (사용자 결정)

- 보스까지 처치 수 16 → 24. 전체 진행 속도는 대체로 유지(B안): 몹 체력 그대로, 몹당 골드 ×1.33(goldBase 1.5→2.0), 보스 골드·방치 분당 골드·패시브 골드는 **절대값 동일**(bossGoldMul 16→12, killsPerMin 20→15, passive 0.4→0.3), bossHpMul 20 유지.
- 일일 퀘스트 처치 300→450, 처치 업적 100·2^t → 150·2^t.
- 시뮬레이션(분): 전 `6.4/14.3/24.2/41.2/69.6/98.4/274.2` → 후 `8.0/16.2/24.9/40.6/67.2/92.2/237.7` (스테이지 10/20/30/50/80/100/150). 스테이지 10만 +25%로 ±15% 밖 — 사용자가 B안을 알고 선택.

## 중점 확인

1. 위 "절대값 동일" 주장이 수식상 맞는지(보스 골드 = goldPerMob × bossGoldMul, 방치 = goldPerMob × killsPerMin, 패시브 = goldPerMob × passive).
2. `mobsPerStage`를 참조하는 모든 곳(HUD 진행 바·라벨, `mobKilled`의 min, `bossReady`, 던전, 시뮬레이션)이 24에서 맞게 동작하는지. 기존 세이브 `stageKills` 16 이상 호환.
3. 업적 목표 변경이 이미 단계를 받은 세이브(`achClaimed['a-kill']`)에서 이상 동작(목표가 현재 처치 수보다 낮아져 연속 수령 등)을 일으키는지 — 일어나면 영향 범위 평가.
4. 테스트가 의도를 실제로 검증하는지(기준값을 결과에 맞춰 바꾼 것인지, 독립 계산인지).

## 결과

- `.codex-out/BAL-02-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.
