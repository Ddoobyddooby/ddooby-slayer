# GEAR-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `97725a6`
- 대상(claude-1): `src/core/state.ts`, `src/core/actions.ts`, `src/ui/hud.ts`, `src/style.css`, `tests/core.test.ts` — `git diff 97725a6 -- src tests`. 지시서 `.codex-out/GEAR-01-request.md`, 캡처 `.codex-out/GEAR-01-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 요약

- `OwnedGear.locked?: boolean`, `toggleGearLock(s,id)`, `canUpgradeAnyGear(s)`, `upgradeAllGear(s) → {items, levels}`(잠기지 않은 장비만, 등급→티어→id 순, 자기 중복분만 소모, 최대 레벨 상한, 장착 불변).
- HUD: 장비 탭 `일괄 강화` 버튼(불가 시 off), 결과 한 줄 `.gnote`(2.8초 후 제거), 카드 자물쇠, 상세 팝업 잠금 토글. 이벤트 위임 `upgradeall`/`gearlock`.
- npm test 39/39(신규 5), build 성공. 실기기 미확인.

## 중점 확인

1. 코어 정확성: copies 차감·레벨 상한·잠금 제외·결정적 순서, 미보유 id·잠긴 장비 개별 강화, 장착 장비 레벨 변경 시 `store.stats` 캐시 무효화(`store.changed`) 여부.
2. 세이브: `locked` 직렬화 왕복, 구세이브 호환, `deserialize`가 gear 객체를 그대로 받아도 안전한지.
3. HUD: `.gnote` 타이머가 탭 전환·`patchPanel` 재렌더와 충돌하지 않는지(사라지지 않거나 다른 행을 지우는 문제), 팝업 토글 후 카드 표시 즉시 갱신, 꾹 누르기 로직과 충돌 없음.
4. 좁은 폭(360px 정도)에서 장비 합계 줄 배치.

## 결과

- `.codex-out/GEAR-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 알림.
