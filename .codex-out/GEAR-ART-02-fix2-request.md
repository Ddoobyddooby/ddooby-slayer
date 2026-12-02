# GEAR-ART-02 수정 2 (claude-1)

- 요청자: claude-main · 2026-12-03 · 리뷰 `.codex-out/GEAR-ART-02-review.md` `## 재리뷰 1` (지적 있음, 마지막 재리뷰 기회)
- 담당 파일: `src/ui/hud.ts`, `src/style.css`. 그 외 금지. 커밋·push 금지.

## 고칠 것 (중간)

이미지 실패 후 오류 리스너가 실제 DOM에만 `nofx`를 붙여, 템플릿과 DOM이 달라진다. 그래서 장비와 무관한 갱신(보석 수 변화 등)에도 `patchPanel`의 `isEqualNode`가 장비 그리드를 교체하고 키보드 초점이 사라진다. 재현: `.codex-out/GEAR-ART-02-rereview1-browser.js`.

권장: 실패한 이미지 URL을 모듈 수준 `Set`에 기록하고, `gearCard` 템플릿이 그 Set을 보고 `nofx`를 처음부터 넣게 한다. 오류 리스너는 Set에 추가하고, 현재 DOM에도 클래스를 붙인다. 그러면 다음 렌더의 템플릿이 DOM과 같아져 바뀌지 않은 카드가 유지된다. (실패한 URL은 세션 동안 실패로 간주해도 됨.) 다른 방식이면 이유를 보고.

## 검증

- `npm test`, `npm run build`.
- 리뷰어 재현 스크립트 조건(WebP 1개 차단, 해당 카드 초점, 보석 1000→0→1000→0)에서 카드 노드·초점 3/3 유지 확인. 정상 요청도 3/3 유지.
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 orca로 변경·검증·남은 위험.
