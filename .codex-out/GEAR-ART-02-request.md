# GEAR-ART-02 요청 · 장비 채색 아이콘 A + 장비 이름 변경 (claude-1)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `2093d37`
- 사용자 결정: 시안 **A 먹선과 담채**, 등급별 10형태 + 티어는 CSS 표시(숫자 + 0~3획). 장비 이름도 그림에 맞게 변경.
- 먼저 읽을 것: `CLAUDE.md`, `.codex-out/GEAR-ART-01-image.md`(등급·티어 규칙, 구현 메모, 카드 배치), 목업 `assets/concept-src/GEAR-ART-01/gear-A-412.png`, `detail-A-412.png`, `gear-AB-360.png`(왼쪽 A), `cards-64-and-tiers.png`. 원본 아이콘 `assets/concept-src/GEAR-ART-01/icons-A/{weapon,armor}-r0~r4.png`(192×192 투명).

## 담당 파일
- 수정 가능: `src/ui/hud.ts`, `src/style.css`, `index.html`(필요 시), 새 폴더 `src/assets/gear/`(아이콘 복사·필요 시 WebP 변환, 품질 확인), `src/core/balance.ts`(**이름 상수 추가만**, 수치 변경 금지), `tests/*`
- 건드리지 말 것: `src/scenes/*`, 세이브 구조·장비 id 형식, 문서, `assets/concept-src/`(읽기만)

## 할 일
1. 장비 카드(`gearCard`)·상세 팝업·소환 결과에서 `i-sword2`/`i-armor` 심볼 대신 `type × rarity` 아이콘 이미지. 카드 배경은 한지에 등급색 약 16% 섞은 색(메모 참조), 등급색 테두리 유지.
2. 티어: 좌상단 숫자 + 그 아래 0~3개 획(티어1=0획 … 티어4=3획, 목업대로). E·Lv·중복 수·자물쇠 위치는 메모의 배치대로, 서로 겹치지 않게.
3. 이름: `balance.ts`에 등급별 이름 상수(무기: 철제 쿠나이·대나무 닌자도·물결 카타나·자운 쌍검·금월 나기나타 / 방어구: 삼베 닌자복·초록 경갑·파문 흉갑·자운 사무라이 갑주·금월 대갑). `gearName`은 `<이름> <티어>`(예: "물결 카타나 3"). 등급명은 상세 팝업 등에 별도 표시(예: 제목 위 작은 "희귀"). 이름이 쓰이는 모든 곳(상세·소환 결과·일괄 강화 결과 등) 확인.
4. 기존 동작 유지: patchPanel, 이벤트 위임, 꾹 누르기, 일괄 강화·잠금, 최고 장착. 이미지는 import로 번들(해시 URL), 지연 로딩 깜빡임이 없게(작은 파일).

## 수용 기준
- 412·360 캡처: 장비 탭(여러 등급·티어·장착·잠금 포함), 장비 상세, 소환 결과(10회). `.codex-out/GEAR-ART-02-shots/`
- 테스트: 이름 함수(10종 × 티어) 단위 테스트 추가. `npm test`, `npm run build` 성공. 추가 용량 보고.

## 금지
- 커밋·push 금지. 수치·세이브 형식 변경 금지.

## 보고
claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`: 변경 파일, 시안과 다른 점, 캡처 경로, 검증, 용량, 남은 위험.
