# HUD-01b 요청 · 하단 HUD 수묵(B) 테마 구현 (claude-2)

- 요청자: claude-main · 2026-11-27
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`
- 먼저 읽을 것: `CLAUDE.md`(작업 흐름·지시서 규칙), `docs/DESIGN.md`(선택된 시안·색상값), `.codex-out/HUD-01-image.md`(디자이너 구현 메모)
- 시안: `assets/concept-src/HUD-01/upgrade-B.png`(목표 화면), `style-guide-AB.png`의 **B 쪽**(색·버튼 상태·카드·탭·서체), `idle-reward-A.png`(팝업 구성 — 색은 B 가이드로)
- 스킬 아이콘: `assets/concept-src/ART-01/icon-shuriken.png`, `icon-shadow.png`, `icon-flash.png`, `icon-aura.png` (순서: 수리검 난무 slash · 그림자 난무 whirl · 일섬 thunder · 살기 rage)

## 담당 파일

- 수정 가능: `src/ui/hud.ts`, `src/style.css`, `index.html`, 아이콘을 앱에 넣기 위한 새 폴더(예: `src/assets/icons/`로 복사해 Vite import)
- 건드리지 말 것: `src/scenes/*`(다른 탭 작업 중), `src/core/*`, `src/game/*`, 문서, `assets/concept-src/`(원본은 읽기만)

## 할 일

1. 상단 바·스테이지 영역·탭·패널·버튼·진행 바·팝업(방치 보상, 던전 결과, 장비 상세, 설정)을 B 가이드대로 바꾼다.
   - 색: 바탕 #ECE4D3, 카드 #F6F0E3, 선 #B8AD95, 본문 #29272C, 보조 #645D56, 강조 #963D38, 눌림 #71332F, 불가 #D9D1C0(글자색은 가이드 참고)
   - 카드 모서리 2px, 1px 실선, 그림자 최소. 선택 탭 적갈색 밑줄. 눌림은 색 변경 + 1px 아래 이동.
   - 서체: 장 제목(스테이지 이름 등) Noto Serif KR 700, 본문 Noto Sans KR 500 (Google Fonts, 기존 Jua 로드 방식과 같게). 숫자는 고정폭 숫자(`font-variant-numeric: tabular-nums`).
   - 한지 결: 헤더 등 넓은 면에만 1px 반복 사선(`repeating-linear-gradient`), 글자 뒤는 단색.
2. 시안처럼 상단에 **스테이지 장소 이름**(예: "벚꽃 마을")을 큰 명조로, 그 위에 작은 "STAGE 2-1". 장소 이름은 챕터 번호로 정한다 — 1 대나무 숲, 2 벚꽃 마을, 3 석양 성곽, 4 달밤 신사, 5 설산, 이후 반복(`stageInfo(stage).chapter`). 던전 중이면 던전 이름.
3. 탭 5개는 아이콘 + 글자(강화·스킬·장비·퀘스트·던전), 퀘스트 알림 점 유지.
4. 강화 행: 아이콘 칸 · 이름 + Lv · 수치(오른쪽 정렬) · 구매 버튼("+1 / 🪙 비용" 2줄). 구매 모드 ×1/×10/MAX 세그먼트.
5. 스킬 슬롯 4칸(전투 영역 오른쪽 아래)과 스킬 탭 아이콘을 이모지 → PNG 아이콘으로. 쿨다운 표시(아래서 차오르는 막)와 잠김 상태 유지.
6. 기존 동작은 그대로: 줄 단위 패치(`patchPanel`), 꾹 누르기 연속 구매, 이벤트 위임, 팝업 동작, 퀘스트·던전 탭 기능.

## 수용 기준

- 412×860 세로 화면에서 시안과 같은 구성·색. 글자 잘림·가로 스크롤 없음.
- 기존 HUD 기능 회귀 없음: 구매(탭·꾹 누르기), 탭 전환, 퀘스트 받기, 던전 입장, 방치 보상 받기, 설정 열기.
- `npm test` 32/32 통과, `npm run build` 성공. 브라우저에서 확인한 화면 캡처 경로를 보고에 포함(`npm run dev`, 캡처는 scratch 경로나 `.codex-out/HUD-01b-shots/`).

## 금지

- 커밋·push 금지(claude-main이 리뷰 후 처리). 전투 캔버스·게임 로직 변경 금지.

## 결과 보고

claude-main 탭(`term_fc5405b0-6b4f-496c-9574-45b7b8bbb6d8`)에 `orca orchestration send`로: 변경 파일 요약, 시안과 다른 점과 이유, 실행한 검증과 결과, 캡처 경로, 남은 위험.
