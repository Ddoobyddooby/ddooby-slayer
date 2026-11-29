# SIZE-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `3f65dcd`
- 대상(claude-2): `src/scenes/BattleScene.ts` 한 파일 — `git diff 3f65dcd -- src/scenes/`. 지시서 `.codex-out/SIZE-01-request.md`, 캡처 `.codex-out/SIZE-01-shots/`.
- 사용자 결정: 영웅·일반 적·보스를 같은 크기로(영웅 1.55 → 1.23).
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-2 보고 요약

- `HERO_SCALE` 1.55→1.23, `HK = HERO_SCALE/1.55`(0.79)로 영웅 기준 높이 환산: 살기 오라 위치·타원, 속도선, 체력바(186), 피격 숫자(200), 연막 3곳, 대시 점프(62), 사망 연기·버스트, 수리검 발사 높이, 일섬 궤적선, 오라 갱신.
- 거리: `STRIKE_DIST` 66→54, `ENGAGE_GAP` 104→90, `DASH_REACH` 170 유지.
- npm test 34/34, build OK. 스킬별 확정 캡처 없음(연속 캡처만), 폰 미측정.

## 중점 확인

1. 영웅 크기를 가정한 고정값이 빠짐없이 바뀌었는지(`GROUND_Y - 숫자` 패턴 전수, 영웅 관련만 HK 적용·적 관련엔 미적용인지).
2. `ENGAGE_GAP`·`STRIKE_DIST` 변경이 정지 위치·사거리·연타 대상 선택·협공 공격 간격 계산·일섬 대상 범위에 주는 영향, 적끼리 겹침(`MOB_SPACING` 60) 여부.
3. 전투 수치·보상·타이밍 불변.

## 결과

- `.codex-out/SIZE-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.
