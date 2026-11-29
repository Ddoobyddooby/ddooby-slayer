# ART-02a 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29
- 기준 커밋: `20bb0a7`
- 리뷰 대상(claude-1): `src/scenes/BootScene.ts`, `src/scenes/BattleScene.ts`, 신규 `src/scenes/backdrop.ts`, `scripts/convert-bg.mjs`, `src/assets/bg/*.webp`(35장). 지시서 `.codex-out/ART-02a-request.md`.
- **범위 한정:** claude-2가 ART-02b(`src/scenes/stickman.ts`, `src/scenes/ragdoll.ts`, `src/style.css`)를 동시에 진행 중 — 그 파일은 제외. 사용자 미커밋 변경 `capacitor.config.ts`, `android/.../strings.xml`도 제외.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-1 보고 요약

- 코드 배경(Theme/themeFor/DUNGEON_THEMES, make* 텍스처 9종) 삭제 → `Place`/`PLACES`/`placeFor`, `bgKey`/`bgUrl`(`import.meta.glob ?url`). BootScene `preload()`에서 시작 장소 5장 로드.
- `Backdrop`: sky 이미지 + far/mid/near/ground tileSprite, 패럴랙스 0.15/0.4/0.85/1.0.
- `show(place)`: 텍스처 없으면 5장 로드 → 완료 시 한 번에 교체 → 이전 장소 `textures.remove`. 로딩 중 이전 배경 유지, 로딩 중 목적지 변경 시 받은 텍스처 폐기 후 새 목적지로. 실패 시 이전 배경 유지, 재시도 없음.
- 적 종류별 고정 색(삿갓 0x403331, 복면 0x223b40, 투구 0x312f47, 오니 0x492e3d), 영웅 0x182236. 날림 효과 장소별 색·알파·블렌드, groundLine 삭제.
- PNG 10.44MB → WebP 1.89MB, dist 3.4MB. 7곳 전환 후 bg 텍스처 항상 5장. npm test 32/32, build 성공. 실기기 미실행.

## 중점 확인

1. **로더 경합:** 장소가 빠르게 연속 전환될 때(보스 처치 → 다음 챕터, 던전 입장/종료, 사망 후 복귀가 겹칠 때) 텍스처가 해제된 뒤 tileSprite가 그 키를 참조하는 경로, 같은 키 중복 로드, 로더 이벤트 리스너 누수, 이미 진행 중인 `load` 큐와 충돌.
2. **해제 안전성:** `textures.remove` 시점에 해당 텍스처를 쓰는 게임 오브젝트가 남아 있지 않은지(sky 이미지, 4 tileSprite). WebGL 텍스처 실제 해제 여부.
3. **빌드 경로:** `import.meta.glob ?url` 결과가 Vite 빌드·Capacitor(https://localhost) 환경에서 올바른 URL인지, 35장 모두 dist에 포함되는지.
4. **회귀:** 삭제한 텍스처 키를 다른 코드가 아직 참조하지 않는지(`grep`), 날림 효과·스킬 연출·던전 테마 전환, 전투 수치·보상 불변.
5. **스크립트:** `scripts/convert-bg.mjs`가 외부 입력을 셸 명령에 그대로 넣지 않는지 등 기본 안전성.

## 결과

- `.codex-out/ART-02a-review.md` — 첫 줄 `통과` 또는 `지적 있음`, 지적마다 심각도·파일:줄·근거·수정 제안. 검증 명령 실행 여부 명시.
- 끝나면 claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 알림.
