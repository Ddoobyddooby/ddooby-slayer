# ACT-A6 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `c503d04`
- 대상(claude-2): `git diff c503d04 -- src` (BattleScene.ts +64/-14, stickman.ts +25). 지시서 `.codex-out/ACT-A6-request.md`, 캡처 `.codex-out/ACT-A6-shots/`, 검증 스크립트 `.codex-out/ACT-A6-check*.js`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지. 변경이 작으니 짧게 봐도 됨.

## 중점 확인

1. 발동 판정(`dashStrike`): 마지막 적이 아닌 강타는 포즈·피해·rng 소비·`heavyIdx`가 기존과 같은지. 졸개/보스 조건.
2. `finisherFx` 안의 `this.rng()` 1회 소비가 기존 cutLine 난수 소비와 정확히 맞는지(시드 재현성).
3. 이펙트 수명: 영웅 사망·던전 종료·씬 재시작·무기 교체 겹침에서 풀 반환·잔여 0, `LookHold`/`returnHome` 불변.
4. `cutLine` angle 인자·`inkStamp` spin 옵션 추가가 기존 호출에 영향 없는지.

## 결과

`.codex-out/ACT-A6-review.md` — 첫 줄 `통과` 또는 `지적 있음`(치명/높음/중간/낮음). 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
