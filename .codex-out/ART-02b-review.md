지적 있음

# ART-02b 독립 리뷰

- 2026-11-29 KST, 기준 `20bb0a7`. 범위: stickman.ts, ragdoll.ts, style.css의 `.bar span` 변경.
- 제품 코드 수정·커밋 없음. ART-02a 및 사용자 capacitor/Android 설정 변경은 별도 범위로 취급했다.
- 결론: 요청된 단색 tint 처리에 중간 1건. 좌표·포즈 진행 및 flash/ghost 단색 계약에서는 추가 지적 없음.

## 1. [중간] 살기 tint가 단색 모드에서 제외되어 새 장식의 고정색이 남음

- 위치: `src/scenes/stickman.ts:452`–`:454`. 관련 `:517`, `:526`, `:594`, `:621`.
- 근거: mono는 solid 인수와 flashMs만 검사한다. `this.tint`가 설정돼도 mono=false여서 몸통/머리만 tint 색을 쓰고, 뒤쪽 팔다리는 backTone, 머플러는 두 빨강, 허리띠·눈가리개·칼날/코등이는 고정색을 사용한다. 리뷰 요청의 “ghost·flash·tint(살기) 때 새 장식이 모두 단색으로 칠해지는지” 기준을 충족하지 않는다. 기존 코드에도 tint가 장식 전체를 덮지 않는 부분이 있었으므로, 이 지적은 새 전투 로직 회귀가 아니라 ART-02b에서 명시한 단색 수용 기준의 미충족이다.
- 재현: `.codex-out/ART-02b-probe.cjs`가 실제 draw 메서드의 fillStyle/lineStyle 색을 수집한다. hood/sword에 tint=0x123456을 설정하면 13개 색이 기록되며, 머플러 0x8f2433/0xd8303e, 눈가리개 0xa9bccb, 띠 0xff5a5f 등이 남는다. 같은 probe에서 ghost solid=0x123456과 flash=0xabcdef는 각각 1색으로 통과한다. 적 4종도 tint 검사에서는 고정 장식색이 남는다.
- 브라우저 근거: 프로덕션 빌드에서 영웅 tint=0x5c0012, flashMs=0으로 설정해 draw한 `.codex-out/ART-02b-review-tint.png`를 직접 열어 확인했다. 몸은 암적색이지만 눈가리개·붉은 머플러·칼날 색은 유지된다.
- 영향: 살기의 단색 실루엣 연출이 다른 단색 경로와 다르다. 피해량·보상·저장에는 영향이 없다.
- 수정 제안: mono 판단에 tint 존재 여부를 포함하되, 최종 색 선택에서는 **solid → 유효 flash → tint → 기본 몸색** 우선순위를 분리한다. mono 조건만 확장하고 현재 `mono ? this.flashColor` 식을 그대로 두면 tint 시 flashColor를 잘못 사용하는 회귀가 생길 수 있다. 장식·무기·뒤쪽 팔다리도 최종 mono 색을 공유하도록 하고 flash/ghost/tint와 복원(null)을 함께 재검증한다.

## 직접 검증한 계약

- `.codex-out/ART-02b-probe.cjs`: 기준/현재 TypeScript 메서드를 transpile하여 실행. Graphics·컨테이너·변환행렬은 기록용 스텁이며 Phaser 렌더/전체 트윈 타임라인을 흉내 낸 것은 아니다.
- POSES/HERO_SWINGS/HEAVY_MOVES × 좌우 facing, 총 54개 조합: joints 전체 좌표, weaponTip, ragdollSnapshot.points가 기준 커밋과 정확히 일치. HEAD_R+NECK는 14를 유지한다. snapshot thickness는 기존의 1.45배, headR은 12.5/11배임을 확인했다.
- 같은 play 시퀀스와 update delta 목록에서 cur/busy가 동일했고 freeze 진행도 동일했다. 공개 메서드·필드의 제거/시그니처 변경은 diff에서 발견하지 못했다.
- hood/sword, jingasa/spear, mask/kunai, kabuto/katana, horns/kanabo 각각 ghost용 solid와 flash 그리기에서 색이 1개인지 확인했다. tint는 위 지적과 같다.
- 새 snapshot으로 Ragdoll을 생성해 16ms씩 141회 갱신: 모든 점 x/y가 유한했고 수명 종료 시 done=true. headR/thickness가 collision 반지름으로 그대로 전달되는 구조를 확인했다. 몸통의 추가 두께/장식까지 정밀한 강체 충돌 모양을 제공하는 모델은 아니다.
- ragdoll.ts는 stickman.ts를 import하지 않는다. stickman→ragdoll의 backTone 런타임 의존만 있으므로 두 파일 사이 순환 import는 없다. ragdoll draw의 물리 STEP/ITER/충돌 계수/수명은 변경되지 않았다. 머리 장식 생략은 요청서가 허용했고 구현자가 보고했다.
- CSS diff는 `.bar span` 규칙 한 곳이다. 실제 앱 DOM의 `.bar span`은 `#wave-label` 1개였으며 보스 HP 바에는 span이 없어 해당 변경이 적용되지 않는다. 캡처에서 라벨 뒤 알약 배경을 확인했다.

## 성능 근거와 한계

기록 Graphics 스텁에서 정상 idle draw 1회당 호출 수(실제 GPU draw call 수가 아님):

| 리그 | 기준 | 현재 |
|---|---:|---:|
| 영웅 hood/sword | 63 | 115 |
| 삿갓/spear | 52 | 64 |
| 복면/kunai | 55 | 65 |
| 투구/katana | 58 | 92 |
| 오니/kanabo | 62 | 72 |
| 래그돌 | 26 | 31 |

영웅1 + 투구 리그9 + 래그돌14의 합성 계산은 기준949→현재1377회/프레임(+428, 약45%)이다. 실제 적 편성/동시 최대 상태를 관측한 값이나 프레임 비용 예측은 아니다. 머플러28개·칼날20개 삼각형 등 반복 횟수는 고정되어 있고 적/래그돌 수도 기존 상한의 영향을 받지만, 이 증가만으로 실기기에서 충분히 빠르다고 판정할 수 없다.

추가 프레임 할당은 존재한다: drawMuffler의 layers 배열/내부 배열, 투구 장식의 px/pb 배열, drawBlade와 ragdoll draw의 `[0,1]`, backTone의 지역 함수 등. 기존 joints의 좌표 배열과 검 궤적의 Vector2 생성도 남아 있다. 이번 diff가 새 Vector2 생성을 추가하지는 않았다. 성능 병목이나 끊김을 직접 측정하지 않았으므로 추가 결함으로 올리지 않았다.

## 검증 실행/증거 구분

- `npm test`: 이번 연속 리뷰 중 직접 실행, 4파일·32/32 성공.
- `npm run build`: 이번 연속 리뷰 중 직접 실행, TypeScript + Vite 59 modules 성공. ART-02a/02b의 현재 작업 폴더 상태가 함께 입력됐다.
- `node .codex-out/ART-02b-probe.cjs`: 성공. 긍정 계약 단언은 통과했고 tintSolid=false 결과를 지적 근거로 출력한다. 제품 테스트 파일은 추가하지 않았다.
- 직접 브라우저: 실제 프로덕션 빌드의 기본 리그와 위 tint 재현, 처치 바 적용 범위 확인. 검토용 스크린샷을 직접 열어 확인했다.
- 구현자 캡처 `.codex-out/ART-02b-shots/{hero-sheet,enemy-sheet,fx-sheet,live-1,live-2,live-3}.png` 존재는 확인했다. 6동작/4적/잔상/래그돌의 전체 시각 승인을 독립적으로 재수행한 것은 아니다.
- 실기기 프레임 측정·Android 설치: **실행 안 함**. 시각적 수용 여부는 위 tint 지적 해소 후 사용자/PL 확인과 구분한다.

## 스냅샷 SHA-256

```text
4ba86f42b9110db8ef75a4e2828425440e3b1b86760e81e874e5a20f9a71780e  src/scenes/stickman.ts
8f9607b74c2115a40a312a9af3cab2076f2cc11595e6a721471145e4e9a5c1ea  src/scenes/ragdoll.ts
3ed2b126c0c12840792191ddda98b1286f69640868efba383c2d8095bff9eac8  src/style.css
```

## claude-main 처리 (2026-11-29)

- 지적 1(살기 tint 단색 제외): 사용자가 "장식색 유지"를 선택해 지시서 기준을 변경. 의도된 동작으로 종결, 코드 수정 없음. 근거 `docs/DESIGN.md` 결정 기록.
