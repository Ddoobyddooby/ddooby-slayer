# ACT-A6 수정 1 (claude-2)

- 리뷰 `.codex-out/ACT-A6-review.md` 지적 1(중간)만 반영한다.
- 마무리 분기에서 정지 간격(reach)을 54px로 통일한 부분을 되돌린다. 영웅 루트의 목적지·`dashMs`·`speedLines`(rng 소비)·대시 조건은 기존 `move`(HEAVY_ORDER에서 뽑은 동작)로 결정한다.
- 무기별 연출(포즈·무기 궤적·스탬프·HitFx)은 그대로 둔다. jump 동작의 점프 트윈 등 `move`에 묶인 몸 이동도 기존과 같게 할지, 마무리 포즈와 어긋나면 어떻게 했는지 보고.
- 수용: 마무리 분기와 기존 분기에서 영웅 x 궤적·타격 전 rng 소비 횟수가 같다(리뷰 재현 조건: 영웅 x=374, 대상 x=428, heavyIdx=1). 기존 검증 스크립트 재실행, `npm test`·`npx tsc --noEmit`·`npm run build`.
- 커밋 금지. 결과는 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 orca orchestration send.
