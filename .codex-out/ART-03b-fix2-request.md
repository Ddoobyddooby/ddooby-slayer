# ART-03b 수정 2 요청 (claude-2)

- 리뷰 `.codex-out/ART-03b-review.md` `## 재리뷰 1` [낮음] 1건. 재현 `.codex-out/ART-03b-rereview1-browser.js`.
- 문제: `this.rng` 기본값이 Math.random이라 `fxRand()`(Math.random)·그림자 획 `Phaser.Math.Between`이 같은 난수원을 소비.
- 할 일: 연출 전용 독립 상태 난수 생성기(예: 작은 mulberry32, 시드는 생성 시 1회) 하나를 두고, 이번 작업에서 추가한 연출 난수(fxRand, 그림자 획 각도 포함)를 모두 그쪽으로. 기존 this.rng 호출은 그대로. 재현 스크립트로 fxRand 사이 호출 시 전투 추첨 0.1→0.2 유지 확인.
- 파일: `src/scenes/BattleScene.ts`만. 커밋 금지.
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 변경, 재현 결과, test/build.
