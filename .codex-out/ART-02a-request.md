# ART-02a 요청 · 수묵 배경 레이어 연결 (claude-1)

- 요청자: claude-main · 2026-11-29
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`, 기준 커밋 `20bb0a7`
- 작업 폴더에 사용자의 미커밋 변경(`capacitor.config.ts`, `android/.../strings.xml` 앱 이름)이 있다. **건드리지 말 것.**
- 동시 진행: claude-2가 ART-02b(`src/scenes/stickman.ts`, `src/scenes/ragdoll.ts`, `src/style.css`)를 작업한다.
- 먼저 읽을 것: `CLAUDE.md`, `docs/DESIGN.md`, `.codex-out/ART-01b-image.md`(레이어 좌표·검증), 미리보기 `assets/concept-src/ART-01b/<place>-preview.png`

## 담당 파일

- 수정 가능: `src/scenes/BootScene.ts`, `src/scenes/BattleScene.ts`, 새 폴더 `src/assets/bg/`, 필요하면 새 파일 `src/scenes/backdrop.ts`, 변환 스크립트 `scripts/convert-bg.mjs`(필요 시 `package.json` devDependency 추가 가능 — 추가했다면 보고)
- 건드리지 말 것: `src/scenes/stickman.ts`, `src/scenes/ragdoll.ts`, `src/ui/*`, `src/style.css`, `index.html`, `src/core/*`, `assets/concept-src/`(읽기만), 문서

## 할 일

1. **레이어 연결:** 지금 코드로 그리는 배경(`BattleScene.ts:170-176` 하늘·orb·hills2·hills·mid·near·ground, `applyPalette` `:258~`, 스크롤 `:1240-1244`, `BootScene.ts`의 makeHills/makeGround/makeOrb/makeTown/makeCastle/makeShrine/makeBamboo/makeSakura/makePine)를 ART-01b 이미지 레이어로 바꾼다.
   - 좌표(`.codex-out/ART-01b-image.md` 기준표): sky 720×600 y=0 고정 / far 1440×300 y=200 / mid 1440×300 y=200 / near 1440×420 y=80 / ground 480×100 y=500. far·mid·near·ground는 가로 반복 tileSprite.
   - 패럴랙스 배율(제안): far 0.15, mid 0.4, near 0.85, ground 1.0. 카메라 줌(`BASE_ZOOM` 1.12) 상태에서 화면 가장자리에 빈틈이 없는지 확인.
   - 장소 키: 챕터 1~5 = bamboo, sakura, castle, shrine, snow(이후 반복), 던전 gold, gem. 기존 `Theme`/`themeFor`/`DUNGEON_THEMES` 구조를 정리해 장소 키 + 날림 효과 설정 정도만 남긴다. 쓰지 않게 된 코드 텍스처 생성 함수는 삭제.
2. **용량:** 게임용 35장(preview 제외)을 WebP(손실, 알파 유지, 품질 80 내외)로 변환해 `src/assets/bg/<place>-<layer>.webp`에 둔다. 도구는 `cwebp`가 있으면 그것, 없으면 `sharp` 등. 변환 전후 총용량을 보고. 목표 합계 4MB 이하.
3. **메모리:** 7곳 전부를 한 번에 올리지 말 것(1440×420 RGBA 한 장이 GPU 약 2.4MB). **현재 장소의 5장만** 올리고, 장소가 바뀌면 새 5장을 런타임 로드(`this.load.image(...)` + `this.load.start()` 완료 후 교체)한 뒤 이전 장소 텍스처를 `textures.remove`로 해제. 로딩 중에는 이전 배경을 유지해 깜빡임이 없게. 시작 장소는 BootScene에서 미리 로드.
4. **적 색상:** 지금은 챕터 테마의 `mob` 색 하나를 쓴다(`spawnEnemy` `:529~`). 캐릭터 시트(`assets/concept-src/ART-01/chars-enemy-sheet.png`)처럼 **종류별 고정 색**으로 바꾼다: 삿갓 창병(황토 갈색), 복면 쿠나이 닌자(청록), 투구 사무라이(남보라), 오니 보스(적갈색). 시트에서 색을 뽑아 상수로. 영웅 몸 색 `HERO_COLOR`(`:34`)도 시트의 짙은 남색으로.
5. **날림 효과·잔여물:** 날리는 효과(잎·꽃잎·불티·반딧불·눈)는 유지하되 수묵 톤에 맞게 색·투명도를 조정. 지면선(`groundLine`) 등 새 배경과 어울리지 않는 코드 장식은 정리.

## 수용 기준

- 7곳 모두 브라우저에서 정상 표시, 스크롤 이음새 없음. 장소별 캡처 7장(스테이지 1·11·21·31·41 + 던전 2) 경로를 보고. (`window.ddooby.store.state.stage` 변경 + `applyPalette()` 호출 등으로 전환)
- 장소 7곳을 차례로 전환한 뒤 `this.textures` 안의 배경 텍스처가 현재 장소 5장뿐인지 확인해 보고.
- 장소 전환 시 깜빡임·빈 화면 없음.
- 전투 수치·보상·연출 타이밍 변화 없음. `npm test` 32/32, `npm run build` 성공, 빌드 산출물 크기(dist) 보고.
- 실기기: 폰이 연결돼 있고 화면이 켜져 있으면 `npm run android` 후 8초 프레임 측정(방법은 `.codex-out/PERF-01-request.md`). 아니면 "미실행".

## 금지

- 커밋·push 금지. 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 파일, 변환 전후 용량, 로딩·해제 방식, 적 색상값, 캡처 경로, 검증 결과, 남은 위험.
