# WPN-03b 재리뷰 1 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `e6f79b2` — `git diff e6f79b2 -- src/scenes`. 지시서 `.codex-out/WPN-03b-fix1-request.md`.
- 결과: `.codex-out/WPN-03b-review.md`에 `## 재리뷰 1`(첫 줄 `통과`/`지적 있음`). 남은 재리뷰는 이번 포함 2회.
- 범위 주의: `src/ui`·`src/style.css` 변경은 WPN-02b(별도 리뷰), 이번 범위 아님.

## 변경 (claude-2, BattleScene.ts만)

- `seqLook` → `LookHold{look,hit,pose}`. 마지막 dashStrike의 예약 피격 처리 완료(hit) AND 마지막 포즈 종료/대체(pose, play onEnd) 둘 다 충족 시 `releaseHold`가 장착 외형으로 복귀. 피격 취소(대상 소멸·사망·범위 밖)는 즉시 hit 해제.
- `syncLook()`: 홀드 없을 때만 적용, `hero.frozen`이면 `lookDirty`로 미루고 update 첫머리에서 동결 해제 후 적용. castSkill은 syncLook 사용.
- 중첩: 새 heroAttack은 미해제 홀드의 look을 상속하고 새 홀드가 대체.
- claude-2 검증: 24조건 core 직접 실행 통과, 강타 중 수리검·히트스톱 중 수리검 브라우저 재현 통과. 사망/대상 소멸은 코드 경로로만 확인. 남은 위험: 동결 해제 프레임에 1프레임 구 무기 가능.

## 확인 요청

1. 지난 지적 1·2 재현과 강제 중첩 재현.
2. 홀드가 영원히 남는 경로(hit 콜백 미호출: 대상 소멸·사망·장면 종료·보스/던전 전환, pose onEnd 미호출) — 장착 변경이 영구히 반영 안 되는지.
3. look 상속 규칙 때문에 새로 장착한 계열이 다음 새 공격에 반영되지 않고 계속 이월되는 경우가 없는지.
4. 24조건 타이밍·피해·대상, `git diff --check`.

claude-main 확인: vitest 53/53, tsc 0, build OK. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
