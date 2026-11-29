# ART-02b 요청 · 캐릭터 시트 모양 반영 (claude-2)

- 요청자: claude-main · 2026-11-29
- 저장소: `/Users/ddooby/Desktop/Ddooby/projects/ddooby-slayer`, 브랜치 `main`, 기준 커밋 `20bb0a7`
- 작업 폴더에 사용자의 미커밋 변경(`capacitor.config.ts`, `android/.../strings.xml`)이 있다. **건드리지 말 것.**
- 동시 진행: claude-1이 ART-02a(`src/scenes/BootScene.ts`, `src/scenes/BattleScene.ts`, `src/assets/bg/`)를 작업한다. 적·영웅의 **몸 색은 claude-1이 BattleScene에서 정한다**(종류별 고정 색).
- 먼저 읽을 것: `CLAUDE.md`, `docs/DESIGN.md`(영웅·적 행), 시트 `assets/concept-src/ART-01/chars-hero-sheet.png`, `chars-enemy-sheet.png`, 참고 `battle-B-sakura.png`

## 담당 파일

- 수정 가능: `src/scenes/stickman.ts`, `src/scenes/ragdoll.ts`, `src/style.css`(아래 6번 한 가지만)
- 건드리지 말 것: `src/scenes/BattleScene.ts`, `src/scenes/BootScene.ts`, `src/ui/*`, `index.html`, `src/core/*`, 문서, `assets/`

## 할 일

1. **몸 형태:** 시트처럼 팔다리·몸통을 두껍고 끝이 둥글게(지금 `thickness` 기본 5 → 시트 비율에 맞게). 뒤쪽 팔다리는 지금처럼 어둡게가 아니라 시트처럼 **한 톤 밝고 채도 낮은 색**으로 깊이 표현. 관절 길이 상수(`stickman.ts:45-50`)는 가급적 유지 — 타격 위치(가슴 = 루트에서 위로 68×scale)와 래그돌이 이 길이에 맞춰져 있다. 바꾸면 이유를 보고.
2. **영웅(`head: 'hood'`, 무기 `sword`):** 둥근 머리 + 밝은 청회색 **눈가리개 띠**(흰 반짝임 한 점), 목에 빨간 감는 천, 허리에 빨간 띠, **크고 넓게 휘날리는 머플러**(선 몇 개가 아니라 면으로 채운 띠 — 위쪽 빨강, 아래쪽 어두운 빨강, 달릴 때 길어지고 물결침). 카타나는 긴 밝은 칼날 + 어두운 외곽선, 금색 코등이, 어두운 손잡이.
3. **적 4종 장식(몸 색과 별개로 그리는 포인트 색):**
   - `jingasa` 삿갓 창병: 넓은 황토 삿갓 + 어두운 테, 삿갓 그늘 아래 눈 반짝임.
   - `mask` 복면 닌자: 밝은 청록 눈가리개 띠, 허리띠.
   - `kabuto` 투구 사무라이: 남보라 투구 + 금색 초승달 뿔 장식, 눈가리개.
   - `horns` 오니: 크림색 큰 뿔, 주황 눈가리개/눈, 주황 허리띠. `kanabo`는 어두운 몸통에 금색 징.
   - 창(spear)·쿠나이(kunai)·카타나도 시트 모양에 맞게 다듬기.
4. **기존 API 유지:** `Pose`, `play`, `mode`, `freeze`, `ghost`, `ragdollSnapshot`, `setFacing`, `setGlow`, `tint`, `flash`, `spin`, `weaponTip` — BattleScene이 그대로 쓴다. 잔상(ghost)·피격 번쩍임(flash)·살기 색(tint)에서도 새 장식이 단색으로 자연스럽게 칠해지는지 확인.
5. **래그돌(`ragdoll.ts`):** 죽은 뒤 모양도 새 두께·뒤쪽 팔다리 톤에 맞춘다(머리 장식은 생략해도 됨 — 생략했다면 보고).
6. **`style.css` 한 가지:** 처치 진행 바의 라벨("보스 도전 가능", "8 / 16")이 눈금선과 겹쳐 읽기 어렵다(실기기 캡처에서 확인). 라벨이 눈금 위에서 읽히도록 수정(라벨 배경/외곽선 또는 라벨 영역 눈금 숨김).
7. **성능:** 매 프레임 다시 그리는 리그다. 머플러 등은 점 수가 적은 다각형으로(점 몇십 개 이내). 

## 수용 기준

- 브라우저 캡처로 시트와 비교: 영웅 6동작(대기·달리기·가벼운 베기·점프 내려베기·찌르기·발차기 — `HERO_SWINGS`/`HEAVY_MOVES` 포즈), 적 4종, 잔상·래그돌 1장씩. 캡처 경로 보고(예: `.codex-out/ART-02b-shots/`).
- 전투 수치·타격 위치·연출 타이밍 변화 없음. `npm test` 32/32, `npm run build` 성공.
- 실기기: 폰이 연결돼 있고 화면이 켜져 있으면 8초 프레임 측정(방법은 `.codex-out/PERF-01-request.md`). 아니면 "미실행". claude-1과 동시에 설치하지 않도록, 측정은 claude-1 보고 이후 claude-main이 따로 할 수도 있다 — 폰이 바쁘면 건너뛸 것.

## 금지

- 커밋·push 금지. 범위 밖 리팩터링 금지.

## 결과 보고

claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 `orca orchestration send`로: 변경 파일, 바뀐 두께·색 값, 시트와 다른 점과 이유, 캡처 경로, 검증 결과, 남은 위험.
