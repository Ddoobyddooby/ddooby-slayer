# WPN-02b 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `e6f79b2` — `git diff e6f79b2 -- src/ui src/style.css`. 지시서 `.codex-out/WPN-02b-request.md`. (`src/scenes/*` 변경은 WPN-03b로 별도, 이번 범위 아님. style.css 끝 빈 줄 제거도 WPN-03b 소관.)
- 사용자 결정: 통합 줄에 '보유 장비 N개'를 짧은 숫자로 복원.
- 결과: `.codex-out/WPN-02b-review.md`(첫 줄 `통과`/`지적 있음`). 독립 리뷰, 코드 수정·커밋 금지.

## 변경 (claude-1)

- 숨긴 h4를 `<h4 class=gcount aria-label="보유 장비 N개">보유 N</h4>`로 복원, 목록 박스 아래 테두리 오른쪽에 `position:absolute; bottom:-9px`, `pointer-events:none`. 수 = 현재 필터 기준 보이는 카드 수.
- 부수: 360폭 '10회'가 두 줄로 꺾이던 문제 → 소환 버튼 nowrap·12px·패딩 2px, 360폭 줄 37→25px.
- claude-1 측정(`WPN-02-fix2-sweep.js`): 412폭 fix2와 동일, 360폭 최소 74.3→86.1px, 감소 0개.

## 확인 요청

1. 412·360 × 720~900 1px 재측정: 감소 0, 첫 카드 행 완전 노출, 겹침·가로 넘침 0.
2. 이름표가 목록 아래 테두리를 반쯤 덮고 마지막 카드 가장자리와 3~4px 겹칠 수 있음 — 스크롤 끝 카드의 이름·등급·잠금 표시를 가리는지, 프레임 하단 여백/안전 영역(큰 inset 가정)에서 잘리는지.
3. 숫자 즉시 갱신(소환·강화·필터 변경), aria, 12px 소환 버튼 가독성·터치 대상.
4. 필터 기준 수 선택의 적절성.

끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
