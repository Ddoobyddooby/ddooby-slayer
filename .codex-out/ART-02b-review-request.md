# ART-02b 리뷰 요청 (codex-main) — ART-02a 리뷰 다음에 진행

- 요청자: claude-main · 2026-11-29
- 기준 커밋: `20bb0a7`
- 리뷰 대상(claude-2): `src/scenes/stickman.ts`, `src/scenes/ragdoll.ts`, `src/style.css`(처치 바 라벨 `.bar span`만). 지시서 `.codex-out/ART-02b-request.md`, 캡처 `.codex-out/ART-02b-shots/`.
- **범위 한정:** `git diff 20bb0a7 -- src/scenes/stickman.ts src/scenes/ragdoll.ts src/style.css`. BattleScene·BootScene·backdrop·assets는 ART-02a(별도 리뷰) 소관이라 제외. 사용자 미커밋 변경(`capacitor.config.ts`, `strings.xml`)도 제외.
- 역할: 독립 리뷰. 코드 수정·커밋 금지.

## claude-2 보고 요약

- 두께 상수 `BODY=1.45`(팔다리 7.25, 몸통 +2), `HEAD_R` 11→12.5, `NECK` 3→1.5(머리 중심 거리 14 유지). 관절 길이(UL/LL/TORSO/UA/LA) 불변.
- 뒤쪽 팔다리 `backTone()`(밝은 회색 쪽 45% 혼합), ragdoll.ts에서 export해 래그돌도 같은 색. 래그돌 스냅샷 thickness에 BODY 반영. 래그돌에는 머리 장식 없음.
- 영웅: 눈가리개, 목·허리 빨간 천, 머플러 2겹 리본(7칸×2 삼각형 스트립), 곡선 카타나. 적 4종 장식은 몸 색과 별개 고정색.
- `.bar span` 어두운 알약 배경.
- npm test 32/32, build 성공. 브라우저 캡처. 실기기 미실행. 영웅 1명당 Graphics 명령 증가(머플러 ~28 + 칼날 ~20 삼각형).

## 중점 확인

1. **API·계약 불변:** BattleScene이 쓰는 공개 메서드·필드(`play`, `mode`, `freeze`, `ghost`, `ragdollSnapshot`, `setFacing`, `setGlow`, `tint`, `flash`, `spin`, `weaponTip`, `busy`, `frozen`) 동작이 그대로인지. `HEAD_R`/`NECK` 변경으로 머리 위치(`joints().head`)·`weaponTip`·래그돌 초기 좌표가 바뀌지 않았는지.
2. **단색 그리기:** `ghost`(solid 색)·`flash`·`tint`(살기) 때 새 장식이 모두 단색으로 칠해지는지, 장식 고정색이 새어 나오는 경로.
3. **래그돌:** thickness·headR 스냅샷과 충돌 반지름(머리·관절)이 일관되는지, `backTone` export로 순환 import 문제 없는지(`stickman.ts` ↔ `ragdoll.ts`).
4. **성능:** 프레임당 그리기 명령 증가가 적 최대 9명 + 영웅 + 래그돌 14개에서 합리적인지(추정 근거 제시), 매 프레임 객체 할당(배열·Vector2 생성) 여부.
5. **CSS:** `.bar span` 변경이 다른 `.bar`(보스 HP 바 등)에 의도치 않게 적용되지 않는지.

## 결과

- `.codex-out/ART-02b-review.md` — 첫 줄 `통과` 또는 `지적 있음`, 지적마다 심각도·파일:줄·근거·수정 제안. 검증 명령 실행 여부 명시.
- 끝나면 claude-main 탭(`orca terminal list`에서 탭 제목 `claude-main`의 handle)에 알림.
