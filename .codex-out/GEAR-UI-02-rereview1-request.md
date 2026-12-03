# GEAR-UI-02 재리뷰 1 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `78f7ce1`
- 대상: `src/ui/hud.ts`, `src/style.css` 수정분(claude-1). 지시서 `.codex-out/GEAR-UI-02-fix1-request.md`. 캡처 `.codex-out/GEAR-UI-02-shots/fix1-*.png`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-1 보고
1. `@media (max-height:820px)`: `#stage-wrap` max-height 46→36dvh(전 탭 공통), 장비 탭 압축(슬롯 원 30px + 이름/Lv 가로, 실루엣은 이 구간에서 생략). 측정: 412/360×780 목록 119px·2줄, ×740 93px·1줄, 겹침 0, 가로 넘침 없음. 860 이상 모습 유지.
2. 라디오 초점: 렌더 직전 활성 요소가 필터 라디오이고 그 노드가 분리됐을 때만 복원.
3. 오류 리스너를 `.gi` 공통으로, 같은 src의 렌더된 `.gi` 전부에 `nofx`, 슬롯 템플릿도 `failedIcons` 반영.
4. 장비 상세 팝업 하단에 "보유 효과는 모두 합산되고, 장착 효과는 3배예요."(`GEAR.equipMulOfOwned`). 소환 박스 설명은 높이 900px 이상에서만.

## 중점 확인
- 지적 1~3 해소, 기존 기능·노드 유지 회귀 없음.
- 820 이하에서 전투 영역 축소가 다른 탭·전투 화면(스킬 버튼, 콤보, HUD 상단)에 겹침·잘림을 만들지 않는지(Phaser 캔버스 리사이즈 포함).
- 낮은 높이에서 실루엣 생략은 사용자 요구("사람 실루엣에 장비가 들어가는 UI")의 축소이므로 허용 범위인지 의견.

## 결과
`.codex-out/GEAR-UI-02-review.md`에 `## 재리뷰 1` 추가, 첫 줄 `통과`/`지적 있음` 갱신. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
