# PERF-01 요청 · 이펙트 객체 풀링 + 실기기 프레임 측정 (claude-1)

- 요청자: claude-main · 2026-11-27
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`, 기준 커밋 `359ef65`
- 먼저 읽을 것: `CLAUDE.md`, `docs/study-guide.md` 8장(타격감 기법 표), `.codex-out/BASE-01-review.md`의 "성능" 항목

## 배경

전투 중 이펙트 이미지가 타격마다 새로 만들어지고 짧은 트윈 뒤 destroy된다. 데미지 숫자는 이미 스타일별 풀(`dmgPool`, `makeDmgText`, `prewarmDmgText`)로 재사용 중이다. 같은 방식으로 나머지 이펙트도 재사용해 GC·할당을 줄인다.

## 담당 파일

- 수정 가능: `src/scenes/BattleScene.ts`, `src/scenes/stickman.ts`(잔상 `ghost()`만), 필요하면 새 파일 `src/scenes/fxPool.ts`
- 건드리지 말 것: `src/ui/*`, `src/style.css`, `index.html`(claude-2가 HUD-01b 작업 중 — 동시에 진행됨), `src/core/*`, `src/scenes/BootScene.ts`, 문서, `assets/`

## 할 일

1. 타격마다 생성되는 이미지를 풀로 재사용: `impactBurst`(streak 여러 개 + ring), `cutLine`(cut), `speedLines`(streak), `smokePuff`(smoke), `glint`(spark), 스킬의 수리검(shuriken) 등. 텍스처 키별 풀이면 충분.
2. 잔상 `Stickman.ghost()`: 지금은 Graphics + Container를 매번 만들고 파괴한다. 고정 개수(예: 16) 링버퍼로 재사용(가장 오래된 것 재활용).
3. 재사용 시 반드시: 진행 중 트윈 제거(`tweens.killTweensOf`), 위치·각도·스케일·알파·틴트·depth·visible 초기화. 반납은 트윈 onComplete에서 1회만.
4. 래그돌·데미지 숫자·적 리그는 범위 밖(이미 재사용 또는 상한 있음).

## 수용 기준

- 연출이 눈에 띄게 바뀌지 않는다(같은 텍스처·크기·속도·색). 데미지·보상·쿨다운 변화 없음.
- 전투 1분 동안 이펙트 객체 수가 일정 상한 안에서 유지된다 — 씬 `children.list.length`를 10초 간격으로 기록해 보고(브라우저 `npm run dev` + 콘솔 `ddooby.game.scene.getScene('battle').children.list.length`).
- `npm test` 32/32, `npm run build` 성공.
- **실기기 측정(가능하면):** USB 폰이 연결돼 있고 화면이 켜져 있으면 `npm run android`로 설치 후 WebView 원격 디버깅으로 8초 프레임 측정(워밍업 후). 방법: `~/Library/Android/sdk/platform-tools/adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>` → CDP `Runtime.evaluate`로 `scene.events` 'preupdate'/'postupdate' 사이 시간과 프레임 delta 수집. fps, p50/p95/max, 34ms 초과 프레임 수를 수정 전/후로 보고. 폰이 없거나 잠겨 있으면 "미실행"으로 적을 것(성공을 지어내지 말 것).

## 금지

- 커밋·push 금지(claude-main이 codex-main 리뷰 후 처리). 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭(`term_fc5405b0-6b4f-496c-9574-45b7b8bbb6d8`)에 `orca orchestration send`로: 변경 요약(파일:줄), 풀 구조, 객체 수 기록, 실행한 검증·측정 결과, 남은 위험.
