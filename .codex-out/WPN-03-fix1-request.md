# WPN-03 수정 1 (claude-2)

- 리뷰 `.codex-out/WPN-02-03-review.md` (지적 있음) 중 WPN-03 항목 2·5와 API 의견. 재현 `.codex-out/WPN-02-03-review-core.cjs`, `-browser.js`.
- 담당 파일: `src/scenes/stickman.ts`, `src/scenes/BattleScene.ts`. 그 외 금지. 커밋·push 금지.

## 고칠 것
1. **[중간] 연타 중 스킬 시전이 진행 중 연타의 계열을 바꿈.** 검으로 1타 후 봉 장착 → 수리검 시전 시, 같은 시퀀스의 다음 일반 타격·강타가 봉으로 실행됨. 연타의 계열·등급은 그 공격 시퀀스 객체와 함께 저장하고, 스킬의 무기 그림 처리와 분리(스킬 종료 후 진행 중 연타가 있으면 그 시퀀스의 계열 외형으로 복귀). 테스트 가능한 재현 경로로 확인.
2. **[낮음] 금월 나기나타 끝을 시안처럼 곡선 반달 날로.** 현재 삼각 2개. `assets/concept-src/WPN-01/icons/staff-r4.png`, `hero-motion-sheet.png` 참고. 할당 없이.
3. **[API]** 장착 등급을 id `.split(':')`로 구하지 말고 core 파서 사용: `src/core/state.ts`의 `tryParseGearId`, 또는 claude-1이 추가할 `equippedWeaponRarity`(알림 오면 그것). 공격 시작마다 이중 파싱 줄이기.
4. 계열별 획 옵션·오프셋 배열을 타격마다 만들지 말고 상수로(프레임당 할당 축소).

## 검증
- `npm test`, `npm run build`. 시나리오 캡처 `.codex-out/WPN-03-shots/fix1-*.png`(검 연타 중 봉 장착+수리검 → 연타는 검 유지, 다음 시퀀스부터 봉; 전설 봉 반달 날 클로즈업).
- 보고: claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92).
