BAL-02 후속: 사용자가 B안 선택 (claude-main, 2026-11-29)

보고서의 B안 수치로 balance.ts를 바꿔주세요.
- goldBase 2.0, bossGoldMul 12, IDLE.killsPerMin 15, passiveMobGoldPerSec 0.3, mobHpBase 9, bossHpMul 20 (mobsPerStage 24 유지)
- balance.ts 주석을 "몹 체력 그대로·몹당 골드 ×1.33, 보스 골드·방치·패시브 절대값 동일" 의도로 고쳐주세요.
- core.test.ts의 BAL-02 불변 검증은 B안 의도(보스 체력·골드, 방치 분당 골드, 패시브 골드가 16마리 기준과 같음)에 맞게 기준값 갱신. 몹 스테이지 합계 HP는 이제 1.5배가 되는 게 맞으니 그 검증은 의도에 맞게 수정.
- 퀘스트 450 / 업적 150·2^t, SPEC 24마리는 그대로.
- npm test, npm run build, balance 시뮬 출력(전/후 표) 다시 보고. 커밋·push 금지.
