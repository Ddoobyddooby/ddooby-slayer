통과

# AWAKE-01 독립 리뷰

2026-11-29 KST. 기준 커밋 `2b001c5`. Android diff의 변경 파일은 `android/app/src/main/java/com/ddooby/slayer/MainActivity.java` 한 개다. 수정이 필요한 지적은 없다.

- `MainActivity.java:9`에서 `BridgeActivity.onCreate(savedInstanceState)`를 먼저 호출하고 `:13`에서 현재 창에 `FLAG_KEEP_SCREEN_ON`을 설정한다. 설치된 Capacitor 소스에서 상위 호출이 상태 복원, 레이아웃 설정, 브리지 생성 순서로 진행됨을 확인했다. 새 Activity가 생성되면 플래그를 다시 설정하고, 기존 Activity가 구성 변경을 직접 처리하면 같은 창의 플래그가 유지된다. 매니페스트의 portrait 및 configChanges 설정과 충돌하는 코드가 없다.
- 플래그는 Activity 창에 적용한다. Android가 창이 백그라운드로 가면 평소 화면 타임아웃을 허용하므로 별도 해제 콜백이나 `WAKE_LOCK` 권한, 매니페스트 변경이 필요 없다. 종료 시 창 제거와 함께 적용 대상이 사라진다. 멀티 윈도우에서는 포커스를 잃어도 창이 보일 수 있으며, 화면이 보이는 동안 유지한다는 요구와 부합한다. 멀티 윈도우와 화면 회전은 플랫폼 및 코드로 검토했다. [Android 화면 켜짐 유지](https://developer.android.com/develop/background-work/background-tasks/awake/screen-on), [멀티 윈도우](https://developer.android.com/develop/ui/views/layout/support-multi-window-mode)
- 직접 실행한 `npm test`는 32/32 통과했다. `npm run build`, JDK 21에서 `./gradlew --offline assembleDebug -q`, `git diff --check 2b001c5 -- android/`도 성공했다.
- 실기기 증거는 claude-main 보고에 따른다. SM-A166L에서 화면 타임아웃 60초를 넘어 2분 56초 시점까지 앱 창의 0x80 플래그 및 앱에 귀속된 화면 유지 락을 확인했다. 홈 이동 시 0개, 앱 복귀 시 1개였으며 USB 충전 중 화면 유지 설정은 0이었다. 이번 독립 리뷰에서 기기 조작, 설치, 타임아웃 재측정은 실행하지 않았다.
