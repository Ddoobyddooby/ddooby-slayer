# GEAR-ART-02 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `2093d37`
- 대상(claude-1): `git diff 2093d37 -- src tests scripts` (hud.ts, style.css, balance.ts, tests/core.test.ts, 새 src/assets/gear/*.webp 10장, scripts/convert-gear.mjs). 지시서 `.codex-out/GEAR-ART-02-request.md`, 시안 메모 `.codex-out/GEAR-ART-01-image.md`, 캡처 `.codex-out/GEAR-ART-02-shots/`.
- 사용자 결정: 아이콘 A(먹선과 담채), 등급별 10형태 + 티어 CSS(숫자 + 0~3획), 이름 그림에 맞게 변경.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증 캡처·스크립트는 `.codex-out/` 아래 허용).

## 보고 요약
- gearCard를 type×rarity WebP로(카드·상세·소환 결과 공통), import.meta.glob 해시 URL + 시작 시 decode 선로딩. 티어 획 .gs. 상세 제목 위 '희귀 · 방어구'.
- gearName을 hud.ts → balance.ts로 이동(테스트 용이), GEAR_BASE_NAMES 상수. 수치 불변 주장.
- npm test 42/42, build OK. 번들 +38.4KiB.

## 중점 확인
1. balance.ts 변경이 이름 상수·순수 함수뿐이고 수치·세이브·장비 id 불변인지. gearName 사용처 누락(퀘스트·던전 결과·알림 등) 없는지.
2. 카드 배치: 티어 획·E·Lv·중복·자물쇠 겹침 없음(412·360, 긴 값), 소환 결과 긴 이름 줄바꿈 처리.
3. patchPanel 행 비교가 이미지 때문에 불필요한 재생성(깜빡임)을 일으키지 않는지, 선로딩 실패 시 안전한지.
4. 이미지 품질(WebP 변환 후 먹선 뭉개짐), alt/접근성, scripts/convert-gear.mjs가 공개 저장소 규칙(AGENTS.md)에 맞는지.

## 결과
- `.codex-out/GEAR-ART-02-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
