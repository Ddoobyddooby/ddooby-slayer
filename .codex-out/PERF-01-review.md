통과

# PERF-01 독립 리뷰

- 검토일: 2026-11-27 KST. 기준 HEAD `359ef65585053a4e37e5da5660a5f73d5fe78494`.
- 범위: `git diff 359ef65 -- src/scenes/`, 신규 `fxPool.ts`, `BattleScene.ts`, `stickman.ts`의 ghost 및 모듈 상수. 동시 진행 중인 HUD 파일은 이 리뷰 대상에서 제외했다.
- 결론: 확인한 변경에서 수정이 필요한 결함을 발견하지 못했다. 코드/격리 실행 검증 통과이며 실기기 성능 향상이나 모든 화면의 시각 동일성을 보증하는 판정은 아니다.
- 제품 코드 수정·커밋 없음. 이 보고서와 `.codex-out/PERF-01-probe.cjs`만 작성했다.

## 직접 확인한 근거

1. **반납 정확성** — `fxPool.ts:28`–`:35`의 live Set 삭제가 중복 반납을 차단한다. 반납/대여 양쪽에서 killTweensOf를 실행한다. 현재 반납은 각 이펙트의 마지막 트윈 완료 콜백에서 이루어지며, 수리검 회전/이동은 동일한 520ms이다. 설치된 Phaser의 실제 TweenManager를 사용해 timeScale=1/0.08에서 이중 트윈 완료→반납→중복 반납→재대여→추가 시간 경과를 실행했다. 반납은 1회, 재대여 후 예전 트윈에 의한 x/angle/visible 변동은 없었다. 살아 있는 이미지를 조기 반납하는 던전/사망 분기는 추가되지 않았다.
2. **상태 초기화** — `fxPool.ts:14`–`:24`는 텍스처별 free 스택을 쓰며 scene 없는 파괴 객체는 건너뛴다. 비대칭 scale(2, 0.5), angle 77, tint 123, alpha 0.1, depth 99를 남기고 재대여해 x/y/scaleX/scaleY/angle/alpha/tint/depth/visible/active의 초기화를 확인했다. rotation은 angle과 같은 Phaser 회전 속성의 표현이다. origin/flip/blendMode는 초기화하지 않지만 이번 풀의 모든 호출부가 이 속성들을 바꾸지 않으므로 현재 경로에서 상태 누수 근거는 없다. 향후 그런 사용처를 추가하면 초기화 항목을 확장해야 한다.
3. **연출·전투 수치** — 현재 BattleScene에서 풀 필드/초기화를 제거하고 acquire/release를 기존 add.image/destroy로 메모리 안에서 역변환한 뒤 esbuild로 정규화한 결과, 기준 커밋 BattleScene과 정확히 같았다. 따라서 텍스처·색·depth·크기·속도·트윈 시간과 데미지·보상·쿨다운 로직의 추가 변경이 없음을 확인했다. 역변환한 내용을 제품 파일에 쓰지 않았다.
4. **잔상** — `stickman.ts:249`–`:269`의 WeakMap 키는 Scene이다. 같은 씬의 여러 리그가 16칸을 공유하는 설계이며, 매 사용 시 현재 호출자의 draw/position/비대칭 scale/depth/alpha를 덮어쓴다. 17회 생성해 Graphics 16개 + Container 16개로 유지되는지, 다른 리그가 재사용할 때 상태가 바뀌는지, 이전 200ms 페이드가 새 300ms 잔상을 숨기지 않는지 확인했다. 추가 100회 호출에서도 같은 32개였다. 파괴 슬롯의 재생성 및 다른 Scene의 독립 링도 확인했다. 숨김 반납은 active를 false로 바꾸지 않으므로 파괴 슬롯 감지와 충돌하지 않는다. 16개 동시 초과 시 오래된 잔상이 일찍 사라지는 것은 요청된 링버퍼 정책이다.
5. **반복 사용** — 실제 TweenManager + 표시 객체 스텁으로 40개 이미지씩 100회 대여/완료/반납했다. 생성 수는 40개, 매 회 완료 후 live=0/free=40이었다. 이는 통제된 동시성에서의 재사용 증거이며 실제 전투의 전역 상한을 증명하지 않는다. FxPool은 고정 최대치가 아니라 동시 사용량의 최고치만큼 보유한다.

## 검증 실행 및 한계

| 항목 | 결과 | 증거 수준 |
|---|---|---|
| `npm test` | 성공, 4개 파일·32/32 | 직접 재실행 |
| `npm run build` | 성공, TypeScript + Vite 23 modules | 직접 재실행. 동시 작업 HUD도 빌드 입력에 포함되지만 HUD 리뷰 판정은 별도 |
| `node .codex-out/PERF-01-probe.cjs` | 성공, 위 반납/초기화/반복/링버퍼/소스 비교 단언 | 실제 Phaser TweenManager. Image/Graphics/Container 및 ghost draw는 스텁 |
| 실제 브라우저 전투 60초 객체 수 | 구현자 보고: 72→142에서 안정 | 이번 리뷰에서는 독립 재측정 안 함. 10초별 원시 기록을 직접 검증한 것은 아님 |
| 브라우저 화면 시각 비교·던전/사망 전 과정 | 실행 안 함 | 소스 비교와 합성 경계 실행으로 제한 |
| 실기기 프레임 측정/설치 | 실행 안 함 | 구현자는 폰 잠금으로 미실행 보고. FPS/GC/프레임 향상 주장하지 않음 |

설치된 `node_modules/phaser/src/tweens/TweenManager.js`의 killTweensOf/getTweensOf/step 및 GameObject.destroy도 확인했다. 씬 종료 시 모든 비동기 작업이 안전한지까지 전체 런타임으로 검증한 것은 아니다.

## 검토 스냅샷 SHA-256

```text
384b9a770e62485b584f7770fe127fbc1755cbd052995a76155cb14bb4730035  src/scenes/fxPool.ts
c404cdbfdf985d9d9b8984f7fbf8d7df2563f4fb4a3fd51a21339606ae4440bc  src/scenes/BattleScene.ts
1ef4c92e2e5b26c9053265e0a841d5ff574b9c20117ec223d6a71f8cffa80ee5  src/scenes/stickman.ts
```
