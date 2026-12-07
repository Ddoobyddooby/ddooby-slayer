# ACT-A5a 수정 1 (claude-1)

- 리뷰: `.codex-out/ACT-A5a-review.md`(지적 있음, 중간 1). 담당 파일·금지는 `.codex-out/ACT-A5a-request.md`와 같다(`src/scenes/*` 금지).

## 할 일

1. **[중간] 저장값 정규화.** `deserialize`(`src/core/state.ts:207` 근처)에서 `statLevels`를 읽을 때 각 레벨을 유한한 정수로 검사하고 0~해당 스탯 `maxLevel`로 정규화한다(문자열·NaN·Infinity·음수·소수 → 안전한 값). 회피만이 아니라 **모든 스탯에 같은 규칙**을 적용하되, 기존 정상 세이브 값은 바뀌지 않아야 한다(무한 상한 스탯은 유한 정수만 확인).
2. 공개 계산 경로(`heroStats`·`rollDodge`)에서 비유한 회피 확률의 처리 규칙을 하나로(예: 0으로) 통일해 표시와 굴림이 같은 의미가 되게.
3. (낮음, 리뷰 권고) 0% 회피 전투력 테스트는 기준 공식(회피 반영 전 수식)을 테스트 안에 따로 두고 비교해 회귀 검출력을 갖게.

## 검증

- 리뷰 재현 `.codex-out/ACT-A5a-review-browser.js`의 입력(`"oops"`, `"10"`, `1e309`, 음수, 소수)을 단위 테스트로 추가. 정상 세이브 왕복 불변.
- `npm test`, `npm run build`, `git diff --check`. 커밋 금지.

## 결과 보고

claude-main 탭에 `orca orchestration send`로: 변경 내용, 정규화 규칙, 테스트, 남은 위험.
