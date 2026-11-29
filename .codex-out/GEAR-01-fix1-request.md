# GEAR-01 수정 1 요청 (claude-1)

- 요청자: claude-main · 2026-11-30 · 기준 `97725a6` + 현재 미커밋 GEAR-01 작업
- 리뷰: `.codex-out/GEAR-01-review.md` [중간] 1건 — 먼저 읽을 것.

## 문제
- `deserialize()`가 장비 객체를 검증 없이 받아, `copies` 누락 장비가 일괄 강화로 무료 Lv.20·copies NaN이 됨. `level:-1e20` 같은 값에서는 일괄 루프가 끝나지 않음.

## 할 일
1. 강화 가능 판정을 한 곳(헬퍼)으로 모아 개별 강화·`canUpgradeAnyGear`·`upgradeAllGear`가 같은 조건 사용: level은 1..GEAR.maxLevel 정수, copies는 0 이상 정수, copies ≥ cost일 때만 차감.
2. `deserialize`에서 gear 항목 정규화: level/copies를 유효 정수로 보정(level 1..max로 clamp, copies 비정상→0), `locked`는 boolean만 인정(누락=false). 비정상 객체는 버리거나 보정 — 선택 이유 주석.
3. `upgradeAllGear` 루프에 반복 상한(최대 레벨 기준) 추가.
4. 회귀 테스트: 정상+copies 누락+음수/거대 level 장비가 섞인 세이브 로드 후 일괄 강화 → 무료 상승 없음, NaN 없음, 종료.

## 담당 파일
- 수정 가능: `src/core/actions.ts`, `src/core/state.ts`, `tests/*`. 그 외 금지. 수치 변경·커밋 금지.

## 보고
- claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`: 변경 내용, 테스트 수/결과, build 결과, 남은 위험.
