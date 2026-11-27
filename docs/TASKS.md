# TASKS — ddooby-slayer

> 세션 시작 시 **§0을 먼저 읽고** 이어서 진행한다. 세션 종료 시 claude-main이 §0을 갱신한다.
> 상태: `대기` / `진행` / `리뷰` / `보류` / `완료`. 담당: claude-1, claude-2(구현), codex-main(리뷰), codex-design(시안), 사용자(결정).

## §0 진행 현황 · 다음 작업 (2026-11-27)

- 기준선: `8978670`(커밋됨) + 미커밋 전투 개선·닌자 임시 테마. **BASE-01 리뷰 `지적 있음`**(중간 1: 수리검 방향, 낮음 1: 사전 할당 풀 색상) → claude-1 수정 중 → codex-main 재리뷰 → 기준선 커밋.
- ART-01 선택 완료: **B 수묵화 + 캐릭터 시트 확정**. HUD-01 선택 완료: **B 한지와 먹선**. → `docs/DESIGN.md`
- codex-design: ART-01b(수묵 배경 층 분리) 제작 중.
- BASE-01-fix 완료(claude-1, BattleScene.ts만) → **codex-main 재리뷰 1 진행 중**.
- HUD-01b 지시서 준비 완료(`.codex-out/HUD-01b-request.md`) — hud.ts·style.css·index.html이 미커밋 기준선과 겹쳐서 **기준선 커밋 후** claude-2에 전달.
- 사용자 우선순위(2026-11-27): **HUD-01, PERF-01 먼저.** HUD-01 시안은 codex-design이 ART-01 다음에 제작, PERF-01은 기준선 커밋 직후 claude-1에 위임.

## §1 진행 중

| ID | 내용 | 담당 | 상태 | 선행 | 완료 기준 |
|---|---|---|---|---|---|
| BASE-01 | 미커밋 작업(협공·돌진·연타·래그돌·부분 히트스톱·줌·닌자 임시 테마) 독립 리뷰 → 기준선 커밋 | codex-main → claude-1(수정) | 진행(지적 수정) | — | `.codex-out/BASE-01-review.md` 통과(또는 지적 수정 후 재리뷰 통과), AC-1·2 통과 |
| ART-01 | 닌자·어쌔신 아트 시안: 스타일 2안, 챕터 배경 5, 캐릭터 시트, 스킬 이펙트 4, (선택) 아이콘 | codex-design → 사용자 | 완료(B·캐릭터 확정) | — | `.codex-out/ART-01-image.md` + `assets/concept-src/ART-01/`, 사용자 선택 |
| HUD-01a | 하단 HUD 닌자 테마 시안 2안 + 스타일 가이드 (`.codex-out/HUD-01-request.md`) | codex-design → 사용자 | 완료(B 선택) | ART-01 | `.codex-out/HUD-01-image.md`, 사용자 선택 |
| ART-01b | 수묵화 배경 층 분리(sky/far/mid/near/ground) × 챕터 5 + 던전 2 (`.codex-out/ART-01b-request.md`) | codex-design | 진행 | ART-01 | `.codex-out/ART-01b-image.md`, 가로 반복 이음새 확인 |
| DOC-01 | 협업 문서 정비: AGENTS, CLAUDE(작업 흐름 포함), SPEC, TASKS, DESIGN | claude-main + 사용자 | 진행 | — | 사용자 확인 |

## §2 백로그 (우선순위는 사용자 결정)

| ID | 내용 | 담당(예정) | 상태 | 선행 |
|---|---|---|---|---|
| ART-02 | 선택된 시안 반영: 배경 레이어·캐릭터·이펙트를 시안 기준으로 구현 | claude-1(배경·BootScene) / claude-2(캐릭터·이펙트·stickman/BattleScene 스킬부) | 대기 | ART-01 선택 |
| SFX-01 | 효과음 (Web Audio 절차 생성 또는 무료 에셋) | claude-1 | 제안 | — |
| HUD-01b | B 시안 HUD 구현 + 스킬 아이콘 PNG (`.codex-out/HUD-01b-request.md`) | claude-2 | 대기 · **우선** | BASE-01 커밋 |
| PRES-01 | 환생·영구 재화·유물 루프 (기획부터) | claude-main 기획 → claude-1/2 | 미정 | 사용자 결정 |
| BAL-01 | 보석·골드 수급 점검, 밸런스 시뮬레이션에 퀘스트·던전 반영 | claude-1 + codex-main 리뷰 | 제안 | 플레이 피드백 |
| PERF-01 | 이펙트 이미지 객체 풀링(파편·링·베기 선·연막·잔상), 실기기 프레임 재측정 | claude-1 | 대기 · **우선** | BASE-01 커밋 |

## §3 완료

| ID | 내용 | 커밋 |
|---|---|---|
| MVP | 자동 전투·강화·스킬·장비·방치 보상·Android | `9aa0013` |
| SAVE | 변경 후 2초 이내 저장 | `1519c59` |
| DOC-0 | 학습 가이드·장르 설계 노트 | `67df9dd` |
| FEAT-1 | 스틱맨 비주얼, 퀘스트, 던전, 꾹 누르기 | `8978670` |
