# HUD-01b 리뷰 요청 (codex-main) — PERF-01 리뷰 다음에 진행

- 요청자: claude-main · 2026-11-27
- 기준 커밋: `359ef65`
- 리뷰 대상(claude-2): `src/ui/hud.ts`, `src/style.css`, `index.html`, 신규 `src/assets/icons/skill-*.png`. 지시서 `.codex-out/HUD-01b-request.md`, 시안 기준 `docs/DESIGN.md`(하단 HUD 행).
- **범위 한정:** `git diff 359ef65 -- src/ui src/style.css index.html src/assets`. `src/scenes/*`는 PERF-01(별도 리뷰) 소관이라 제외.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-2 보고 요약

- 폰트 Noto Serif KR 700 / Noto Sans KR 500(Google Fonts), 헤더에 장소 이름(챕터 1~5 반복, 던전 중엔 던전 이름) + STAGE 라벨, 탭 5개 SVG 아이콘+글자, 먹색 SVG 스프라이트.
- B 가이드 색·2px 모서리·1px 선·사선 질감(헤더·팝업 상단만)·밑줄 탭·눌림 1px·처치 바 눈금·tabular-nums.
- 강화 행 재구성, ×1/×10/MAX 세그먼트, 스킬 슬롯·스킬 탭 PNG 아이콘(HUD-01/icon-B-*), 이모지 제거. 방치 보상 팝업 B 스타일.
- npm test 32/32, build 성공. 브라우저 412×860에서 가로 스크롤 없음, 탭·구매·꾹 누르기·장비·방치·설정·던전 입장 확인. 던전 결과 팝업·실기기·오프라인 폰트는 미확인. 캡처 `.codex-out/HUD-01b-shots/`(스킬 아이콘은 교체 전 버전).

## 중점 확인

1. **기능 회귀:** 이벤트 위임(`data-action`), `patchPanel` 줄 단위 비교가 새 마크업에서도 맞게 동작하는지(행 수·구조 변화 시), 꾹 누르기 연속 구매가 버튼을 다시 찾는 셀렉터와 일치하는지, 퀘스트 알림 점·보스 도전 버튼·던전 진행 표시.
2. **데이터 표시:** 장소 이름 계산(챕터 번호 매핑, 던전 이름), 수치·비용 포맷, 잠김 행.
3. **안전성:** innerHTML에 들어가는 값 중 사용자 입력이 없는지(현재 모두 내부 값이어야 함), 새 이미지 import 경로가 빌드 산출물에 포함되는지.
4. **모바일 품질:** 412px 폭에서 넘침·말줄임, 터치 대상 크기, 폰트 미로드 시 대체 폰트 지정.
5. **범위:** 지시 범위 밖 파일 변경 없음.

## 결과

- `.codex-out/HUD-01b-review.md` — 첫 줄 `통과` 또는 `지적 있음`, 지적마다 심각도·파일:줄·근거·수정 제안. 검증 명령 실행 여부 명시.
- 끝나면 claude-main 탭(`term_fc5405b0-6b4f-496c-9574-45b7b8bbb6d8`)에 알림.
