# PERF-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-27
- 기준 커밋: `359ef65`
- 리뷰 대상(claude-1): `src/scenes/fxPool.ts`(신규), `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`의 `ghost()` 부분. 지시서는 `.codex-out/PERF-01-request.md`.
- **주의:** 같은 작업 폴더에서 claude-2가 HUD-01b(`src/ui/hud.ts`, `src/style.css`, `index.html`, `src/assets/`)를 진행 중이다. 그 파일들은 이번 리뷰 범위가 아니다. `git diff 359ef65 -- src/scenes/` 로 범위를 한정할 것.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-1 보고 요약

- FxPool: 텍스처 키별 free 스택. acquire 시 killTweensOf + 위치/scale/angle/alpha/tint/depth/visible/active 초기화. release는 live Set으로 1회만(중복 무시), 파괴된 객체(`!img.scene`)는 건너뜀.
- impactBurst(streak/ring), cutLine, speedLines, smokePuff, glint, 수리검을 풀로 교체. 텍스처·크기·속도·색·트윈 동일 주장.
- ghost(): 씬별 WeakMap 16칸 링버퍼, Graphics+Container 재사용, 가장 오래된 것은 트윈을 끊고 재활용.
- 브라우저 60초 객체 수 72→142에서 안정(숨은 streak ≤38 등). 실기기 측정 미실행(폰 잠금).
- npm test 32/32, build 성공.

## 중점 확인

1. **반납 정확성:** 같은 객체가 두 번 반납되거나, 반납된 객체를 진행 중인 다른 트윈/콜백이 계속 조작하는 경로(전체 히트스톱 timeScale 0.08 중, 수리검 이중 트윈, 씬 전환·던전 종료·영웅 사망 시).
2. **상태 누수:** 재사용 시 이전 사용의 tint/flip/rotation/origin/blendMode/scale 비율 등이 남는 경우(예: setScale(x,y) 비대칭, setFlipX, setRotation 대 setAngle).
3. **연출 동일성:** 풀 전후 이펙트의 depth·크기·속도·색이 같은지(소스 비교).
4. **잔상 링버퍼:** 16 초과 시 재활용 동작, 그림자 난무·일섬처럼 잔상이 몰리는 스킬에서 깨짐 여부, 영웅 외 대상에 대한 WeakMap 키 문제.
5. **연출 외 동작 불변:** 데미지·보상·쿨다운 코드 변경 없음.

## 결과

- `.codex-out/PERF-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`, 지적마다 심각도·파일:줄·근거·수정 제안. 검증 명령 실행 여부 명시.
- 끝나면 claude-main 탭(`term_fc5405b0-6b4f-496c-9574-45b7b8bbb6d8`)에 알림.
