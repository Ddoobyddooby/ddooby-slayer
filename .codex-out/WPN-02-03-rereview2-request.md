# WPN-02 + WPN-03 재리뷰 2 (codex-main) — 마지막

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `19cd997` + 작업 트리. 지시서 `.codex-out/WPN-02-fix2-request.md`, `.codex-out/WPN-03-fix2-request.md`.
- 결과: `.codex-out/WPN-02-03-review.md`에 `## 재리뷰 2` 추가(첫 줄에 `통과`/`지적 있음`). 역할: 독립 리뷰, 코드 수정·커밋 금지.

## 1. WPN-02 fix2 (claude-1, `src/style.css`만)

- 높이별 모드 전환을 없애고 통합 배치(소환 줄+하단 버튼 한 줄, '보유 장비' 제목 접기)·300px 압축을 모든 높이에 적용. 소환 한 줄 설명(min-height:360) 제거. 소환 1회/10회 버튼을 한 줄(이름+가격)로 36→25px.
- claude-1 측정 `.codex-out/WPN-02-fix2-sweep.js`: 412·360폭 × 높이 720~900 1px, 감소 0개, 최소 54.9px(412×720)/74.3px(360×720). 캡처 `.codex-out/WPN-02-shots/fix2-*`.
- 확인: 역전 0개 재측정, 첫 카드 행 완전 노출, 네 버튼 동작, 좌측 슬롯·합계 겹침·가로 넘침 없음.
- **판단 요청:** 이제 모든 높이에서 '장비 소환' 제목·설명·'보유 장비 N개'가 안 보임, 큰 화면에서 소환 버튼이 가로로 늘어남. 사용성 손실이 치명/높음인지, 낮음으로 기록 가능한지.

## 2. WPN-03 fix2 (claude-2, `src/scenes/BattleScene.ts`만)

- `seqLook` 추가: 콤보 시작 시 설정, 마지막 dashStrike 포즈 종료·조기 반환(대상 없음/범위 밖)·영웅 사망 시 `endSeqLook()`으로 해제하며 현재 장착 외형 적용. `castSkill`은 seqLook이 있으면 applyLook 생략.
- claude-2는 일반타 1건만 브라우저 재현(`fix2-hit.png`). **재리뷰 1의 두 시나리오(원 타깃 제거 후 교체 대상 일반타, 검 강타 중 봉 장착+수리검)를 직접 재현**해 피격 순간 획 계열 = 그림 계열인지 확인.
- 확인: seqLook이 해제되지 않고 남는 경로(장면 재시작·탭 전환·delayedCall 취소·보스 진입/수정 던전 전환), 해제 후 외형이 현재 장착과 일치, 24조건 타이밍·피해·대상 불변.

## 공통

claude-main 확인: vitest 53/53, tsc 0, vite build OK. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
