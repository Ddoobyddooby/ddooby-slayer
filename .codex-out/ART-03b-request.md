# ART-03b 요청 · 캐릭터 붓 터치 A + 붓 획 이펙트 8종 (claude-2)

- 요청자: claude-main · 2026-12-02 · 기준 커밋 `46ddcf9`
- 사용자 결정: 캐릭터 **A 절제**, 이펙트 8종 함께 구현. 시안 `assets/concept-src/ART-03/battle-A.png`, `effects-atlas.png`, `fx-*.png`. 구현 메모 `.codex-out/ART-03-HUD-02-image.md`(ART-03 절) — 먼저 읽을 것. 그리고 `CLAUDE.md`, `docs/DESIGN.md` 결정 기록.

## 담당 파일
- 수정 가능: `src/scenes/*`(stickman, ragdoll, fxPool, BattleScene, BootScene의 텍스처 생성/로드), 새 폴더 `src/assets/fx/`(스탬프 텍스처, 필요 시)
- 건드리지 말 것: `src/ui/*`, `src/style.css`, `index.html`(claude-1 HUD-02b 작업 중), `src/core/*`, `tests/*`, 문서, `assets/concept-src/`(읽기만)

## 할 일
1. **캐릭터 A:** 관절 사이 선을 시작·중간·끝 너비가 다른 볼록 다각형으로(끝 ≈ 시작의 ⅔), 팔꿈치·무릎 작은 원, 손·발 작은 타원. 반투명 겹침 0. 영웅·적 3종·보스 망토·래그돌·잔상 모두 같은 방식. 색 규칙 유지(살기 = 몸만 검붉게, 장식색 유지).
2. **이펙트 8종:** 일반 베기, 강타, 피격 먹물, 사망 먹 흩어짐, 수리검 난무, 그림자 난무, 일섬, 살기 — 메모의 "Phaser 합성 후보" 표 기준. 스탬프는 단색 알파 텍스처(bleed-round 32, dry-fiber 64×16, sweep 256×96, splash 64, aura 128) 단일 아틀라스 + 틴트, 객체 풀 재사용(fxPool). 텍스처는 절차 생성(캔버스) 또는 작은 PNG — 이유 기록.
3. 기존 타이밍·히트스톱·데미지 숫자·카메라 연출·수치는 그대로.

## 수용 기준
- 브라우저 캡처 412×860: 일반 전투(다대일), 강타, 피격, 사망, 스킬 4종 각 1장 + 시안 A와 나란히 비교 1장. `.codex-out/ART-03b-shots/`
- `npm test`, `npm run build` 성공. 성능: 드로우 비용 증가 요인 보고(캐릭터당 다각형 수, 프레임당 스탬프 수). 폰 측정은 claude-main이 함.

## 금지
- 커밋·push 금지. 수치 변경 금지. 범위 밖 리팩터링 금지.

## 보고
claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 `orca orchestration send`: 변경 파일, 시안과 다른 점·이유, 캡처 경로, 검증, 남은 위험.
