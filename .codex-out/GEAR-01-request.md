# GEAR-01 요청 · 장비 일괄 강화 + 잠금 (claude-1)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `97725a6`
- 사용자 요청: "장비를 일일이 강화하는 게 귀찮다. 한 번에 강화 가능한 장비는 알아서 강화하고, 강화에 쓰이면 안 되는 장비는 Lock을 걸어 제외하고 싶다."
- 현재 규칙(유지): 장비 강화는 **같은 장비의 중복분(copies)**을 소모한다(`gearLevelUpCost(level) = level`, 최대 `GEAR.maxLevel`). 다른 장비를 재료로 쓰지 않는다.
- 먼저 읽을 것: `CLAUDE.md`, `src/core/actions.ts:85-123`, `src/core/state.ts:12`, `src/ui/hud.ts` `renderGear`(:397), `onPanelClick`, `showGearDetail`(:600), `onModalClick`, `docs/DESIGN.md`(HUD B 스타일)

## 담당 파일

- 수정 가능: `src/core/actions.ts`, `src/core/state.ts`, `src/ui/hud.ts`, `src/style.css`, `index.html`(필요 시 아이콘 심볼만), `tests/*`
- 건드리지 말 것: `src/scenes/*`, `src/core/balance.ts`(수치 변경 없음), 문서, `assets/`

## 할 일

### 코어 (엔진 비의존, 테스트 포함)

1. `OwnedGear`에 `locked?: boolean`. 구버전 세이브는 잠금 없음(`deserialize` 기본값 병합 확인).
2. `toggleGearLock(s, id): boolean` — 보유 장비만, 새 잠금 상태 반환.
3. `upgradeAllGear(s): { items: number; levels: number }` — **잠기지 않은** 모든 보유 장비를 copies가 허락하는 데까지 반복 레벨업(최대 레벨까지). 결과(강화된 장비 수, 오른 레벨 합) 반환. 순서는 결정적이어야 함(예: 등급·티어 높은 것부터 — 이유 주석).
4. `canUpgradeAnyGear(s): boolean` — 버튼 활성화용.
5. 장착 변경은 하지 않는다(사용자는 "최고 장착"을 따로 누른다).

### UI (HUD B 스타일 유지)

6. 장비 탭 상단 `최고 장착` 옆에 **`일괄 강화`** 버튼. 가능한 게 없으면 비활성(`off`). 누르면 결과를 짧게 보여줌(작은 토스트 또는 버튼 옆 텍스트, 예: "장비 3개 · +7레벨"). 가능하면 기존 팝업 대신 가벼운 표시.
7. 장비 상세 팝업에 **잠금 토글**(🔒/🔓 대신 기존 SVG 심볼 스타일과 맞는 아이콘 + "잠금"/"잠금 해제" 글자). 잠긴 장비 카드에 작은 자물쇠 표시. 상세 팝업의 개별 `강화` 버튼은 잠금과 무관하게 그대로 동작.
8. `patchPanel` 줄 단위 비교, 이벤트 위임(`data-action`) 구조 유지.

## 수용 기준

- 테스트: 잠금 제외, 최대 레벨 상한, copies 정확히 차감, 여러 레벨 연속 상승, 아무것도 없을 때 0 반환, 구버전 세이브 로드, 잠금 토글 왕복.
- 브라우저 캡처(412×860): 일괄 강화 전/후 장비 탭, 잠금 토글이 있는 상세 팝업, 잠긴 카드 표시. `.codex-out/GEAR-01-shots/`.
- `npm test`, `npm run build` 성공. 기존 장비 소환·상세·장착·최고 장착 회귀 없음.

## 금지

- 커밋·push 금지. 수치 변경 금지.

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 파일, API 시그니처, 강화 순서 규칙, 테스트 목록, 캡처 경로, 남은 위험.
