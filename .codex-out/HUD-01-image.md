# HUD-01 · 닌자 테마 강화 화면

2026-11-27 제작 · 수묵화 B 방향으로 범위 갱신 · [시안 폴더](../assets/concept-src/HUD-01/)

## B 단일안 전달본

강화 화면과 보상 팝업의 슬롯 4칸은 한지 위 먹색 도형과 작은 적갈색 표식으로 통일했다. 아래 7개가 이번 전달 파일이다. 이전 A/B 비교 기록은 아래에 보존했다.

| 파일 | 사용처 |
|---|---|
| [upgrade-B.png](../assets/concept-src/HUD-01/upgrade-B.png) | 824×1720 강화 화면, 한지색 스킬 슬롯 포함 |
| [idle-reward-B.png](../assets/concept-src/HUD-01/idle-reward-B.png) | 824×1720 방치 보상. 7시간 4분, 250A, 보석 14, 받기 버튼 |
| [style-guide-B.png](../assets/concept-src/HUD-01/style-guide-B.png) | 748×1020 구현 가이드. B 전용 색상·타이포·컨트롤 상태 |
| icon-B-shuriken.png · icon-B-shadow.png · icon-B-flash.png · icon-B-aura.png | 각각 192×192. 수리검·그림자·일섬·살기 순서 |

제작 지시는 기존 B 강화 화면 구조를 유지하고 팝업·가이드·슬롯을 같은 한지색과 먹선으로 맞추는 것이었다. 아이콘과 팝업은 직접 설계한 도형을 Canvas로 렌더링했다. B 화면 두 장과 가이드, 아이콘 넷을 축소해서 한글·보상값·슬롯 배열을 확인했다.

## 최초 A/B 비교 기록

| PNG | 후보 및 사용처 | 제작 지시와 육안 확인 |
|---|---|---|
| [upgrade-A.png](../assets/concept-src/HUD-01/upgrade-A.png) | A · 평면 벚꽃 마을 / 강화 탭 | 남색 칠기 바탕, 황동빛 구매 버튼, 8px 둥근 모서리. 밝은 버튼이 오른쪽에 한 줄로 모인다. |
| [upgrade-B.png](../assets/concept-src/HUD-01/upgrade-B.png) | B · 수묵 벚꽃 마을 / 강화 탭 | 한지색 바탕, 먹색 글자, 인주색 버튼, 2px 모서리. 장 제목의 명조와 작은 본문 고딕을 구분했다. |
| [idle-reward-A.png](../assets/concept-src/HUD-01/idle-reward-A.png) | A · 방치 보상 팝업 | 어두워진 게임 위에 보상 카드를 배치했다. 시간 7시간 4분, 골드 250A, 보석 14, 받기 버튼을 확인했다. |
| [style-guide-AB.png](../assets/concept-src/HUD-01/style-guide-AB.png) | A/B · 구현 가이드 1장 | 각 후보의 HEX, 구매 가능·불가·눌림 상태, 카드·탭·처치 바, 서체 후보, 테두리 및 질감 표현을 좌우로 배치했다. |

## 구현 메모

- 폰 목업은 412×860 CSS px를 가정한 2배 출력(824×1720). 위에서부터 자원과 설정, 스테이지·전투력, 처치 바·보스 도전, 전투, 스킬 슬롯, 탭 5개, 강화 목록과 구매 모드를 배치했다. 표시된 재화·레벨·비용은 예시 값이다. 목록은 스크롤 영역에 들어가며 목업에는 위쪽 5행이 보인다.
- 전투 그림은 ART-01의 두 벚꽃 마을 전투 장면을 공유한다. 슬롯은 [ART-01 원본 폴더](../assets/concept-src/ART-01/)의 `icon-shuriken.png`, `icon-shadow.png`, `icon-flash.png`, `icon-aura.png`를 사용한다. 스킬 이름 순서는 수리검 난무, 그림자 난무, 일섬, 살기.
- A안은 강조 `#F6BA80` 위에 `#342437`, B안은 `#963D38` 위에 `#FFF6E7` 글자를 쓴다. 비활성은 별도 바탕과 글자색을 함께 적용한다. 눌림은 색 변경과 1px 수직 이동을 조합한다.
- 카드는 1px 실선, 탭은 바닥선, 진행 바는 단색 채움과 균등 눈금이다. 팝업 헤더의 작은 사선은 `repeating-linear-gradient`로 옮길 수 있다. 안내 도판·팝업 상단만 질감을 주고 작은 본문 아래는 단색으로 둔다.
- 한국어 본문은 Noto Sans KR 계열, B안의 장 제목은 Noto Serif KR 계열을 제안한다. 목업 렌더링에는 로컬 Apple SD Gothic Neo와 AppleMyungjo를 사용했다. 숫자는 고정폭 숫자 스타일을 사용할 수 있다.

## 출처 및 확인 범위

전투 배경은 ART-01에서 생성한 OpenAI 내장 ImageGen 원본을 사용했다. [배경 프롬프트 및 출처 기록](ART-01-image.md). HUD 배치, 한글 텍스트, 도형, 아이콘과 버튼 상태는 이 작업에서 직접 설계하고 Canvas로 렌더링했다. 외부 UI 템플릿이나 폰트 파일을 포함하지 않았다.

최종 PNG에서 두 안의 한국어·탭 순서·퀘스트 알림 점·스킬 4칸·구매 모드·팝업 보상 수치와 가이드 색상값을 육안으로 확인했다. HTML/CSS 적용, 실기기 터치와 스크롤 동작은 아직 검증 전이다.
