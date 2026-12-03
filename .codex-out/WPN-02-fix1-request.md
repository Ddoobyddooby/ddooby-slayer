# WPN-02 수정 1 (claude-1)

- 리뷰 `.codex-out/WPN-02-03-review.md` (지적 있음) 중 WPN-02 항목 1·3·4. 재현 `.codex-out/WPN-02-03-review-browser.js`, 캡처 `.codex-out/WPN-02-review-412x740.png`.
- 담당 파일: `src/core/state.ts`, `src/ui/hud.ts`, `src/style.css`, `scripts/convert-gear.mjs`, `tests/*`. `src/scenes/*` 금지(claude-2 수정 중). 커밋·push 금지.

## 고칠 것
1. **[중간] 낮은 화면에서 무기 목록 0px.** 412×740 목록 0px, 412×780 34px. 목표: 412·360 × 780에서 카드 1줄 온전히, 740에서도 목록이 조작 가능한 높이(최소 52px). 방법 판단: 낮은 컨테이너 높이에서 라디오와 칩을 한 줄로 합치기(예: 라디오를 세그먼트로 줄이고 칩을 옆에), 또는 칩을 목록 스크롤 영역 안(상단 sticky)으로 넣어 공간 공유. 전투 영역은 건드리지 않는다. GEAR-UI-02 container query 방식 유지, 경계 1px 되튐 없게. 칩 터치 높이는 줄이지 말 것(가능하면 시각 높이 유지, 히트 영역 확대).
2. **[낮음] 구형 `weapon:04:1` 이관.** 파싱한 숫자 등급으로 분기(등급 4 → staff). 정규화된 키로 저장. 테스트 추가.
3. **[낮음] convert-gear.mjs:** 입력 20개 존재를 먼저 확인하고, 변환 성공 뒤 구형 `weapon-r0…r4.webp`만 명시적으로 삭제. 관련 없는 파일 삭제 금지.
4. (claude-2 지원) scenes가 장착 무기 등급을 id 문자열 split으로 구하지 않도록, 필요하면 `state.ts`에 `equippedWeaponRarity(s): number`(없으면 0)를 추가하고 claude-2(term_9e9955f8-96e1-4f2b-a3de-e65baa3ba16f)에 알림. 이미 `tryParseGearId`로 충분하면 그걸 쓰라고만 알려 줘도 됨.

## 검증
- `npm test`, `npm run build`. 412·360 × 860/800/780/760/740 목록 높이·온전한 줄·칩 터치 영역 표. 캡처 `.codex-out/WPN-02-shots/fix1-*.png`.
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92).
