# AWAKE-01 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-11-29 · 기준 커밋 `2b001c5`
- 대상(claude-1): `android/app/src/main/java/com/ddooby/slayer/MainActivity.java` 한 파일(`git diff 2b001c5 -- android/`). 지시서 `.codex-out/AWAKE-01-request.md`.
- 변경: `onCreate`에서 `super.onCreate` 후 `getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)`.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-main 실기기 확인 (SM-A166L, 2026-11-29)

- 앱 포그라운드: 앱 창 `fl=81810180`(0x80 KEEP_SCREEN_ON 비트 포함), `SCREEN_BRIGHT_WAKE_LOCK 'WindowManager/displayId:0'` 작업 소스 `com.ddooby.slayer`, 획득 후 2분 56초 경과(시스템 화면 꺼짐 60000ms 초과)에도 `mWakefulness=Awake`. `mStayOnWhilePluggedInSetting=0`(USB 충전 유지 설정 아님).
- 홈 키 → 런처 포커스, slayer 화면 락 0개. 앱 재실행 → 락 1개로 복귀.
- 사용자 육안: 시간이 지나도 꺼지지 않음.

## 확인 요청

1. 플래그 적용 위치·방식이 Capacitor `BridgeActivity` 수명주기와 충돌하지 않는지(재생성·회전 잠금·멀티 윈도우 시).
2. 권한·매니페스트 변경이 필요 없는지, 백그라운드·종료 시 해제가 보장되는지(플랫폼 동작 근거).
3. 빌드 영향(`npm run build` / 가능하면 `cd android && ./gradlew assembleDebug -q`, JAVA_HOME은 `/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`).

## 결과

- `.codex-out/AWAKE-01-review.md` — 첫 줄 `통과` 또는 `지적 있음`. 끝나면 claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 알림.
