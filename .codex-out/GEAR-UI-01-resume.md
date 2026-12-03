# GEAR-UI-01 재개 요청 (codex-design)

사용량 한도로 작업이 중단됐다. 지시서 `.codex-out/GEAR-UI-01-request.md` 그대로 이어서 진행해 달라.
- 중단 직전 작업 폴더 `/private/tmp/slayer-gear-ui.4gN27H/`(render.cjs·body.cjs, 7 PNG 생성 단계)가 남아 있으면 이어서 쓰고, 없으면 처음부터.
- 마지막 오류: `upper HUD mismatch A-armor-412.png max 28` — 상단 HUD 픽셀 일치 검사가 엄격해 실패. 패널 위쪽 전투 화면은 캡처 그대로면 되므로 작은 차이(압축·안티앨리어싱)는 허용 범위로 두거나 검사 영역을 패널 경계 위로 한정해도 된다.
- 산출물: `assets/concept-src/GEAR-UI-01/`(A·B, 무기/방어구 412, 360), `.codex-out/GEAR-UI-01-image.md`. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
