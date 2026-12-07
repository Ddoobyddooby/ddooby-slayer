# ACT-A3d 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `23b468e`
- 대상(claude-2): `git diff 23b468e -- src/scenes/BattleScene.ts`. 지시서 `.codex-out/ACT-A3d-request.md`(ACT-A3 재리뷰 2 잔여 3건).
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 보고 요약

1. 거리별 속도 보정 삭제, 항상 520px/s. 선분이 피격 사각형에 처음 닿는 스텝에 타격(시작점 포함). 정지 영웅 피해 슬롯0 500ms·슬롯1 567ms(이전 550, 수용 사항).
2. 빗나감 시 즉시 목록 제거·풀 반환.
3. `segHitsBox` 스칼라 슬랩 클리핑(배열 없음).
- claude-2가 작업 중 파일을 HEAD에서 복원 후 재적용했다고 보고 → **diff에 위 3건 외 변경이 없는지** 꼭 확인.

## 확인

- 재리뷰 2 재현(근거리 25/31/32/47px 속도, 빗나감 직후 풀 반환, 교차 할당) 해소, 재리뷰 1 경계·220ms 스텝·회피·사망·던전 세대 회귀 없음, ACT-A2 비교 조건 동일.
- 결과 `.codex-out/ACT-A3d-review.md`(첫 줄 `통과`/`지적 있음`), claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
