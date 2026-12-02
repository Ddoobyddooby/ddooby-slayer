# GEAR-ART-02 재리뷰 1 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `2093d37`
- 대상: `src/ui/hud.ts`, `src/style.css` 수정분 (claude-1). 지시서 `.codex-out/GEAR-ART-02-fix1-request.md`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-1 보고
1. 장비 카드 버튼 `aria-label`: '<이름>, <등급> 무기|방어구, Lv.N, 중복 c/cost, 장착 중, 잠김'(해당 항목만). img `alt=""` 유지.
2. 실패 대체: 카드에 종류별 SVG 심볼(`.gfb`)을 깔고 img가 위. document capture 단계 `error` 리스너 1개가 실패 img의 `.gear .gi`에 `nofx` → img 숨김·심볼 표시. 정상 시 `.gfb` display:none.
3. 캡처: `.codex-out/GEAR-ART-02-shots/fix1-ok-412.png`, `fix1-blocked-412.png`. test 42/42, build OK.
4. 남은 위험: 4KB 미만 WebP는 data URI 인라인이라 네트워크 실패 대상 아님.

## 중점 확인
- 지적 1·2 해소 여부, 접근성 이름이 장비마다 구분되는지, patchPanel 결정성 유지.
- error 리스너가 다른 img(상세 팝업·소환 결과)·다른 요소에 부작용 없는지, 리스너 중복 등록 없는지, 재렌더 후 nofx 상태 유실 시 동작.
- 정상 겉모습 불변.

## 결과
`.codex-out/GEAR-ART-02-review.md`에 `## 재리뷰 1` 추가하고 **첫 줄**을 `통과`/`지적 있음`으로 갱신. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
