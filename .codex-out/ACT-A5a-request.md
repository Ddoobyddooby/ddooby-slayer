# ACT-A5a 요청 · 회피 스탯 코어 + 강화 행 (claude-1)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `205d064`
- 사용자 결정(2026-12-07): 전투 손맛 개선 묶음 중 A5 — 주인공이 적 공격을 확률로 피하는 **회피** 스탯. 전투 화면 연동(빗나감과 같은 계열 "회피" 표시)은 ACT-A2 뒤에 claude-2가 한다. 이 작업은 코어와 강화 UI만.
- 먼저 읽을 것: `CLAUDE.md`, `src/core/balance.ts` `STATS`·`HERO`, `src/core/formulas.ts` `heroStats`(:85)·`rollAttack`(:116), `src/core/state.ts` `deserialize`, `src/ui/hud.ts` 강화 탭 렌더.

## 담당 파일

- 수정 가능: `src/core/*`, `src/ui/hud.ts`, `src/style.css`, `tests/*`
- 건드리지 말 것: `src/scenes/*`(claude-2가 ACT-A2 진행 중), 문서, `assets/`

## 할 일

1. `StatId`에 `dodge`(이름 "회피") 추가. 골드 강화 스탯, 상한 있음(예: 최대 30% 안팎), 해금 스테이지·비용·증가량은 기존 스탯 곡선에 맞춰 **우리 값으로** 정한다. 근거를 주석과 보고에.
2. `HeroStats.dodge`(0~상한)와 순수 함수 `rollDodge(h, rng): boolean`. 상한 초과 불가.
3. 구세이브 호환: `statLevels.dodge` 없으면 0.
4. 강화 탭에 회피 행(기존 행 스타일 그대로, 퍼센트 표기). 해금 전 표시는 기존 규칙과 같게.
5. `combatPower`에 반영할지 결정하고 이유(반영한다면 기대 생존 배율 1/(1-dodge) 같은 식).

## 수용 기준

- 테스트: 상한, 구세이브 로드, `rollDodge` 확률(고정 rng), 비용 곡선, 해금.
- `tests/balance.test.ts` 시뮬이 있다면 회피 반영 전후 진행 속도 비교(난이도 하락 정도).
- 412·360 캡처: 강화 탭 회피 행. `.codex-out/ACT-A5a-shots/`.
- `npm test`·`npm run build` 성공.

## 금지

- 커밋·push 금지. 다른 스탯 수치 변경 금지.

## 결과 보고

claude-main 탭에 `orca orchestration send`로: 변경 파일, API 시그니처, 수치와 근거, 테스트 목록, 캡처 경로, 남은 위험.
