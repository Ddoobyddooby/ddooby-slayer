# PERF-WPN-01 · 봉·클로 장착 시 프레임 비용 줄이기 (claude-2)

- 요청자: claude-main · 2026-12-04 · 기준 커밋 `e53bd5b`
- 근거: 폰 실측(R5CY627AKNM, 90Hz, 같은 전투·장비 탭 열림, AP 46~48℃)

| 장착 | fps(8초 2회) | 프레임 간격 p50 | step+render 비용 p50 / p95 |
|---|---|---|---|
| 검 sword:3 | 63.0 / 68.5 | 14.4ms | 8.1 / 19.8ms |
| 클로 claw:0 | 57.5 / 55.3 | 16.7~17.8ms | 9.6 / 17.3ms |
| 봉 staff:1 | 52.1 / 58.4 | 16.7~18.9ms | 9.9 / 25.6ms |

끊김(34ms 초과)은 모두 0이지만 봉·클로가 검보다 프레임당 약 1.5~2ms 무겁다. 90Hz 예산은 11.1ms. 의심 지점: 피격 먹 도장 수(`BattleScene.ts:1012–1016` 봉 2개·클로 3개 vs 검), `stickman.ts` 봉 `gripBack` IK·`crescent`, 클로 양손 `drawClaw`, 계열별 궤적.

## 할 일

1. 브라우저에서 같은 시드·같은 적 상황으로 검·봉·클로 각 계열의 프레임 비용(update/render, 활성 표시 객체 수, 활성 tween 수)을 측정해 원인을 수치로 특정.
2. 원인 부분을 줄여 봉·클로의 비용을 검과 같은 수준(±0.5ms)으로. 예: 계열 먹 도장을 1개 텍스처로 합치기(봉 2줄·클로 3줄을 미리 그린 텍스처 하나), 무기 그래픽 다시 그리기 캐시 등. **보이는 모양은 최대한 유지**(전후 캡처 비교).
3. 타이밍·피해·대상 불변(`.codex-out/WPN-02-03-rereview1-core.cjs` 24조건 직접 실행).

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`, 필요 시 `src/scenes/BootScene.ts`(텍스처 생성만)
- 건드리지 말 것: `src/core/*`, `src/ui/*`, `src/style.css`, 문서. 커밋 금지.

## 보고

claude-main에 원인 수치(전/후 계열별 표), 변경, 전후 캡처(`.codex-out/PERF-WPN-01-shots/`), 24조건·`npx vitest run`·`npx tsc --noEmit`·`npx vite build` 결과, 남은 위험. 폰 실측은 claude-main이 한다.
