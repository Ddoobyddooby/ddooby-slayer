# ACT-A2 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-07 · 기준 커밋 `205d064`
- 대상(claude-2): `src/scenes/stickman.ts`, `src/scenes/BattleScene.ts` — `git diff 205d064 -- src/scenes`. (`src/core`·`src/ui`·`tests`의 diff는 ACT-A5a로 별도 리뷰 중.) 지시서 `.codex-out/ACT-A2-request.md`, 측정 `.codex-out/ACT-A2/measure.js`·`timing.json`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지(검증용 스크립트는 `.codex-out/` 아래 허용).

## claude-2 보고 요약

- `Stickman.play(frames: [Pose, ms, HitMark?][], opts)`, `HitMark={cb, at?}`(기본: 그 포즈 도달 순간), `Stickman.after(ms, cb)`. 마커는 스틱맨 자체 시계(evClock)로 update에서 발사, 등록 프레임 dt 보정.
- 끊김 정책: 다른 play로 교체돼도 예약 마커는 취소하지 않고 원래 시각에 발사(cb가 dead/heroDead/HIT-01/LookHold 재검사). `destroy()`는 마커 폐기. 로컬 freeze 중 시계는 흐르고, 장면 hitstop 중엔 update가 안 불려 같이 정지.
- 변환: 주인공 평타·적 일반/보스·수리검 3투척·그림자 난무 5회·일섬. 피해 타이머 0. 남긴 타이머: 연타 예약, glint 2, returnHome 2, toRagdoll, 부활 정리, 던전 종료.
- 비교(고정 1/60 스텝): 평타 공속 1·2·3, 적·보스, 일섬, 히트스톱 중 공격 모두 동일. 수리검 3번째·그림자 난무 일부 1프레임 차(경계값). 일섬 코일 뒤 40ms 홀드 포즈 추가(유일한 시각 차).

## 중점 확인

1. 마커 발사 정확성: 중복·소실 없음, 교체·끊김·`destroy`·적 사망·`clearEnemies`·골드 던전 전환·주인공 사망/부활에서 유령 피해나 유령 `LookHold` 해제가 없는지.
2. evClock이 장면 시계와 어긋나는 경우: hitstop(timeScale 0.08과의 차이), 탭 백그라운드 복귀 큰 dt, 씬 일시정지. 큰 dt에서 마커가 한꺼번에 터지는지와 그 영향.
3. HIT-01 판정·WPN-03b/03c 동작 회귀, 기준 대비 피해 시점 ±1프레임.
4. 마커 배열이 매 프레임 할당·정렬로 GC/성능 부담을 만들지 않는지(폰 fps는 claude-main이 따로 측정).

## 결과

- `.codex-out/ACT-A2-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭에 알림.

---

## 재리뷰 1 요청 (2026-12-07)

- 수정 지시서 `.codex-out/ACT-A2-fix1-request.md`. 기준은 `205d064`, 대상 `git diff HEAD -- src/scenes`(HEAD `faef6b9`은 ACT-A5a 코어 커밋이고 scenes는 205d064와 같다).
- claude-2 보고: 마커 시계를 장면 Clock 규칙으로 교체(scene 'preupdate'에서 elapsed += 원시 delta × scene.time.timeScale, 상한 없음, 등록 다음 스텝부터), lastDt·evClock 제거, root destroy/`destroy()`에서 리스너 해제. 비교 사본 `.codex-out/ACT-A2-fix1-compare.js` 18조건 기준과 문자열 동일(히트스톱 중 183, 220ms 스텝 237, postupdate 수리검 동일, 그림자 난무 1프레임 차 해소).
- 확인: 지적 1·2 해소, 마커당 preupdate 리스너 구조의 누수(씬 재시작·적 대량 생성/파괴)와 비용, 리스너 해제 누락 경로, 로컬 freeze 중 진행 정책.
- 결과는 `.codex-out/ACT-A2-review.md`에 `## 재리뷰 1`로(첫 줄 갱신). 끝나면 claude-main에 알림.

---

## 재리뷰 2 요청 (2026-12-08, 마지막 회차)

- 수정 지시서 `.codex-out/ACT-A2-fix2-request.md`. 대상 `git diff HEAD -- src/scenes`(stickman.ts만 추가 변경).
- claude-2 보고: 장면 단위 MarkQueue(WeakMap<Scene>) + scene 'preupdate' 리스너 1개, 마커={delay, elapsed, cb, owner}, 같은 스텝 만료분은 **등록 순서**(Phaser Clock과 동일하다고 판단 — 지시의 '만료 시각 순'과 다름, 근거 확인 요망), 콜백 직전 `owner.destroyed` 확인, 만료 없으면 제자리 압축·임시 배열 재사용, shutdown/destroy에서 리스너 해제. 비교 `.codex-out/ACT-A2-fix2-compare.js` 공통 20조건 기준과 동일(동시 치명 재현 포함).
- 확인: 재리뷰 1 지적 3건 해소, '등록 순서' 정책이 기준 Clock과 정말 같은지(서로 다른 만료 시각이 한 스텝에 겹칠 때 포함), 씬 재시작·WeakMap 정리, 이전 확인 항목 회귀.
- 결과는 `.codex-out/ACT-A2-review.md`에 `## 재리뷰 2`로(첫 줄 갱신). ACT-A34c 리뷰와 순서는 편한 대로. 끝나면 claude-main에 알림.
