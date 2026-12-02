# VIEW-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `436f988`
- 대상(claude-2): `src/scenes/BattleScene.ts`, `src/scenes/backdrop.ts` — `git diff 436f988 -- src`. 지시서 `.codex-out/VIEW-01-request.md`, 캡처 `.codex-out/VIEW-01-shots/`.
- 사용자 결정: 시안 없이 시제품, 한쪽 2~3마리 동시 공격.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증 캡처·스크립트는 `.codex-out/` 아래 허용).

## claude-2 보고 요약
- GROUND_Y 500→515, SLOTS(dx,dy)=[{90,+20},{124,-24},{152,+34},{184,-6}], 앞 3마리 동시 공격·4번째 대기. LANE_SCALE 0.0024/px. depthOf(y)=10+(y-515)*0.03.
- 바닥 띠 y455/h145 + tileScaleY 1.45. CAM_CENTER_Y 320→340.
- 영웅이 대상 레인 y로 이동(900px/s), 그림자 난무는 대상 레인 순간이동, 래그돌 바닥=적 laneY.
- 피해: 공격 간격을 '공격 중인 적 수'만큼 늘려 총 피해율 유지라고 보고. inReach 274 불변.
- npm test 41/41, build OK, 폰 미측정.

## 중점 확인
1. **수치 불변:** 영웅이 받는 초당 피해(한쪽/양쪽, 보스전), 처치 속도·보상 타이밍이 기준 커밋과 같은지. attackers 계산이 적 사망·슬롯 이동 순간에 튀거나 0 나눗셈이 없는지.
2. 슬롯 재배치(앞 적 사망 시 뒤 적 이동) 중 정지·공격 판정, 겹침, 대기 4번째 적이 공격하지 않는지. 양쪽 동시 접근.
3. 영웅 y 이동·점프 offset·대시·그림자 난무·일섬·래그돌·피격 숫자 위치 정합, 이동 후 lane 0 복귀. 보스전·수정 던전.
4. depth 범위가 효과/UI 레이어와 충돌하지 않는지, 정렬/스케일 갱신이 매 프레임 낭비가 없는지.
5. 하단 스킬바와 앞줄 캐릭터 겹침 정도(412×860, 360폭).

## 결과
- `.codex-out/VIEW-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.

## 갱신 (2026-12-02)
- 사용자 결정으로 원근 배율 제거가 반영됨: `LANE_SCALE`/`laneScale`/`Enemy.base` 삭제. 적 크기 1.15~1.31 랜덤·영웅 `HERO_SCALE` 고정, 레인 y 배치·`depthOf` 그리기 순서·영웅 레인 이동 유지. 캡처 `.codex-out/VIEW-01-shots/same-size-1,2.png`.
- 이 최종 상태(`git diff 436f988 -- src`) 기준으로 한 번에 판정. 위 중점 확인의 배율 관련 항목은 "깊이에 따른 크기 변화가 남아 있지 않은지"로 대체.
