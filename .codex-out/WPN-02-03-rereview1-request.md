# WPN-02 + WPN-03 재리뷰 1 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `19cd997`. 리뷰 `.codex-out/WPN-02-03-review.md`.
- 대상: 수정분 — WPN-02 수정 1(claude-1: style.css, state.ts, convert-gear.mjs, tests) 지시 `.codex-out/WPN-02-fix1-request.md`, WPN-03 수정 1(claude-2: stickman.ts, BattleScene.ts) 지시 `.codex-out/WPN-03-fix1-request.md`.
- 합친 트리(claude-main 확인): vitest 53/53, tsc 0, build OK.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 구현자 보고 요약
- WPN-02: 프레임 content 높이 229px 이하에서 소환 줄과 [일괄 강화][최고 장착]을 한 줄로 합치고 '보유 장비' 제목 접음. 칩 히트 영역 43×29(412)/37×29(360). 목록: 412 860=114/800=54/780=91/760=71/740=54, 360 860=130/800=98/780=78/760=58/740=95. `weapon:04:1` → staff 정규화+테스트. convert-gear: 입력 20개 선확인, 성공 후 구형 5개만 삭제. `equippedWeaponRarity` 추가.
- WPN-03: 시퀀스 시작 시 `equippedLook()`(family·rarity, `tryParseGearId` 1회) → `dashStrike(..., look)`로 전달, 진입 시 `applyLook`. 스킬은 현재 장착 외형만. 금월 나기나타 곡선 반달(`crescent()`), 획 옵션·오프셋 상수화.

## 중점 확인
- 기존 지적 1~5 해소.
- **claude-main 의심:** 412에서 800(54px)이 780(91px)보다 목록이 작음 — 합침 모드 경계에서 높이가 커질 때 목록이 줄어드는 역전(GEAR-UI-02 낮음 지적과 같은 성격)이 더 커졌는지, 412×800에서 카드 1줄 온전한지.
- 합침 모드에서 소환·일괄 강화·최고 장착 조작 가능, 정보 손실(보유 수·소환 설명) 수용 가능 여부.
- 연타 계열 고정이 스킬·묵직한 기술·적 사망/대상 교체 경로에서도 맞는지, 타격 타이밍 불변 재확인.

## 결과
`.codex-out/WPN-02-03-review.md`에 `## 재리뷰 1` 추가, 첫 줄 `통과`/`지적 있음` 갱신. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
