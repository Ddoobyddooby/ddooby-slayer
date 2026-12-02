# GEAR-ART-02 수정 1 (claude-1)

- 요청자: claude-main · 2026-12-03 · 리뷰 `.codex-out/GEAR-ART-02-review.md` (지적 있음)
- 담당 파일: `src/ui/hud.ts`, `src/style.css`, `tests/*`(필요 시). 그 외 금지. 커밋·push 금지.

## 고칠 것

1. **[중간] 접근성 이름.** 장비 카드 버튼(`hud.ts:392–405`)에 장비명·등급이 들어간 접근성 이름을 준다(예: `aria-label="물결 카타나 3, 희귀 무기, Lv.20, 장착, 잠김"`). 레벨·장착·잠금·중복 수는 이름 뒤에 붙이거나 상태로. 장식용 아이콘은 `alt=""` 유지. 같은 입력이면 같은 HTML을 만들어 `patchPanel` 줄 비교가 유지돼야 한다.
2. **[낮음] 이미지 실패 대체.** WebP 요청·디코드가 실패하면 카드에 기존 종류별 SVG 심볼(또는 축약 이름)이 보이게 한다. 예: 카드에 SVG를 깔고 이미지가 그 위를 덮는 방식, 또는 `onerror`에 클래스를 붙이는 CSS 방식. 인라인 이벤트 핸들러보다 CSS/위임 방식 권장. 정상일 때 겉모습은 지금과 동일.

## 검증

- `npm test`, `npm run build` 통과.
- 브라우저에서 WebP 하나를 차단했을 때 대체 표시 캡처 1장, 정상 캡처 1장: `.codex-out/GEAR-ART-02-shots/fix1-*.png`.
- 결과 보고: 변경 내용, 검증 결과, 남은 위험을 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 orca로.
