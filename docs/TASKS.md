# TASKS — ddooby-slayer

> 세션 시작 시 **§0을 먼저 읽고** 이어서 진행한다. 세션 종료 시 claude-main이 §0을 갱신한다.
> 상태: `대기` / `진행` / `리뷰` / `보류` / `완료`. 담당: claude-1, claude-2(구현), codex-main(리뷰), codex-design(시안), 사용자(결정).

## §0 진행 현황 · 다음 작업 (2026-11-30)

- push 완료: `97725a6`까지(BOSS-01, BAL-02, SIZE-01, BOSS-02). 실기기 74~77fps, 끊김 0.
- GEAR-01 push 완료(`436f988`).
- VIEW-01(내려다보는 구도 + 다대일, 크기 동일·쪽별 번갈아 공격) 재리뷰 2 통과 → 커밋(미push).
- VIEW-01 push 완료(`46ddcf9`).
- 시안 선택: ART-03 A + 이펙트 8종, HUD-02a B → HUD-02b(`40f48fc`)·ART-03b(`2093d37`) push 완료.
- GEAR-ART-02 완료(장비 아이콘 A + 이름 변경, 리뷰 재리뷰 2 통과). 다음 우선순위는 사용자 결정 대기(SFX-01·PRES-01·BAL-01).
- GEAR-UI-02 완료(재리뷰 2: 낮음 1건만 남음, 후속 정리 후보). WPN-02·03·02b·03b·03c 완료·push(e53bd5b). 폰 설치·실기 확인 2026-12-03: WebView 157 컨테이너 쿼리 OK, 384×796·하단 inset 0, 장비 목록 94.7px(카드 1줄+일부), 71fps·jank 0. 무기 계열별 fps 편차(검 59~68, 봉·클로 52~58) 관측 → PERF-WPN-01(계열 먹 도장 합성) 후 클로 69.7fps·jank 0(2026-12-04). 단발 측정 편차 ±10fps 주의. 이후 백로그(SFX-01, PRES-01, BAL-01) 사용자 결정.

## §1 진행 중

| ID | 내용 | 담당 | 상태 | 선행 | 완료 기준 |
|---|---|---|---|---|---|
| BASE-01 | 미커밋 작업(협공·돌진·연타·래그돌·부분 히트스톱·줌·닌자 임시 테마) 독립 리뷰 → 기준선 커밋 | codex-main → claude-1(수정) | 완료 `359ef65` | — | `.codex-out/BASE-01-review.md` 통과(또는 지적 수정 후 재리뷰 통과), AC-1·2 통과 |
| ART-01 | 닌자·어쌔신 아트 시안: 스타일 2안, 챕터 배경 5, 캐릭터 시트, 스킬 이펙트 4, (선택) 아이콘 | codex-design → 사용자 | 완료(B·캐릭터 확정) | — | `.codex-out/ART-01-image.md` + `assets/concept-src/ART-01/`, 사용자 선택 |
| HUD-01a | 하단 HUD 닌자 테마 시안 2안 + 스타일 가이드 (`.codex-out/HUD-01-request.md`) | codex-design → 사용자 | 완료(B 선택) | ART-01 | `.codex-out/HUD-01-image.md`, 사용자 선택 |
| ART-01b | 수묵화 배경 층 분리(sky/far/mid/near/ground) × 챕터 5 + 던전 2 (`.codex-out/ART-01b-request.md`) | codex-design | 완료 `04453b5` | ART-01 | `.codex-out/ART-01b-image.md`, 가로 반복 이음새 확인 |
| AWAKE-01 | 포그라운드 동안 화면 꺼짐 방지 (`.codex-out/AWAKE-01-request.md`) | claude-1 → codex-main | 완료 | — | 실기기 dumpsys 증거, 백그라운드 시 해제 |
| BOSS-01 | 보스 일반 크기 + 노란 망토 (`.codex-out/BOSS-01-request.md`) | claude-2 → codex-main | 완료 `2417d26` | — | 캡처, 보스 거리 정상 |
| BAL-02 | 보스까지 24마리, 진행 속도 유지 (`.codex-out/BAL-02-request.md`) | claude-1 → codex-main | 완료(B안) | — | 시뮬 전/후 ±15% |
| SIZE-01 | 영웅을 일반 적 크기(1.23)로 + 관련 좌표 정리 (`.codex-out/SIZE-01-request.md`) | claude-2 → codex-main | 완료(재리뷰 1 통과) | — | 캡처, 수치 불변 |
| BOSS-02 | 보스 망토 6색 순환 (`.codex-out/BOSS-02-request.md`) | claude-2 → codex-main | 완료 | SIZE-01 | 6색 캡처 |
| GEAR-01 | 장비 일괄 강화 + 잠금 (`.codex-out/GEAR-01-request.md`) | claude-1 → codex-main | 완료(재리뷰 2 통과) | — | 테스트·캡처 |
| VIEW-01 | 살짝 내려다보는 구도 + 다대일(한쪽 2~3마리 동시) (`.codex-out/VIEW-01-request.md`) | claude-2 → codex-main | 완료(재리뷰 2 통과) | — | 캡처, 수치 불변 |
| ART-03 | 캐릭터·이펙트 붓 터치화 시안 2안 (`.codex-out/ART-03-HUD-02-request.md`) | codex-design → 사용자 | 완료(A 선택) | — | 사용자 선택 |
| HUD-02a | HUD 닌자 소품(두루마리·낙관·표창) 시안 2안 (같은 요청서) | codex-design → 사용자 | 완료(B 선택) | — | 사용자 선택 |
| ART-03b | 캐릭터 붓 터치 A + 붓 획 이펙트 8종 구현 (`.codex-out/ART-03b-request.md`) | claude-2 → codex-main | 완료(재리뷰 2 통과) | ART-03 | 캡처, 폰 프레임 |
| HUD-02b | HUD 닌자 소품 B 구현 (`.codex-out/HUD-02b-request.md`) | claude-1 → codex-main | 완료(리뷰 통과) | HUD-02a | 412·360 캡처 |
| GEAR-ART-01 | 장비(무기·방어구) 채색 아이콘 시안 2안 (`.codex-out/GEAR-ART-01-request.md`) | codex-design → 사용자 | 완료(A 선택) | — | 사용자 선택 |
| GEAR-ART-02 | 장비 아이콘 A 구현 + 장비 이름 변경 (`.codex-out/GEAR-ART-02-request.md`) | claude-1 | 완료 | GEAR-ART-01 | 412·360 캡처, 이름 테스트 |
| GEAR-UI-01 | 장비 탭 좌우 분할(실루엣 슬롯 + 라디오 필터 목록, 귀걸이·반지 자리) 시안 (`.codex-out/GEAR-UI-01-request.md`) | codex-design | 완료(A 선택) | GEAR-ART-02 | 2안 412·360 목업 |
| GEAR-UI-02 | 장비 탭 A안 구현 (`.codex-out/GEAR-UI-02-request.md`) — 남은 낮음 1건: 패널 300px 압축 경계에서 목록 높이 ~23px 역전(두 줄 유지) | claude-1 | 완료 | GEAR-UI-01 | 412·360 캡처, 필터·슬롯 동작 |
| WPN-01 | 무기 3계열(검·봉·클로) + 장착 무기별 주인공 외형·모션 시안 (`.codex-out/WPN-01-request.md`) | codex-design | 완료(재구성안, 그대로 합산) | GEAR-UI-02 | 계열안·아이콘·포즈 시트·UI 목업 |
| WPN-02 | 무기 3계열 코어·세이브 이관·소환·장비 UI 칩 (`.codex-out/WPN-02-request.md`) | claude-1 | 완료(재리뷰 2 통과. 소환 제목·설명·보유 수 상시 숨김은 UX 후속 검토) | WPN-01 | 이관 테스트, 412·360 캡처 |
| WPN-03 | 장착 계열별 주인공 외형·모션·궤적 (`.codex-out/WPN-03-request.md`) | claude-2 | 완료(재리뷰 2: 중간 1·낮음 1 남음 → WPN-03b) | WPN-01 | 계열별 포즈 캡처, 타이밍 불변 |
| WPN-03b | WPN-03 잔여: 히트스톱 중 외형 해제 타이머가 마지막 포즈 전에 장착 무기로 바꿈(중간, `BattleScene.ts:1053,1071`), `scene.restart()` 뒤 seqLook·shownLook 캐시 잔존(낮음, `:189–191,222–229`), `style.css` 끝 빈 줄 | claude-2 | 완료(재리뷰 2: 중간 1 남음 → WPN-03c) | WPN-03 | 마지막 포즈 종료 시 외형 동기화, 타이밍 불변 |
| WPN-03c | WPN-03b 잔여(중간): 연타 초반 대상 전멸·골드 던전 전환 뒤 이미 예약된 후속 `dashStrike`가 대상 검사 전 `applyLook(look)`으로 옛 무기를 다시 그림, 다음 공격까지 남음 (`BattleScene.ts:842–843,891–893,980–985,1024–1037`) | claude-2 | 완료(리뷰: 낮음 1 남음 — 강제 중첩 두 공격 + 전장 초기화 시 이전 공격 콜백이 옛 무기 복원, 일반 자동 공격 발생 미확인. 후속 후보: 전장 세대 기록) | WPN-03b | 취소된 후속 타격은 외형 미적용, 24조건 불변 |
| WPN-02b | 장비 탭 통합 줄에 보유 수 짧게 복원(사용자 결정 2026-12-03) (`.codex-out/WPN-02b-request.md`) | claude-1 | 완료(재리뷰 1 통과. 소환 버튼 히트 23px·큰 하단 inset 목록 부족은 실기 확인 대상) | WPN-02 | 목록 높이 불변 재측정, 412·360 캡처 |
| PERF-WPN-01 | 봉·클로 피격 먹 도장 합성(봉 2→1, 클로 3→1) (`.codex-out/PERF-WPN-01-request.md`) | claude-2 | 완료(리뷰 낮음 2 남음: 합성 도장 겹침 알파 약 23% 옅음, 확대 중 획 간격 최대 1.65px — 게임 화면 시각 승인 대상) | WPN-03 | 폰 클로 69.7fps |
| HIT-01 | 적 공격은 주인공이 사거리 안에 있을 때만 맞음 — 대시로 멀리 가 있으면 빗나감(사용자 A안 2026-12-04): 반대편 24px 초과 또는 적과의 거리 > 슬롯 정지 거리+40이면 빗나감, 회색 "빗나감" 22px (`.codex-out/HIT-01-request.md`) | claude-2 | 완료(재리뷰 1 통과, 난이도 하락폭 미측정) | - | 폰 미확인 |
| ACT-A2 | 피해 시점을 동작 프레임 이벤트로(타이머 제거, 체감 타이밍 ±1프레임) (`.codex-out/ACT-A2-request.md`) | claude-2 | 완료(리뷰 중간 1 남음: 골드 던전 종료 정리 타이머와 적 타격 마커가 같은 스텝에 만료되면 타격이 먼저 실행 — 정리·취소와 타격 순서 통합, ACT-A3 때 처리). 폰 설치 2026-12-08: 71.3fps·jank 0(실행 직후 첫 측정 41.5는 워밍업) | - | 비교 표 |
| ACT-A5a | 회피 스탯 코어·강화 행(해금 10, 0.15%p×200=상한 30%, 비용 150×1.1^lv, 저장값 정규화) (`.codex-out/ACT-A5a-request.md`) | claude-1 | 완료(재리뷰 1 통과, 전투 연동은 ACT-A3 이후) | - | 테스트·캡처 |
| ACT-DES | 원거리·돌진 적, 보스 패턴 3종, 무기별 마무리 일격 시안 2안 (`.codex-out/ACT-DES-request.md`) | codex-design → 사용자 | 완료(추천 조합 선택 2026-12-07) | - | 사용자 선택 |
| ACT-A34c | 새 적 2종·보스 패턴 수치와 출현 규칙(코어) (`.codex-out/ACT-A34c-request.md`) | claude-1 | 완료(리뷰 낮음 3 남음: 근접 maxPerWave 계약, shouldEnrage가 HP 0에도 참 — 씬은 살아 있는 보스만 호출, 시뮬 ±10%는 고정 가정 한정 — ACT-A3/A4 통합 때 실측) | ACT-A5a | 테스트·시뮬 ±10% |
| ACT-A3 | 원거리·돌진 적 씬 구현, 회피 전투 연동, A2 던전 종료 지적 해결 (`.codex-out/ACT-A3-request.md`) | claude-2 | 완료(재리뷰 2: 중간 1 근거리 수리검 속도 보정 경계, 낮음 2 빗나감 후 풀 반환 300ms 지연·교차 검사 배열 할당 → ACT-A3d). 폰 2026-12-08 스테이지 146(원거리·돌진 등장) 72.9fps·jank 0 | ACT-A2, ACT-DES | 캡처·브라우저 재현 |
| ACT-A3d | ACT-A3 재리뷰 2 잔여 지적 정리(수리검 등속, 빗나감 즉시 반환, 교차 검사 무할당) (`.codex-out/ACT-A3d-request.md`) | claude-2 | 완료(리뷰 낮음 1: segHitsBox 구조분해 교환 배열 → ACT-A4에서 정리) | ACT-A3 | 브라우저 재현 |
| ACT-A4 | 보스 패턴 3종 씬 구현(내려찍기·졸개 소환·광폭화, 스테이지 보스만) (`.codex-out/ACT-A4-request.md`) | claude-2 | 완료(codex 리뷰 1 → 수정 1·2, 재리뷰 1·2는 codex 사용 한도로 claude-main 대리 — 사용자 승인 2026-12-08. 보스전 +0~3.7%, 내려찍기 자동 전투 회피 0%) | ACT-A3 | 브라우저 재현 |
| ACT-A4b | 보스 패턴 첫 발동 앞당김(내려찍기 5→1.5s, 소환 8→3s; 폰 145 보스전 3.6s에 패턴 0회) (`.codex-out/ACT-A4b-request.md`) | claude-2 | 완료(claude-main 확인. 20초 보스전 받은 피해 10→13) | ACT-A4 | 브라우저 재현 |
| ACT-A6 | 무기별 마무리 일격 (검 발도 일섬·봉 회전 올려치기·클로 X자) | claude-2(씬) | 완료(2026-12-08, codex-main 재리뷰 1 통과. 마지막 적·보스 처치 강타에만, 수치·rng 불변) | ACT-A4 | - |
| DOC-01 | 협업 문서 정비: AGENTS, CLAUDE(작업 흐름 포함), SPEC, TASKS, DESIGN | claude-main + 사용자 | 진행 | — | 사용자 확인 |

## §2 백로그 (우선순위는 사용자 결정)

| ID | 내용 | 담당(예정) | 상태 | 선행 |
|---|---|---|---|---|
| ART-02a | 수묵 배경 레이어 연결·WebP·장소별 로드/해제·적 고정 색 (`.codex-out/ART-02a-request.md`) | claude-1 → codex-main | 완료 `87532c9` | ART-01b |
| ART-02b | 캐릭터 시트 모양(두께·눈가리개·머플러·적 장식)·래그돌·진행 바 라벨 (`.codex-out/ART-02b-request.md`) | claude-2 → codex-main | 완료(지적 1 = 사용자 결정으로 종결) | ART-01 |
| SFX-01 | 효과음 (Web Audio 절차 생성 또는 무료 에셋) | claude-1 | 제안 | — |
| HUD-01b | B 시안 HUD 구현 + 스킬 아이콘 PNG (`.codex-out/HUD-01b-request.md`) | claude-2 → codex-main | 완료(리뷰 통과) | BASE-01 커밋 |
| PRES-01 | 환생·영구 재화·유물 루프 (기획부터) | claude-main 기획 → claude-1/2 | 미정 | 사용자 결정 |
| BAL-01 | 보석·골드 수급 점검, 밸런스 시뮬레이션에 퀘스트·던전 반영 | claude-1 + codex-main 리뷰 | 제안 | 플레이 피드백 |
| PERF-01 | 이펙트 이미지 객체 풀링(파편·링·베기 선·연막·잔상), 실기기 프레임 재측정 (`.codex-out/PERF-01-request.md`) | claude-1 → codex-main | 완료 `4c0aeb7`, 실기기 63fps·끊김 0 | BASE-01 커밋 |

## §3 완료

| ID | 내용 | 커밋 |
|---|---|---|
| MVP | 자동 전투·강화·스킬·장비·방치 보상·Android | `9aa0013` |
| SAVE | 변경 후 2초 이내 저장 | `1519c59` |
| DOC-0 | 학습 가이드·장르 설계 노트 | `67df9dd` |
| FEAT-1 | 스틱맨 비주얼, 퀘스트, 던전, 꾹 누르기 | `8978670` |
