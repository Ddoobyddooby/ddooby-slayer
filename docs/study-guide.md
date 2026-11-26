# ddooby-slayer 코드 학습 가이드

이 프로젝트를 읽으며 배울 수 있는 로직과 기법을 **읽는 순서대로** 정리했다. 각 항목에는 파일과 줄 번호를 달았다. 줄 번호는 이 문서를 작성한 시점의 코드 기준이다.

> 장르 자체의 규칙과 설계 원리는 [`idle-rpg-design.md`](./idle-rpg-design.md)에 정리했다.

---

## 0. 큰 그림

```text
┌──────────── src/core (순수 TS, 엔진 무관, 테스트 대상) ────────────┐
│ bignum.ts   큰 수                                                │
│ balance.ts  모든 튜닝 숫자                                         │
│ state.ts    GameState 타입, 새 게임, 직렬화                         │
│ formulas.ts 읽기 전용 계산 (스탯, 비용, 스테이지, 방치 보상)          │
│ actions.ts  상태를 바꾸는 규칙 (강화, 뽑기, 처치, 보스, 보상)         │
└──────────────────────────────────────────────────────────────────┘
          ▲ 호출                         ▲ 호출
┌─────────┴──────────┐        ┌──────────┴─────────┐
│ scenes/BattleScene │        │ ui/hud.ts (HTML)   │
│ 전투 루프·연출       │        │ 탭·버튼·팝업        │
└─────────┬──────────┘        └──────────┬─────────┘
          └──────► game/store.ts ◄────────┘
                   상태 보관 + 구독 + 자동 저장
```

**핵심 원칙: 규칙(core)과 표현(scene, ui)을 분리한다.**
- `core`에는 Phaser도 DOM도 없다. 그래서 Vitest로 바로 테스트할 수 있고, 밸런스 시뮬레이션도 같은 코드로 돌린다.
- 화면은 `actions.ts`의 함수를 호출해서 상태를 바꾸고, `store.changed()`로 다른 쪽에 알린다.

**추천 읽기 순서:** `bignum.ts` → `balance.ts` → `state.ts` → `formulas.ts` → `actions.ts` → `tests/` → `store.ts` → `BattleScene.ts` → `hud.ts` → `BootScene.ts` → `scripts/android-install.sh`

---

## 1. 큰 수 (`src/core/bignum.ts`)

방치형 게임의 수치는 금방 `Number.MAX_VALUE`(약 1.8e308)를 넘는다. 그래서 수를 **가수 m × 10^지수 e** 형태로 들고 다닌다 (`1 ≤ |m| < 10`).

| 볼 곳 | 배울 점 |
|---|---|
| `Big` 클래스, `bignum.ts:5` | 불변(immutable) 값 객체. 연산할 때마다 새 객체를 반환한다 |
| `norm()` | 정규화. m이 [1, 10) 범위에 들어오도록 e를 조정한다 |
| `grow(base, growth, n)`, `bignum.ts:25` | **로그 공간 계산**. `base × growth^n`을 `10^(log10(base) + n·log10(growth))`로 계산해서 오버플로가 나지 않는다 |
| `add()`, `bignum.ts:79` | 지수 차이가 15를 넘으면 작은 쪽을 무시한다 (double의 유효숫자 한계) |
| `cmp()`, `bignum.ts:115` | 부호 → 지수 → 가수 순서로 비교 |
| `ratio()`, `bignum.ts:110` | 두 큰 수의 비율을 일반 number로 얻는다. HP 바처럼 0~1 값이 필요할 때 쓴다 |
| `format()`, `bignum.ts:148` | 1000배마다 A, B, …, Z, AA, …, ZZ 단위로 표기 |

**함정:** 로그 공간에서 계산하면 50이 49.99999로 나올 수 있다. `format()`에서 정수 근처 값을 반올림해 이 문제를 막는다. 회귀 테스트는 `tests/bignum.test.ts`에 있다.

**연습:**
- `Big.grow(10, 1.2, 5000)`이 double 범위를 넘어도 동작하는지 테스트를 읽어 확인해 보자.
- `pow(n)` 메서드를 직접 추가해 보자. 힌트: `fromLog10(log10() * n)`

---

## 2. 밸런스 수치 한곳에 모으기 (`src/core/balance.ts`)

- 모든 튜닝 숫자가 이 파일 하나에 있다: `STATS`(19행), `HERO`(29행), `STAGE`(45행), `IDLE`(61행), `GEAR`(75행), `SKILLS`(107행).
- 코드 곳곳에 하드코딩된 숫자가 없어서 "숫자만 바꿔 실험"이 가능하다.
- `as const`와 `readonly`를 써서 실수로 값을 바꾸지 못하게 막았다.
- **데이터 주도(data-driven)** 설계: 스탯과 스킬을 추가할 때 대부분 배열에 한 줄을 더하면 된다.

---

## 3. 게임 상태와 저장 (`src/core/state.ts`)

- `GameState`(17행)는 **저장할 수 있는 순수 데이터만** 담는다. 함수나 Phaser 객체는 넣지 않는다.
- `deserialize()`(72행)는 기본값(`newGame()`)을 먼저 펼친 뒤 저장 데이터를 덮어쓴다. 그래서 새 필드가 추가된 버전에서도 옛 세이브가 깨지지 않는다 (**전방 호환 마이그레이션**).
- `loadGame()`과 `saveGame()`은 `try/catch`로 저장소 오류를 삼킨다. 사생활 보호 모드나 저장 공간 부족이어도 게임은 계속 돈다.
- 장비 키 `"weapon:2:1"` 같은 **문자열 복합 키**(`gearId()`, `parseGearId()`)로 JSON에 바로 저장할 수 있다.

---

## 4. 공식 (`src/core/formulas.ts`) — 가장 중요한 파일

### 4.1 강화 비용과 등비수열
- 레벨 L의 비용은 `cost(L) = base × r^L`이다 (`statCost`, 27행).
- **n레벨을 한 번에 사는 비용**(`statCostN`, 33행)은 반복문 대신 등비수열 합 공식으로 계산한다.

  ```text
  Σ_{i=0}^{n-1} base·r^(L+i) = base·r^L · (r^n − 1) / (r − 1)
  ```

- **골드 G로 몇 레벨 살 수 있나**(`affordableLevels`, 43행)는 위 식을 n에 대해 거꾸로 푼다.

  ```text
  n = floor( log_r( G·(r−1)/cost(L) + 1 ) )
  ```

  MAX 구매 버튼은 이 식으로 O(1)에 계산된다. 테스트 `affordableLevels never overspends`는 "n개는 살 수 있고 n+1개는 못 산다"를 검증한다.

### 4.2 최종 스탯 조립 (`heroStats`, 85행)
```text
공격력 = 10 × 1.05^레벨 × (1 + 무기 보너스) × (광폭화 배율)
체력   = 120 × 1.05^레벨 × (1 + 방어구 보너스)
공속, 치명 확률, 연속 베기 → 레벨당 선형 증가, 상한 있음
```
- 공격력과 체력은 **지수 성장**, 확률 스탯은 **선형 성장 + 상한**이다. 확률은 100%를 넘으면 의미가 없기 때문이다.

### 4.3 전투 판정 (`rollAttack`, 116행)
- **RNG를 인자로 받는다**(`Rng = () => number`). 테스트에서 `seq(0, 0)` 같은 가짜 난수를 넣으면 크리티컬과 연속 베기를 결정적으로 검증할 수 있다.
- 순서: 치명 판정 → 피해 배율 → 연속 베기 판정. 많은 방치형 게임이 이 순서를 쓴다.

### 4.4 스테이지 (`stageInfo`, 167행)
- 몹 체력, 공격력, 골드를 모두 `Big.grow(base, growth, stage-1)` 한 줄로 만든다.
- 보스는 몹의 배수다 (체력 ×10, 공격력 ×2.5, 골드 ×8).
- 라벨 `"2-6"`은 `chapter = floor(i/10) + 1`, `sub = i%10 + 1`로 만든다.

### 4.5 방치 보상과 패시브 수입
- 방치 보상(`idleReward`, 201행): `now − lastSeen`을 계산하고, 60초 미만이면 무시, 12시간에서 상한을 둔다.
- 패시브 수입(`passiveGoldPerSec`, 191행): 최고 스테이지 몹 골드의 20%를 초당 지급한다.

---

## 5. 상태 변경 규칙 (`src/core/actions.ts`)

| 함수 | 배울 점 |
|---|---|
| `upgradeStat` (19행) | 해금 조건 → 구매 가능 수량 → 차감 → 레벨 증가. 부동소수 오차로 골드가 음수가 되지 않게 막는다 |
| `rollRarity` (39행) | **가중치 뽑기**. 가중치 합 × 난수에서 가중치를 하나씩 빼다가 0 아래로 내려가는 칸을 고른다 |
| `addGear` (56행) | 처음 얻으면 새 장비, 중복이면 `copies` 증가. 새 장비는 더 좋으면 자동 장착한다 |
| `levelUpGear` (86행) | 중복 장비를 소모해 강화한다. 필요 개수 = 현재 레벨 |
| `mobKilled` / `bossKilled` / `bossFailed` / `heroDied` (124~151행) | 진행 상태 머신. 실패하면 `autoBoss = false`가 되어 플레이어가 직접 도전해야 한다 |
| `grantIdle` (175행) | **실제로 고친 버그**: 팝업이 떠 있는 동안 자동저장이 `lastSeen`을 갱신하면, "받기" 시점에 다시 계산한 보상이 0이 됐다. 그래서 **팝업을 띄울 때 계산한 값을 저장해 두고 그대로 지급**한다 |

> 교훈: "나중에 다시 계산"하는 값은 그 사이에 입력이 바뀔 수 있다. 사용자에게 보여준 값은 고정해 두자.

---

## 6. 테스트와 밸런스 시뮬레이션 (`tests/`)

- `bignum.test.ts`: 정규화, 비교, 표기, JSON 왕복.
- `core.test.ts`: 강화, 전투, 장비, 스테이지, 스킬, 방치, 패시브, 세이브. **가짜 RNG(`seq`)** 사용법을 볼 수 있다.
- `balance.test.ts`: **가장 공부할 만한 테스트.**
  - 탐욕적(greedy) 플레이어를 흉내 내 "가장 싼 스탯부터 강화"를 반복한다.
  - 보스를 제한 시간 안에 잡을 수 있으면 도전한다.
  - 결과로 "스테이지별 도달 시간(분)"을 출력한다 (`npm test`).
  - 실제 화면 없이 **수치 변경이 플레이 감각에 미치는 영향**을 숫자로 볼 수 있다.

  ```text
  [balance] 10:6.1m 20:14.6m 30:23.9m 50:38.9m 80:66.1m 100:93.6m 150:264.1m
  ```

**연습:** `balance.ts`에서 `mobHpGrowth`를 1.17 → 1.18로 바꾸고 `npm test`를 돌려 보자. 150스테이지에 도달하지 못하는 "벽"이 생긴다.

---

## 7. 상태 저장소 (`src/game/store.ts`)

- 전역 싱글턴 `store`(87행)에 `state`(저장 대상)와 `battle`(화면용 일시 데이터)을 **분리**해 둔다.
- **관찰자 패턴**: `subscribe()`와 `changed()`. 씬과 HUD는 서로를 모르고 store만 안다.
- `stats()`는 `heroStats()` 결과를 **캐싱**하고, `changed()`가 호출되면 캐시를 버린다. 매 프레임 스탯을 다시 계산하지 않기 위해서다.
- 저장 전략 (`scheduleSave`, 52행):
  - 변경 후 2초 안에 저장
  - 10초마다 저장
  - 앱이 숨겨질 때(`visibilitychange`)와 페이지를 떠날 때(`pagehide`) 저장
  - 안드로이드는 앱을 종료 신호 없이 강제로 끌 수 있다. 그래서 신호만 믿지 않고 **짧은 디바운스 저장**을 함께 쓴다. 실제 기기 테스트로 확인했다.

---

## 8. 전투 씬 (`src/scenes/BattleScene.ts`)

### 8.1 게임 루프 (`update`, 414행)
한 프레임 안에서 다음 순서로 처리한다.
1. 히트스톱 처리
2. 패시브 수입 정산 (1초 단위)
3. 최대 HP 증가분 반영
4. 체력 회복과 광폭화 시간
5. 시체 정리와 대열 당기기
6. 적 스폰
7. 이동과 적 공격
8. 영웅 자동 공격과 스킬 자동 시전
9. 보스 타이머
10. HUD용 데이터 발행 (`publish`)

- `dt = min(delta, 100ms)`: 탭 전환 등으로 프레임이 크게 튀어도 한 번에 큰 시간이 흐르지 않게 막는다.

### 8.2 타격감 기법
| 기법 | 위치 | 원리 |
|---|---|---|
| 히트스톱 | `hitstop()` 142행, `update` 415행 | 30~160ms 동안 `tweens.timeScale`과 `time.timeScale`을 0.08로 낮춰 "멈칫"하게 만든다 |
| 피격 플래시 | `flash()` 146행 | Phaser 4 방식: `setTint(흰색).setTintMode(TintModes.FILL)` 후 70ms 뒤 복구 |
| 넉백 | `damageEnemy()` 227행 | x 방향 tween을 `yoyo`로 되돌린다. 크리티컬이면 더 크게 |
| 화면 흔들림·번쩍임 | 곳곳 | `cameras.main.shake()`, `cameras.main.flash()` |
| 데미지 숫자 | `damageText()` | 크게 시작해서 `Back.Out`으로 작아지는 "팝" 연출 후 위로 떠오르며 사라진다 |
| 날아가며 사라지는 사망 연출 | `killEnemy()` 240행 | 위·뒤로 회전하며 날아가고 투명해진다 |
| 파티클 | `create()`의 `sparks`, `coins` | 에미터를 한 번만 만들고 `explode(n, x, y)`로 재사용한다 |

### 8.3 적 대열 (456행 부근)
- 적마다 `slot`(줄 순서)이 있고, 멈출 위치는 `HERO_X + 간격 + slot × 64`다.
- 매 프레임 살아 있는 적을 x좌표로 정렬해 `slot`을 다시 매긴다. 그래서 앞 적이 죽으면 뒤 적이 걸어 나온다.
- **실제로 고친 버그**: 죽은 적을 배열에서 지우지 않아 계속 쌓였다(메모리 누수). 지금은 `filter`로 정리한다.

### 8.4 스킬 (`castSkill`, 349행)
- 쿨다운 시간이 0이 되고, 맞붙은 적이 있으면 자동으로 시전한다.
- 참격파: 투사체 tween의 `onUpdate`에서 **관통 충돌**을 검사한다. 이미 맞은 적은 `Set`으로 기억해 두 번 맞지 않게 한다.
- 회전베기: `delayedCall`로 여러 번 나눠 타격한다.
- 낙뢰: 화면 안의 모든 적에게 시간차를 두고 내리친다.
- 광폭화: `store.battle.rageActive`를 켜서 `stats(rage)` 캐시가 공격력 배율을 반영하게 한다.

### 8.5 텍스처 생성 (`src/scenes/BootScene.ts`)
- 외부 이미지 없이 `Graphics`로 그린 뒤 `generateTexture(key, w, h)`로 텍스처를 만든다.
- 적은 **흰색**으로 그린 뒤 챕터별 색을 `setTint`로 입힌다. 텍스처 하나로 여러 색을 쓸 수 있다.

---

## 9. HTML HUD (`src/ui/hud.ts`)

- **Canvas와 DOM의 역할 분리**: 전투는 Canvas, 숫자와 버튼과 목록은 DOM이다. 글자가 선명하고, 스크롤과 터치를 기본 기능으로 쓸 수 있다.
- **두 가지 갱신 주기**
  - `tick()`(95행, 100ms마다): HP 바나 쿨다운처럼 자주 바뀌는 값은 `style.width`만 직접 바꾼다.
  - `render()`(116행): 패널 전체를 `innerHTML`로 다시 그린다. `queueRender()`(84행)로 120ms 단위로 묶어 과도한 재렌더를 막는다.
- **이벤트 위임**: 버튼마다 리스너를 달지 않는다. 패널에 리스너 하나를 달고 `data-action` 속성으로 분기한다 (`onPanelClick`, 259행). `innerHTML`로 다시 그려도 리스너가 사라지지 않는다.
- **씬 → UI 알림**: `window.dispatchEvent(new CustomEvent('passive-gold'))`로 느슨하게 연결한다 (`floatGain`, 75행).
- 재렌더할 때 `scrollTop`을 저장했다가 복원해서 목록 스크롤 위치를 유지한다.

---

## 10. 안드로이드 빌드 (`capacitor.config.ts`, `android/`, `scripts/android-install.sh`)

```text
vite build → dist/ → npx cap sync → android/app/src/main/assets/public/
           → ./gradlew assembleDebug → app-debug.apk → adb install -r
```
- Capacitor는 웹 앱을 안드로이드 WebView에 담는다. `localStorage`는 앱 데이터 영역에 저장된다.
- 세로 고정은 `AndroidManifest.xml`의 `android:screenOrientation="portrait"`로 한다.
- 디버그 빌드는 WebView 원격 디버깅이 켜져 있다. `adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>` 후 DevTools 프로토콜로 폰 안의 게임 상태를 읽을 수 있다.

---

## 11. 다음에 공부하며 만들어 볼 것

1. **환생(Prestige)**: 스테이지를 처음부터 다시 하는 대신 영구 재화를 받는다. `idle-rpg-design.md` 7장 참고.
2. **효과 시스템 일반화**: 지금은 무기→공격력, 방어구→체력이 하드코딩돼 있다. `{stat, calc: 'add' | 'mulPct', value}` 효과 목록으로 바꾸면 펫, 유물 같은 시스템을 쉽게 붙일 수 있다 (효과 종류 × 계산 방식 구조).
3. **고정 시간 간격 시뮬레이션**: 현재 전투는 프레임 dt에 의존한다. 고정 dt 루프로 바꾸면 결정적 리플레이와 테스트가 쉬워진다.
4. **오브젝트 풀링**: 데미지 텍스트를 매번 만들지 않고 재사용하기.
5. **세이브 무결성**: 간단한 체크섬을 붙여 세이브 조작을 감지하기 (상용 게임은 메모리 속 값도 난독화한다).
