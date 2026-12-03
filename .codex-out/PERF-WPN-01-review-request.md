# PERF-WPN-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-04 · 기준 커밋 `e53bd5b` — `git diff e53bd5b -- src`. 지시서 `.codex-out/PERF-WPN-01-request.md`.
- 결과: `.codex-out/PERF-WPN-01-review.md`(첫 줄 `통과`/`지적 있음`). 독립 리뷰, 코드 수정·커밋 금지.

## 변경 (claude-2)

- `BootScene.makeInk`: 합성 프레임 `mark-staff-{small,big}-{R,L}`(2줄), `mark-claw-{small,big}-{R,L}`(3줄; 줄 오프셋을 도장 회전·배율 역변환으로 미리 구움). 잉크 캔버스 256×960.
- `BattleScene.familyMark`: 계열당 inkStamp 1회(봉 2→1, 클로 3→1), `STAFF_DY`/`CLAW_DY` 제거.
- claude-2 측정: 데스크톱에서 영웅 그리기 명령은 봉·클로가 검보다 적음 → 피격 도장 수가 계열 추가분. 전후 캡처 `.codex-out/PERF-WPN-01-shots/cmp-*.png`.

## 확인 요청

1. 합성 도장이 기존 2줄/3줄과 위치·회전·좌우(R/L)·크기·색·알파·지속 시간에서 동등한지(캡처 비교, 좌우 방향·큰/작은 타격 모두).
2. 잉크 캔버스 확대(256×960)가 기존 프레임 좌표·다른 도장(splash/sweep/fiber)에 영향이 없는지, 텍스처 크기가 모바일 GPU에서 문제없는지.
3. 24조건 타이밍·피해·대상, `git diff --check`.

claude-main은 폰 실측을 따로 진행한다. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
