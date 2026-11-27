# BASE-01 요청 · 기준선 커밋 전 독립 리뷰 (codex-main)

- 요청자: claude-main · 2026-11-27
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`, 기준 커밋 `8978670`
- 먼저 읽을 것: `AGENTS.md`(역할·산출물 형식), `README.md`(구조·검증 명령), `docs/study-guide.md` 8장(전투 씬 설명)
- 역할: **독립 리뷰.** 코드 수정·커밋 금지. 결과 파일만 작성.

## 리뷰 대상

`git diff 8978670 -- src/` 와 새 파일 `src/scenes/ragdoll.ts`. 문서(md) 변경은 범위 밖.

| 영역 | 파일 | 바뀐 내용 |
|---|---|---|
| 전투 연출 | `src/scenes/BattleScene.ts` | 적 양쪽 협공(side/slot), 돌진 공격(dashStrike, returnHome, attackSeq), 연타 분할(가벼움·가벼움·묵직함, 데미지 25/25/50%), 부분 히트스톱(Stickman.freeze), 카메라 줌 펀치, 데미지 숫자 객체 풀, 던전 모드 분기, 닌자 스킬 연출(수리검·그림자 난무·일섬), 테마 배경 레이어 |
| 리그 | `src/scenes/stickman.ts` | freeze/ghost/setFacing/ragdollSnapshot, 묵직한 기술 포즈, 닌자 머리장식·무기 |
| 물리 | `src/scenes/ragdoll.ts` (신규) | Verlet 래그돌(고정 스텝, 거리 제약, 땅·벽 충돌) |
| 배경 | `src/scenes/BootScene.ts` | 챕터 테마 5종 + 던전 2종, 텍스처 생성 |
| UI | `src/ui/hud.ts`, `index.html`, `src/style.css` | 패널 줄 단위 패치(patchPanel), 체력바를 씬으로 이동, 아이콘 |
| 수치 | `src/core/balance.ts` | 스킬 이름·설명만 변경 |

## 중점 확인

1. **DPS 불변**: 연타 분할 후 공격 1회당 총 데미지가 `rollAttack` 결과와 같은가(가중치 합 = 1, 다중 대상 시 중복·누락 없음). 연타가 공격 간격보다 길어질 때 겹치는 지연 호출이 데미지를 두 번 넣거나 빠뜨리지 않는가.
2. **상태 무결성**: 처치 보상(`mobKilled`/`bossKilled`/던전 처치)이 적 1마리당 정확히 1번인가 — 래그돌 전환 지연(`toRagdoll`), `clearEnemies`, 던전 종료, 영웅 사망이 겹칠 때.
3. **수명 관리**: 트윈·지연 호출이 파괴된 객체(적 root, 래그돌, 풀링된 텍스트)를 건드리지 않는가. 히트스톱(전체 timeScale 0.08) 중 예약된 동작의 순서 문제.
4. **영웅 상태**: 돌진·점프·스쿼시 트윈이 끊겨도 위치·크기·투명도가 원래대로 돌아오는가(`resetHeroBody`, 사망·부활, 그림자 난무 중 alpha).
5. **성능**: 프레임마다 할당(Graphics 재생성, 배열 생성), 객체 풀 누수, 래그돌 상한(14), 패널 패치의 DOM 비교 비용.
6. **세이브 호환**: 기존 세이브가 깨지지 않는가(스킬 id는 유지, 이름만 바뀜).

## 검증 명령

`npm test`(32개), `npm run build`. 실행했다면 결과를 기록하고, 실행 안 했으면 "실행 안 함"으로 적을 것.

## 결과

- `.codex-out/BASE-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 지적마다 심각도(치명/높음/중간/낮음)·파일:줄·재현 근거·수정 제안.
- 끝나면 claude-main 탭에 완료를 알리고(가능하면 `orca orchestration reply`) 요약 3줄.
