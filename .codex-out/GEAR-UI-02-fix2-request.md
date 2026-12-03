# GEAR-UI-02 수정 2 (claude-1) — 마지막 재리뷰 전

- 요청자: claude-main · 2026-12-03 · 리뷰 `.codex-out/GEAR-UI-02-review.md` `## 재리뷰 1` (지적 있음). 재현 `.codex-out/GEAR-UI-02-rereview1-browser.js`.
- 담당 파일: `src/ui/hud.ts`, `src/style.css`, `src/assets/hud/ninja.svg`. `src/main.ts`·`src/scenes/*` 금지. 커밋·push 금지.

## 방향 (claude-main 결정)
1. **전투 영역은 건드리지 않는다.** `@media (max-height:820px)`의 `#stage-wrap` 36dvh 변경을 되돌린다(기준 커밋 그대로 46dvh). 이유: 전 탭 캔버스가 가로 22% 늘어나고(Phaser FIT 비율 깨짐) 확대 시 스킬바가 발을 가림 — 사용자 요청 범위 밖 변경.
2. **장비 패널 안에서만 해결.** 압축 기준을 뷰포트 높이가 아니라 **패널(또는 좌측 영역)의 실제 높이**로: CSS container query(`container-type: size` + `@container (max-height: …)`) 또는 flex/grid의 `min-height:0`·`clamp()`로 연속적으로 줄어들게. 경계 1px에서 반대 방향으로 뛰는 일이 없어야 한다.
3. **작은 실루엣은 유지**(사용자가 고른 A안의 핵심). 낮은 높이에선 실루엣·슬롯 원을 줄이고(예: 실루엣 높이 clamp, 슬롯 원 30px, 이름/Lv 가로 배치) 합계 한 줄·하단 버튼과 겹치지 않게.
4. 오른쪽 목록은 최소 1줄 온전히 보이는 것을 목표(780 이상), 그 이하는 스크롤로 접근. 왼쪽 슬롯이 넘치면 왼쪽도 잘리지 않게(필요하면 왼쪽 내부 스크롤 대신 축소 우선).
5. 수정 1의 초점·이미지 대체·상세 문구는 그대로 유지.

## 검증
- `npm test`, `npm run build`.
- 리뷰어 스크립트로 412·360 × 900/860/821/820/800/780/760/740 측정 표(전투 영역 높이 = 기준 커밋과 동일한지, 목록 높이, 온전한 카드 줄, 슬롯·합계·버튼 겹침, 실루엣 표시 여부). 캔버스 CSS 크기 비율이 기준 커밋과 같은지.
- 캡처 `.codex-out/GEAR-UI-02-shots/fix2-{412x780,412x821,360x740}.png`.
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 변경·표·남은 위험.
