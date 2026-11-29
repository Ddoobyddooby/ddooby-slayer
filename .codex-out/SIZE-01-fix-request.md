# SIZE-01-fix 요청 (claude-2) — 리뷰 지적 1건

- 근거: `.codex-out/SIZE-01-review.md` [중간] — `ENGAGE_GAP` 104→90 변경으로 실제 사거리(`inReach` = ENGAGE_GAP + DASH_REACH)가 274→260으로 줄어 265px 적이 연속 베기 대상에서 빠짐. 돌진 거리 증가로 가벼운 타격 피해 시점 40→85ms 사례.
- claude-main 판단:
  1. **사거리는 원래대로 유지:** 실제 사거리를 기존과 같게(예: `DASH_REACH` 170 → 184, 보스·일반 공통). `inReach`를 쓰는 곳(자동 공격 시작, 연속 베기 대상 선정, 스킬 시전 조건, 월드 스크롤 정지)이 기준 커밋과 같은 거리에서 동작해야 함.
  2. **피해 시점 변화는 의도된 연출 변화로 수용:** 영웅이 작아져 돌진 거리가 늘어난 결과. 단, 공격 간격 압축(`heroAttack`의 k) 아래에서 한 공격의 연타가 다음 공격 전에 모두 들어가는지만 확인해 보고(공속 1·2·3 정도에서 마지막 피해 시점 < 공격 간격).
- 담당: `src/scenes/BattleScene.ts`만. 커밋·push 금지.
- 검증: `npm test`, `npm run build`, 리뷰의 재현 조건(265px 반대편 적)이 다시 대상에 포함되는지 보고.
- 결과: claude-main 탭(`orca terminal list`에서 `claude-main` handle)에 보고.
