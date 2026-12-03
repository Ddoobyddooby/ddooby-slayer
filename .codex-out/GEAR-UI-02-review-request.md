# GEAR-UI-02 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `78f7ce1`
- 대상(claude-1): `src/ui/hud.ts`, `src/style.css`, 새 `src/assets/hud/ninja.svg` — `git diff 78f7ce1 -- src`. 지시서 `.codex-out/GEAR-UI-02-request.md`, 사용자 선택 시안 `assets/concept-src/GEAR-UI-01/A-*.png` + `.codex-out/GEAR-UI-01-image.md`, 캡처 `.codex-out/GEAR-UI-02-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증 스크립트·캡처는 `.codex-out/` 아래 허용).

## claude-1 보고 요약
- 장비 탭에서 `#panel`에 `pgear` 클래스 → 그리드(소환 / 좌우 분할 / 하단 버튼). 최상위 자식 gacha·gleft·gright·gfoot로 나눠 `patchPanel` 줄 비교 유지.
- 왼쪽: 실루엣 + `GEAR_SLOTS` 4개(무기·방어구 활성, 귀걸이·반지 자물쇠·준비 중, 포커스 없음). 장착 슬롯 탭→상세, 빈 슬롯 탭→필터 전환. 합계 줄(일괄 강화 결과 메시지가 있으면 대신 표시).
- 오른쪽: fieldset + 네이티브 라디오(무기/방어구, 모듈 변수, 세이브 불포함), 2열 `gearCard` 재사용, 카드 영역만 스크롤. 412×860에서 카드 2줄+, 소환 설명 한 줄 숨김, 카드 52px.
- 라디오 포커스를 렌더 뒤 복원하는 코드 추가. 기존 전역 `.empty`와 충돌해 `vacant`로 개명.
- test 42/42, build OK. 실기기 미실행.

## 중점 확인
1. 다른 탭으로 전환 시 `pgear` 클래스 제거·레이아웃 원복, 탭 왕복 시 깨짐 없음.
2. `patchPanel` 결정성(재화·전투 갱신에 왼쪽·오른쪽 노드 유지), 스크롤·필터 유지, 라디오 포커스 복원 로직이 다른 포커스를 빼앗지 않는지.
3. 슬롯·카드·라디오 이벤트 위임, 상세·강화·잠금·장착·일괄 강화·최고 장착·소환 회귀.
4. 접근성: 슬롯 aria, 잠긴 슬롯 비활성, 라디오 그룹 이름.
5. 412·360 및 더 낮은 높이(예: 412×780)에서 겹침·잘림, 360 슬롯 라벨 가독성.
6. 소환 설명 문구 제거(장착 효과 배수 안내가 사라짐) — 정보 손실로 볼지 의견.

## 결과
`.codex-out/GEAR-UI-02-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
