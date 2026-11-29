# AWAKE-01 요청 · 앱 실행 중 화면 꺼짐 방지 (claude-1)

- 요청자: claude-main · 2026-11-29
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`, 기준 커밋 `2b001c5`
- 사용자 요청: "앱 실행 중일 때 화면이 꺼지지 않도록". 방치형이라 켜 둔 채 지켜보는 경우가 많다.

## 범위

- **앱이 화면에 보이는 동안(포그라운드)만** 화면 꺼짐 방지. 백그라운드로 가거나 앱을 끄면 평소대로 꺼져야 한다(배터리).
- 기기 잠금·전원 버튼으로 끄는 건 그대로 허용(강제로 막지 않음).
- 브라우저 개발 환경(`npm run dev`)에서는 아무 일도 안 하거나, 지원되면 Screen Wake Lock API로 같은 동작(선택). 에러가 나면 안 된다.

## 담당 파일

- 수정 가능: `android/app/src/main/java/com/ddooby/slayer/MainActivity.java`. 필요하면 웹 쪽 보조 코드로 새 파일 `src/game/wakeLock.ts` + `src/main.ts`에 호출 한 줄.
- 건드리지 말 것: `src/scenes/*`, `src/ui/*`, `src/style.css`, `src/core/*`, 문서, `assets/`
- 새 npm 의존성(플러그인)은 쓰지 말고 네이티브 플래그로 해결하는 것을 우선(예: `getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)` — 이 플래그는 액티비티가 보일 때만 적용됨). 다른 방법을 택하면 이유를 보고.

## 수용 기준

- `npm test` 32/32, `npm run build` 성공, `npm run android`로 설치 성공(폰 연결돼 있음: SM-A166L).
- 실기기 확인: 폰의 화면 자동 꺼짐 시간보다 오래 앱을 켜 둬도 화면이 꺼지지 않는지. 시간을 줄이지 말고, `adb shell dumpsys window | grep -i keep` 또는 `adb shell dumpsys power | grep -iE "wake|keep"`로 플래그/잠금이 걸린 상태를 증거로 보고. 홈으로 나가면 해제되는지도 같은 방법으로.
- 사용자 설정(시스템 화면 꺼짐 시간 등)을 바꾸지 말 것.

## 금지

- 커밋·push 금지(claude-main이 codex-main 리뷰 후 처리).

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 파일·줄, 방식과 이유, 실기기 증거(dumpsys 출력 요약), 검증 결과, 남은 위험.
