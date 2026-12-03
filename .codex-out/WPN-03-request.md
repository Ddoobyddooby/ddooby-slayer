# WPN-03 요청 · 장착 무기 계열별 주인공 외형·모션 (claude-2)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `19cd997`
- 사용자 결정(2026-12-03): 무기 3계열(검·봉·클로), **장착한 무기에 따라 주인공 외형과 기본 공격 모션이 바뀌어 전투에 반영**. 1단계 **능력치·타이밍 동일**. 시안 `assets/concept-src/WPN-01/hero-motion-sheet.png`, 설명 `.codex-out/WPN-01-image.md`의 "전투 외형과 모션"·"Phaser 적용 후보"(꼭 읽기).
- 병행: claude-1이 코어·UI(WPN-02). 계약 API(claude-1이 만들고 알림 예정): `src/core/state.ts`의 `type WeaponFamily = 'sword'|'staff'|'claw'`, `equippedWeaponFamily(s: GameState): WeaponFamily`(장착 없으면 'sword'). 알림 전에는 같은 시그니처의 임시 로컬 함수로 작업하고, 알림 후 import로 교체.
- 먼저 읽을 것: `CLAUDE.md`, `src/scenes/stickman.ts`(`WeaponKind`, `weaponLen`, `HERO_SWINGS` :92, `HEAVY_MOVES`, draw), `src/scenes/BattleScene.ts`(:208 hero style, :950 스윙 선택, 스킬 :1148·:1209·:1243), ART-03b 잉크 이펙트(`FxPool`, `tinted`).

## 담당 파일
- 수정 가능: `src/scenes/stickman.ts`, `src/scenes/BattleScene.ts`, 필요 시 `src/scenes/BootScene.ts`(잉크 텍스처)
- 건드리지 말 것: `src/core/*`, `src/ui/*`, `src/style.css`, `tests/*`, 문서, `assets/`

## 할 일
1. `WeaponKind`에 `staff`, `claw` 추가(드로잉: 봉 = 양손 긴 자루 앞 ~60/뒤 ~44, 전설(rarity 4)은 끝에 반달 날; 클로 = 양 손목에 짧은 3갈래 16~20). 검은 현행 `sword`.
2. 계열별 기본 공격 포즈 세트: 검 = 현행 `HERO_SWINGS`, 봉 = 넓게 쓸기 → 몸 앞 회전 → 두 손 찌르기 밀기, 클로 = 앞손 할퀴기 → 뒷손 교차 → 양손 교차 마감. 대기 자세도 계열별. **타격 시점·간격·피해·사거리·대상 수는 동일**(포즈만 교체, 키프레임 시간 배열 같게).
3. 휘두름 궤적·잉크 이펙트 계열 차이: 검 청회색 한 획(현행), 봉 옅은 청록 넓은 이중 호, 클로 적갈색 평행 세 줄. 기존 풀·텍스처 재사용 우선, 새 텍스처는 최소.
4. 무기 등급 색: 장착 무기 등급색을 무기 재질 색조로 약하게(선택; 필요하면 rarity도 계약에 추가 요청).
5. 장착 변경은 **다음 기본 공격 시작 시** 반영, 진행 중 연타는 시작 때 계열 유지. 스킬(수리검·그림자 난무·일섬·살기)과 묵직한 기술은 계열 무관 현행 유지하되 무기 그림만 장착 계열로(어색하면 보고).
6. 성능: 프레임당 추가 할당 없음, 기존 ART-03b 수준 유지.

## 수용 기준
- `npm test`, `npm run build`. 브라우저 캡처 `.codex-out/WPN-03-shots/`: 계열별 대기·연타 1·2·마무리(멈춘 프레임), 전투 중 장착 변경 전후.
- 전투 수치·타이밍 불변(가능하면 타격 시점 로그 비교).

## 금지
- 커밋·push 금지. 범위 밖 리팩터링 금지.

## 결과 보고
claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 orca: 변경 값·포즈 목록, 캡처, 검증, 남은 위험.
