# WPN-02 요청 · 무기 3계열 코어·세이브·장비 UI (claude-1)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `19cd997`
- 사용자 결정(2026-12-03): WPN-01 **재구성안**(검·봉·클로 × 등급 5, 이름 아래 표), 보유 효과 **계열 무관 그대로 합산**, 1단계 능력치 동일. 시안·구현 메모 `.codex-out/WPN-01-image.md`(꼭 읽기), 아이콘 원본 `assets/concept-src/WPN-01/icons/{sword,staff,claw}-r0~r4.png`, UI 목업 `assets/concept-src/WPN-01/gear-family-412.png`.
- 병행: claude-2가 `src/scenes/*`에서 주인공 외형·모션(WPN-03)을 한다. **아래 계약 API를 먼저 만들어** claude-2가 쓸 수 있게(완료 즉시 claude-2 term_9e9955f8-96e1-4f2b-a3de-e65baa3ba16f에 orca로 "계약 API 준비됨" 알림).

| 등급 | 검(sword) | 봉(staff) | 클로(claw) |
|---|---|---|---|
| 0 일반 | 먹철 단검 | 참나무 봉 | 삼베 철조 |
| 1 고급 | 대나무 닌자도 | 청죽봉 | 청죽 손갈퀴 |
| 2 희귀 | 물결 카타나 | 파문 철봉 | 파문 강철조 |
| 3 영웅 | 자운 쌍검 | 자운 철장 | 자운 쌍조 |
| 4 전설 | 월백 태도 | 금월 나기나타 | 금월 용조 |

## 계약 API (claude-2와 공유, 이름 고정)
- `src/core/state.ts`: `export type WeaponFamily = 'sword' | 'staff' | 'claw'`, `export const WEAPON_FAMILIES: readonly WeaponFamily[]`.
- `export function equippedWeaponFamily(s: GameState): WeaponFamily` — 장착 무기의 계열, 없으면 `'sword'`.

## 담당 파일
- 수정 가능: `src/core/*`(state·actions·balance·formulas), `src/ui/hud.ts`, `src/style.css`, `tests/*`, `scripts/convert-gear.mjs`, `src/assets/gear/*`
- 건드리지 말 것: `src/scenes/*`(claude-2), 문서, `assets/`

## 할 일
1. **키·이름:** 무기 id `weapon:<family>:<rarity>:<tier>`, 방어구는 기존 `armor:<rarity>:<tier>` 유지. `GearKey`에 무기 계열. `GEAR_BASE_NAMES`를 계열별로, `gearName` 갱신. 수치(`gearEffect`)는 계열 무관 동일.
2. **세이브 이관(`deserialize`/`sanitizeGear`):** 구형 `weapon:r:t` → r0~r3은 `weapon:sword:r:t`, r4는 `weapon:staff:4:t`. level·copies·locked 그대로, `equipped.weapon`도 변환. 신·구 키가 섞여 충돌하면 규칙(예: 레벨 높은 쪽, copies 합산은 하지 않음 등)을 정하고 주석. 두 번 로드해도 결과 같음(멱등). 잘못된 계열은 버림.
3. **소환:** 무기 뽑기에서 계열을 균등 무작위(등급 확률은 그대로). 결정적 rng 사용.
4. **최고 장착/자동 장착:** 같은 효과면 현재 장착 계열을 유지(불필요한 외형 바뀜 방지).
5. **아이콘:** 15종 WebP 변환(`convert-gear.mjs` 확장, 기존 옵션), 파일명 `weapon-<family>-r<n>.webp`. 사용하지 않게 된 구 무기 WebP 정리.
6. **UI:** 목업대로 무기 라디오 선택 시 아래 한 줄 칩 **전체/검/봉/클로**(세션 유지, 기본 전체, 방어구에선 숨김). 카드 좌상단 티어 옆 계열명, 상세 등급 줄 "희귀 · 검". aria-label에 계열 포함. GEAR-UI-02 동작(초점·스크롤·patchPanel·이미지 대체·container query) 회귀 없게. 360px 칩 터치 영역 확인.

## 수용 기준
- 테스트: 이관(각 등급·장착·잠금·멱등·충돌), 이름 15종, 소환 계열 분포(결정적), 최고 장착 동률 시 계열 유지, `equippedWeaponFamily`.
- `npm test`, `npm run build`. 캡처 `.codex-out/WPN-02-shots/`: 412·360 무기 전체/봉/클로 필터, 상세, 10회 소환.

## 금지
- 커밋·push 금지. 수치 변경 금지.

## 결과 보고
claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 orca: 변경 파일, API, 이관 규칙, 테스트 목록, 캡처, 남은 위험.
