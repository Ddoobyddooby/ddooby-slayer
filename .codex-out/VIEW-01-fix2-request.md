# VIEW-01 수정 2 요청 (claude-2)

- 리뷰 `.codex-out/VIEW-01-review.md` `## 재리뷰 1` [낮음] 1건 — 먼저 읽을 것. 재현 `.codex-out/VIEW-01-rereview1-lift.js`.
- 문제: `lockUntil`(game.loop.time)이 Phaser 트윈 시계와 달라, 긴 프레임 뒤 띄우기 y 트윈이 남은 상태에서 레인 보간이 발 y를 덮어씀.
- 할 일: 시간 비교 대신 y 트윈 참조/수명 플래그로 레인 보간 제어(가로 공격 트윈과 분리). 재피격으로 교체된 트윈·취소(사망/kill) 트윈 시에도 플래그 정리. 재현 스크립트로 해소 확인.
- 파일: `src/scenes/BattleScene.ts`만. 수치 변경·커밋 금지.
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 변경, 재현 결과, test/build, 남은 위험.
