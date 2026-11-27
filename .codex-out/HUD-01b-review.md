통과

# HUD-01b 독립 리뷰

- 검토일: 2026-11-27 KST. 기준 `359ef65585053a4e37e5da5660a5f73d5fe78494`.
- 범위: `git diff 359ef65 -- src/ui src/style.css index.html src/assets` 및 신규 `src/assets/icons/skill-*.png` 4개. PERF-01 씬 변경은 별도 보고서 소관이다.
- 결론: 확인한 소스와 412×860 브라우저 시나리오에서 수정이 필요한 기능 회귀를 발견하지 못했다. 제품 코드 수정·커밋 없음.
- 읽은 기준: `.codex-out/HUD-01b-request.md`, `docs/DESIGN.md`, `.codex-out/HUD-01-image.md`, 프로젝트 협업 지침.

## 직접 검증한 기능

실제 앱을 별도 테스트 origin `http://127.0.0.1:5189/`에서 실행했다. 기존 사용자의 게임 세이브와 분리된 브라우저 작업 공간을 사용했다. 반복 가능한 UI 검증을 위해 디버그 store의 골드·stage·bestStage 등을 설정하고 일부 구간에서 battle 씬을 pause했다. 전투 시간을 그대로 기다린 실기기 플레이 검증은 아니다.

| 항목 | 직접 확인한 결과 |
|---|---|
| 강화 구매·이벤트 위임 | 일반 구매 atk Lv.0→1. ×10 모드 선택 뒤 구매 버튼 내부 `svg use`를 클릭해 Lv.1→11. 새 SVG 하위 요소도 closest(`[data-action]`) 위임이 동작 |
| 꾹 누르기 | ×1 모드에서 실제 mouse down/up으로 유지, atk Lv.11→15 연속 구매. 교체된 버튼을 action/id로 다시 찾는 기존 반복 경로 동작 |
| 스킬 탭·구매 | 수리검 습득 0→1. 스킬 슬롯과 스킬 탭 PNG 8개 모두 complete/naturalWidth>0 |
| 장비 | 1회 소환 버튼 내부 SVG 클릭, 보석 90→60 및 장비 1개 생성. 결과 팝업과 장비 상세(레벨·보유/장착 효과·장착 상태) 표시·닫기 확인 |
| 퀘스트 | 받을 수 있는 업적으로 알림 점 표시. a-stage 보상 클릭 후 보석 60→90 |
| 던전 | 실제 입장 버튼으로 황금 동굴 진입, 열쇠 2→1. publish 후 장소 이름 황금 동굴 표시. kills=3으로 설정하고 실제 endDungeon(true)를 호출해 결과 팝업·74.8A 표시·확인 버튼 동작 확인 |
| 보석 던전 결과 | 실제 dungeon-end 이벤트 리스너에 성공/실패 fixture를 전달해 클리어 보상·다음 단계/실패 시 열쇠 유지 안내와 확인 버튼 검증. 보석 보스를 실제로 처치하거나 제한 시간을 소진한 검증은 아님 |
| 방치 보상 | 새 문서 시작 시 테스트 origin의 세이브 lastSeen을 1시간 전으로 설정한 fixture로 팝업 생성. 1시간·5.99B·보석2 표시, 받기 클릭 후 보석90→92 및 팝업 닫힘 확인 |
| 설정 | 열기·내용·닫기 확인. 파괴적인 초기화 버튼은 누르지 않음 |
| 보스 도전 | autoBoss=false 상태에서 버튼 표시. 클릭 후 autoBoss=true 확인 |
| 장소 매핑 | stage 1/11/21/31/41/51 → 대나무 숲/벚꽃 마을/석양 성곽/달밤 신사/설산/대나무 숲을 각각 render 후 확인 |
| patchPanel | 탭 변경으로 최상위 행 수가 달라지는 경우 정상 전환. atk만 변경한 렌더 후 hp 행 DOM 참조 유지 및 panel.scrollTop=100 유지 확인 |

페이지 이동·팝업·DOM 교체 뒤의 관측을 기준으로 검증했다. 몇몇 도구 호출에서 잘못 작성한 선택자를 수정했으며 이는 앱 오류가 아니다. 방치 보상을 visibilitychange만으로 만들려던 첫 시도는 자동 저장이 lastSeen을 갱신해 성립하지 않았고, 위의 문서 시작 fixture로 따로 검증했다.

## 표시·안전성·모바일 범위

- 412×860 CSS px에서 강화·스킬·장비·퀘스트·던전 탭과 팝업을 확인했다. 측정한 document.scrollWidth=412, innerWidth=412. 장비 탭의 화면 오른쪽을 넘는 하위 요소는 0개였다. 스킬 긴 설명은 기존처럼 ellipsis 처리하며 구매 버튼을 밀어내지 않았다.
- 스크린샷에서 한지색 바탕, 먹색 본문, 인주색 강조, 명조 장 제목, 5개 밑줄 탭, 강화 행 수치/버튼 정렬, 보상 카드의 수치와 텍스트를 확인했다. 전투 배경 자체는 이 리뷰의 시안 일치 판정 범위가 아니다.
- 버튼 실측 표본: 구매 84×43px, 설정 32×32px, 모드 52×30px. 구매/탭은 조작 가능했으나 실제 폰 손가락 입력이나 접근성 인증을 수행한 것은 아니다.
- 본문은 Noto Sans KR→Apple SD Gothic Neo→Malgun Gothic→sans-serif, 제목은 Noto Serif KR→AppleMyungjo→Nanum Myeongjo→serif 대체 폰트를 지정한다. 관측 시 document.fonts.status=loaded였다. 실제 외부 폰트 차단/완전 오프라인 검증은 실행 안 함.
- 새 HTML 문자열은 정해진 아이콘 ID·Vite import URL·내부 스탯/스킬 정의·계산된 수치에서 구성된다. 장소/던전 상단 이름은 textContent로 쓴다. 변경으로 새 사용자 자유 입력을 innerHTML에 연결한 경로는 발견하지 못했다. 임의 세이브 변조에 대한 보안 감사를 수행한 것은 아니다.
- 4개 PNG는 192×192 RGBA이며 실제 런타임에서 로드됐다. 각각 `assets/concept-src/HUD-01/icon-B-*.png`와 SHA-256이 동일하다. Vite 빌드에 skill-shuriken/shadow/flash/aura PNG가 각각 출력됐다.
- 소스 diff에서 구매/보상 액션, hold-repeat 및 patchPanel의 처리 로직은 유지됐다. 검토는 지정한 HUD 파일로 한정했으며 동시 작업 파일 전체의 작성자별 변경 귀속까지 확정한 것은 아니다.

## 검증 명령과 산출물

- `npm test`: 이번 작업 중 직접 실행, 4개 파일·32/32 성공.
- `npm run build`: 이번 작업 중 직접 실행, TypeScript + Vite 23 modules 성공. 네 스킬 PNG 산출물 포함. 같은 작업 폴더의 PERF-01 변경도 빌드 입력에 포함된다.
- 브라우저: ego-browser 작업 공간 39에서 직접 실행. 첫 측정에서 viewport override가 유지되지 않아 1512px로 관측된 것을 확인하고, 이후 각 검증 호출에서 412×860을 다시 설정했다. 이 보고서의 모바일 관측·캡처는 재설정 후의 결과다.
- 캡처: `.codex-out/HUD-01b-review-stats.png`, `HUD-01b-review-gear.png`, `HUD-01b-review-idle.png`, `HUD-01b-review-dungeon-result.png`. stats/idle/dungeon 결과는 직접 이미지로 열어 확인했다. 던전 결과 최종 캡처는 애니메이션 완료를 기다린 fixture 이벤트 화면이다.
- 실기기/Android 설치·오프라인 폰트·다른 화면 크기: 실행 안 함. 이 리뷰를 위해 시작한 5189 서버와 브라우저 작업 공간은 종료했고 다른 작업자의 프로세스는 종료하지 않았다.

## 검토 스냅샷 SHA-256

```text
adca11bcecdb1f8a90b5467ce5293a4a22130f7f912c2a89d6b49a5b2acb2ac4  src/ui/hud.ts
bbe176494aca117a26bb31959bcb56f404f14ee3aafa931328f3f0713db9a5a5  src/style.css
706837c4aadf3bcdcfec9a0f75076554dd84abf8927851df4b937806bd37839b  index.html
c755071d9ecfc53488729ffe32f1814cdf3b5cbd057b53d1596a8ac2fb22f939  src/assets/icons/skill-aura.png
ded901da4643f2144949b4cbd093743b8f22eba8c9089866d814157ae65f36e8  src/assets/icons/skill-flash.png
00349f186be1b353e71830c61c9a791e0827bae6323b197c28a9c029d7739f75  src/assets/icons/skill-shadow.png
3b45a54509dc28e33b7328fa869006817252d76d936b5088c8692eaf08ec9543  src/assets/icons/skill-shuriken.png
```
