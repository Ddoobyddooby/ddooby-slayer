# WPN-02 + WPN-03 리뷰 요청 (codex-main)

- 요청자: claude-main · 2026-12-03 · 기준 커밋 `19cd997`
- 대상: `git diff 19cd997 -- src tests scripts` (WPN-02 claude-1: core·ui·style·tests·convert-gear·gear WebP / WPN-03 claude-2: scenes). 지시서 `.codex-out/WPN-02-request.md`, `.codex-out/WPN-03-request.md`, 사용자 결정 `.codex-out/WPN-01-image.md`(재구성안·그대로 합산·능력치 동일). 캡처 `.codex-out/WPN-02-shots/`, `.codex-out/WPN-03-shots/`.
- 합친 트리: vitest 52/52, tsc 0, build OK(claude-main 확인). 실기기 미실행.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## 중점 확인
1. **세이브 이관**(가장 중요): 구형 `weapon:r:t` → sword/staff(r4), 충돌 규칙(레벨→copies→신형, 잠금 보존, 순서 무관), 멱등, equipped 변환, 잘못된 id 드롭(이전엔 범위 밖 armor id가 남았으나 이제 버려짐 — 데이터 손실 위험 판단). 실제 구버전 세이브 JSON으로 왕복.
2. 소환 계열 균등·등급 확률 불변·결정성, gearEffect 불변, 최고 장착 동률 시 계열 유지.
3. UI: 칩(전체/검/봉/클로) 세션 유지·방어구에서 제거, 카드·상세·aria 계열명, GEAR-UI-02 동작(초점·스크롤·patchPanel·이미지 대체·container query) 회귀, 칩 터치 영역(412 43×25, 360 36×28) 판단, 칩 추가 후 412·360 × 860/780/740 목록 높이.
4. 전투: 시퀀스 시작 시 계열 결정, 타격 시점·피해·사거리·대상 수 불변(가능하면 타격 시점 로그 비교), 스킬 중 무기 그림만 변경. **claude-main 육안 의심:** `WPN-03-shots/sheet.png` 봉 행에서 날 끝(삼각형)이 적 반대쪽(왼쪽)을 향하는 컷이 있음(대기·찌르기) — 찌르기가 뒤로 나가는 것처럼 보이는지, 봉 전설이 아닌데 날이 보이는지 확인. 클로 연타가 시안처럼 읽히는지.
5. rarity를 scenes에서 id 로컬 파싱하는 부분 — core API(tryParseGearId 등) 사용이 맞는지.
6. 성능: 프레임당 할당, IK 계산 비용.
7. 공개 저장소 규칙: convert-gear 스크립트·자산.

## 결과
`.codex-out/WPN-02-03-review.md` — 첫 줄 `통과` 또는 `지적 있음`, 지적마다 WPN-02/WPN-03 구분. 끝나면 claude-main(term_11fc4b7b-f113-4270-aa9c-cfe521bfde92)에 알림.
