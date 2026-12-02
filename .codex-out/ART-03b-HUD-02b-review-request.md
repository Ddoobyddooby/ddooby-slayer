# ART-03b + HUD-02b 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `46ddcf9`. 두 작업은 파일이 겹치지 않음. 역할: 독립 리뷰, 코드 수정·커밋 금지(검증 캡처·스크립트는 `.codex-out/` 아래 허용).
- 사용자 결정: ART-03 A(절제) + 이펙트 8종, HUD-02a B(과감). 시안 메모 `.codex-out/ART-03-HUD-02-image.md`.

## 1. ART-03b (claude-2) — `git diff 46ddcf9 -- src/scenes`
- 지시서 `.codex-out/ART-03b-request.md`, 캡처 `.codex-out/ART-03b-shots/`(compare-A.png 포함).
- 요약: 팔다리 볼록 사각형(limbQuad, 끝≈⅔), 관절 원·손발 타원, 불투명 단색. BootScene.makeInk() 캔버스 아틀라스 'ink'(sweep/aura/splash/fiber/bleed), FxPool 프레임별 풀. 이펙트 8종 연결, rageAura Ellipse→ink/aura 이미지.
- 중점: 수치·타이밍·히트스톱 불변, 풀 반환 누락/누수(프레임 키별), 캐릭터 그리기 비용(프레임당 도형 수) 증가 정도, 래그돌·잔상·살기 색 규칙(몸만 검붉게) 유지, 텍스처 생성이 재시작·장소 전환 시 중복 생성되지 않는지, 살기 불꽃 가독성.
- 결과: `.codex-out/ART-03b-review.md`(첫 줄 `통과`/`지적 있음`).

## 2. HUD-02b (claude-1) — `git diff 46ddcf9 -- index.html src/style.css src/assets/hud src/ui`
- 지시서 `.codex-out/HUD-02b-request.md`, 캡처 `.codex-out/HUD-02b-shots/`(412·360 각 7장).
- 요약: #panel-frame 래퍼 + 의사 요소로 두루마리 축, 팝업 카드 축·안쪽 프레임, 낙관 버튼 모서리 먹선, 매듭·쿠나이·표창 SVG, 탭 표창, 스킬 슬롯 먹선. hud.ts 무변경.
- 중점: 레이아웃 회귀(스크롤 영역·safe-area·팝업 크기·긴 텍스트), 장식이 글자/버튼 터치 영역을 가리거나 pointer 이벤트를 막지 않는지, 360폭 가로 스크롤 없음, patchPanel·꾹 누르기·일괄 강화 동작 유지, 의사 요소 사용으로 기존 `::before/::after` 규칙과 충돌 없는지.
- 결과: `.codex-out/HUD-02b-review.md`(첫 줄 `통과`/`지적 있음`).

끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 두 결과를 함께 `orca orchestration send`로 알림.
