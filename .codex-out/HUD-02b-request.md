# HUD-02b 요청 · HUD 닌자 소품 B 구현 (claude-1)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `46ddcf9`
- 사용자 결정: HUD-02a **B 과감**. 시안 `assets/concept-src/HUD-02/upgrade-B.png`, `upgrade-B-360.png`, `idle-reward-B.png`, `idle-reward-B-360.png`, `equipment-frames-AB.png`(B 쪽). 구현 메모 `.codex-out/ART-03-HUD-02-image.md`(HUD-02a 절) — 먼저 읽을 것. 그리고 `CLAUDE.md`, `docs/DESIGN.md`(HUD B 색·서체).

## 담당 파일
- 수정 가능: `src/ui/hud.ts`, `src/style.css`, `index.html`, 새 폴더 `src/assets/hud/`(SVG/PNG 소품)
- 건드리지 말 것: `src/scenes/*`(claude-2 ART-03b 작업 중), `src/core/*`, 문서, `assets/concept-src/`(읽기만)

## 할 일
1. 두루마리 패널: 상하 축(진한 마개 + 얇은 금빛 반사) — 강화/스킬/장비/퀘스트/던전 패널과 팝업(방치 보상·던전 결과·장비 상세·설정)에 공통 적용.
2. 낙관 버튼: 구매·받기·보스 도전 등 주요 버튼에 안쪽 선 + 모서리 먹선.
3. 장식: 패널 상단 매듭·쿠나이, 진행바 끝 표창, 선택 탭 표창 아이콘, 스킬 슬롯 모서리 먹선, 팝업 안쪽 프레임 한 겹. 장식은 숫자·글자를 가리지 않게 가장자리에만.
4. 색·서체 체계 유지(B 가이드). CSS 우선, 필요한 소품만 작은 SVG(권장) 또는 2배 PNG.
5. 기존 동작 그대로: `patchPanel` 줄 단위 패치, 이벤트 위임, 꾹 누르기, 일괄 강화·잠금, 팝업 동작. 매 렌더마다 장식 DOM을 다시 만들지 않게(정적 장식은 고정 요소/의사 요소로).

## 수용 기준
- 412×860·360×860 캡처: 강화 탭, 장비 탭(+상세 팝업), 방치 보상 팝업, 퀘스트·던전 탭. 글자 잘림·가로 스크롤 없음. `.codex-out/HUD-02b-shots/`
- `npm test`, `npm run build` 성공. 기존 HUD 기능 회귀 없음.

## 금지
- 커밋·push 금지. 전투 캔버스·게임 로직·수치 변경 금지.

## 보고
claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`: 변경 파일, 시안과 다른 점·이유, 캡처 경로, 검증, 남은 위험.
