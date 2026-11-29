# BOSS-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `cfe7ae6`
- 대상(claude-2): `src/scenes/stickman.ts`, `src/scenes/BattleScene.ts` — `git diff cfe7ae6 -- src/scenes/`. 지시서 `.codex-out/BOSS-01-request.md`, 캡처 `.codex-out/BOSS-01-shots/`.
- **범위 한정:** claude-1의 BAL-02(`src/core/*`, `tests/*`, `SPEC.md`)가 같은 폴더에 있다 — 제외.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-2 보고 요약

- `StickStyle.cape?: number` 추가, `drawCape`(중심선 9점 삼각형 스트립, 위 #F2C230 / 아랫단 #B8861B), 서 있으면 처지고 run이면 날림, 잔상·번쩍임 단색, 래그돌 미포함.
- 보스 보정 제거: `BOSS_SCALE` 2.4 → 일반 1.15~1.31, 정지 위치 +60, 사거리 +60, 돌진 거리 +50, 래그돌 weight 0.7, 보스 두께 6→5. 유지: 보스 hurt 포즈 생략·넉백 6·흔들림·공격 윈드업/전진 40px·등장 트윈.
- npm test 34/34(BAL-02 포함 상태), build OK. 수정 던전 보스·보스 래그돌 별도 캡처 없음. 폰 미측정.

## 중점 확인

1. 보스 관련 크기 가정이 남아 있는지(`e.boss` 분기 전부 확인: 데미지 숫자 높이, `chest`, `stopX`/`inReach`/`dashStrike`, 일섬·그림자 난무 대상 선정, 래그돌 발사, 착지 흔들림, `finisher`, HUD 연동).
2. 망토 그리기가 `facing` 반전·`spin`(Graphics 회전)·`freeze` 떨림·`ghost` 단색에서 올바른지, 매 프레임 할당 여부.
3. 보스·일반 적의 공격 판정/타격 거리·보상·타이머 불변(연출 외 동작 변화 없음).
4. 기존 `StickStyle` 사용처(영웅·일반 적) 회귀 없음.

## 결과

- `.codex-out/BOSS-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.
