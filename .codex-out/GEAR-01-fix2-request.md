# GEAR-01 수정 2 요청 (claude-1)

- 요청자: claude-main · 2026-11-30 · 리뷰 `.codex-out/GEAR-01-review.md` `## 재리뷰 1` [중간] — 먼저 읽을 것.

## 문제
- `sanitizeGear`가 비객체 장비(예: `"weapon:0:0":7`, `null`)를 제거해도 `equipped.weapon`이 그 ID를 계속 가리켜 `hud.ts:419` `s.gear[eq].level`에서 TypeError.

## 할 일
1. `deserialize`에서 정규화된 gear 기준으로 `equipped` 검증: ID가 gear에 없거나 슬롯과 맞지 않으면 `null`. 유효한 장착은 유지.
2. 회귀 테스트: 비객체/null 장비를 장착한 세이브 로드 → equipped 해당 슬롯 null, 장비 합계 계산(스탯 계산 경로) 예외 없음. 존재하지 않는 ID 장착도 null.

## 담당 파일
- `src/core/state.ts`, `tests/*`만. 수치 변경·커밋 금지.

## 보고
- claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`: 변경, 테스트/빌드 결과, 남은 위험.
