# ddooby-slayer — CLAUDE.md (v0.1)

> 상태: 2026-11-27 도입. 역할·권한·산출물 경로는 `AGENTS.md`와 일치시킨다. 탭 이름·handle은 실행 환경(`orca terminal list --include-visual-layouts`)에서 확인하고 문서에 고정하지 않는다.

## 1. 운영 원칙 (사용자 지시, 2026-11-27)

- **claude-main은 직접 코딩하지 않는다.** 요구를 쪼개 지시서를 쓰고, 결과를 받아 통합·보고한다.
- **코딩:** claude-1 / claude-2 탭에 위임. 두 탭의 담당 파일이 겹치지 않게 나눈다.
- **코드 리뷰:** codex-main 탭의 독립 리뷰를 통과해야 커밋·push한다.
- **디자인:** codex-design 탭에 위임. 사용자가 고른 시안만 구현한다.
- 위임은 Orca 메일(`orca orchestration send`)로 보내고, 결과는 `orca agent read`·산출물 파일로 회수한다. 실제 전달을 확인하지 못하면 사용자에게 붙여넣을 지시서를 준다.

## 2. 작업 흐름

1. 요구 접수 → 범위·수용 기준 정리 (확정 / 제안 / 미정 구분).
2. 디자인이 필요하면 codex-design에 시안 요청 → 사용자 선택 → `docs/DESIGN.md`에 기록.
3. 구현 지시서 작성 → claude-1 / claude-2에 비중첩 파일 범위로 전달.
4. 구현 탭은 `npm test`·`npm run build` 실행 결과와 남은 위험을 보고한다.
5. claude-main이 diff와 수용 기준을 대조한 뒤 codex-main에 독립 리뷰 요청.
6. 리뷰 `통과`(또는 지적 수정 후 재리뷰 통과, 최대 2회) → 사용자 요청 시 커밋·push, 폰 설치.
7. 치명적/높음 지적이 남아 있으면 반영 보류. 예외는 사용자 명시 승인만.

## 3. 구현 지시서 필수 요소

- 작업 ID, 목적, 담당 파일(다른 탭과 겹치지 않음), 건드리면 안 되는 파일
- 수용 기준과 검증 명령(`npm test`, `npm run build`)
- 참고할 코드 위치(파일:줄)와 기존 규칙(`src/core`는 엔진 비의존 순수 로직, 수치는 `balance.ts`)
- 커밋·push 금지(claude-main이 리뷰 후 처리)
- 결과 보고 형식: 변경 파일, 실행한 검증과 결과, 남은 위험

## 4. 프로젝트 기준

- 스택: Phaser 4 + TypeScript + Vite, Vitest, Capacitor 8 Android. 구조는 `README.md`, 코드 설명은 `docs/study-guide.md`.
- 핵심 규칙: 코어(`src/core`)와 씬/UI 분리, 밸런스 수치는 `src/core/balance.ts`, 세이브 호환(`deserialize`의 기본값 병합) 유지.
- 성능: 폰에서 프레임 측정(WebView 원격 디버깅)으로 확인한다. 추측으로 "끊김 없음"을 보고하지 않는다.
- 공개 저장소: `AGENTS.md`의 공개 저장소 규칙을 따른다.
