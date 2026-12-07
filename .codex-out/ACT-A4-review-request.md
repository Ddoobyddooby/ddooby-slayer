# ACT-A4 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-08 · 기준 커밋 `4536e5d`
- 대상(claude-2): `git diff 4536e5d -- src/scenes`(BattleScene.ts). 지시서 `.codex-out/ACT-A4-request.md`, 검증 `.codex-out/ACT-A4-check.js`·`ACT-A4-shots.js`, 캡처 `.codex-out/ACT-A4-shots/`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 보고 요약

- 스테이지 보스만(!dungeon && bossActive), 기준 stage. 9 이하 패턴 코드·rng 미사용.
- 새 상수: SLAM_FIRST_DELAY 5s, SUMMON_FIRST_DELAY 8s(보스 정위치 후), SLAM_SQUASH 0.38, SEAL_MS 700, ENRAGE_MS 650, ENRAGE_TINT 0x4a0d14.
- 내려찍기: 영웅 발밑 타원(반지름 90, 세로×0.38) 900ms 예고 → 보스 마커 시점에 같은 타원식 판정, 안이면 strikeHero ×1.5. 예고 중 보스는 일반 공격 제외(casting).
- 소환: 빈 슬롯에 인장 2 → 졸개(근접×HP0.5·ATK0.7), 마커 시점 summonCount 재확인. 졸개 처치는 mobKilled·처치 수·골드 건너뜀. 보스 처치 시 dismissMinions, 그 외 cancelBossPatterns/clearEnemies.
- 광폭화: 살아 있는 보스에만 shouldEnrage, 1회, 몸 틴트만, ATK×1.3, 보스 쪽 간격×0.85.
- segHitsBox 구조분해 교환 → min/max.

## 중점 확인

1. 스테이지 1~9 보스·던전 보스: 기존과 rng 소비·타이밍·보상 동일.
2. 졸개: 보상·카운터·퀘스트·스테이지 진행(웨이브 전멸 판정, bossActive 종료, 다음 스테이지 진입)에서 새는 경로. 졸개가 살아 있는 동안 보스 처치/시간초과/영웅 사망/던전 진입/씬 재시작. 동시 적 ≤ 8.
3. 내려찍기·인장·광폭화 연출의 수명과 취소(보스 사망·실패·영웅 사망·재시작·일시정지·히트스톱), 피해 1회, 회피·canHurt·endingRun 규칙.
4. 광폭화 틴트가 피격 플래시·사망 래그돌·다음 보스에 남지 않는지, 공격 간격·공격력 배수가 다음 보스로 새지 않는지.
5. **밸런스 위험:** 자동 전투 영웅은 거의 제자리라 내려찍기를 매번 맞을 가능성. 실제 회피 비율과 스테이지 10/20/30/50 보스전에서 패턴이 추가하는 피해량(가능하면 브라우저 고정 스텝으로 보스전 1회 시간·영웅 받은 피해 전후 비교)을 측정해 ACT-A34c 시뮬 가정(내려찍기 절반 회피, 졸개 3초 내 처치)과 대조.
6. 할당: 패턴 틱·타원·인장 처리에서 매 프레임 할당.

## 결과

`.codex-out/ACT-A4-review.md` — 첫 줄 `통과`/`지적 있음`(치명/높음/중간/낮음). claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.

## 재리뷰 1 요청 (2026-12-08)

- 수정 지시 `.codex-out/ACT-A4-fix1-request.md`, 대상 `git diff 4536e5d -- src/scenes`.
- claude-2 보고: 1) 충격·인장 개방·광폭화 종료를 update dt 카운트다운(slam.left/seal.left/enrageLeft)으로 이전 → 히트스톱·일시정지 동안 보류. 2) `freeSlots(side,reserved)`로 실제 빈 슬롯 계산, 한쪽 차면 반대편, 둘 다 차면 그 회차 생략(summonCd=1 재시도), 인장 개방 순간 재계산. 3) 쿨다운은 충격/등장 시점부터, 다른 패턴 예고 중이면 새 패턴 시작 미룸(둘 다 도래 시 내려찍기 먼저). 실측 slam 5017→14917→24817, summon 8017→22717. 4) 회피 시 shake 없음. 5) onHeroDeath에서 cancelBossPatterns+dismissMinions, 광폭화 래그돌 색 유지(의도). 6) bossPatternsAt 캐시.
- 확인: 재현 5건 해소, update dt 전환이 일시정지·씬 timeScale·백그라운드 복귀에서 기존 장면 시계와 어긋나지 않는지, 1초 재시도가 rng·할당·적 수 상한에 문제 없는지, 기존 회귀.
- 결과 `.codex-out/ACT-A4-review.md`에 `## 재리뷰 1`, claude-main에 알림.
