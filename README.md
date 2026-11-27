# ddooby-slayer

방치형 키우기 RPG. Phaser 4 + TypeScript + Vite.

```bash
npm install
npm run dev        # http://localhost:5173 (폰에서는 같은 Wi-Fi의 Network 주소로 접속)
npm test           # 코어 로직 + 밸런스 시뮬레이션
npm run build      # 타입 체크 + 프로덕션 빌드 (dist/)
npm run android    # 디버그 APK 빌드 → USB로 연결된 폰에 설치·실행
```

Android는 Capacitor 8(`android/`)로 만든다. 필요한 것: Android SDK(`~/Library/Android/sdk`), JDK 21(`/opt/homebrew/opt/openjdk@21`), USB 디버깅을 켠 폰. 앱 ID는 `com.ddooby.slayer`이고 세로 화면으로 고정돼 있다.

## 구조

| 경로 | 역할 |
|---|---|
| `src/core/` | 엔진에 의존하지 않는 순수 로직: BigNum, 밸런스 수치, 공식, 액션, 세이브 |
| `src/core/balance.ts` | 모든 튜닝 수치. 바꾼 뒤에는 `npm test`로 진행 속도 확인 |
| `src/core/quests.ts` | 일일 퀘스트, 단계형 업적, 활동 카운터 |
| `src/core/dungeon.ts` | 황금 동굴·보석 광산 수치와 입장·정산 규칙 |
| `src/game/store.ts` | 게임 상태 + 구독 + 자동 저장 (localStorage) |
| `src/scenes/BootScene.ts` | 코드로 텍스처 생성 (외부 아트 없음) |
| `src/scenes/stickman.ts` | 관절 리그로 그리는 스틱맨, 포즈 보간, 검 궤적, 묵직한 기술 포즈 |
| `src/scenes/ragdoll.ts` | 죽은 적을 버렛 물리로 날리는 래그돌 |
| `src/scenes/BattleScene.ts` | 자동 전투, 타격감 연출, 스킬, 보스, 던전 모드 |
| `src/ui/hud.ts` | HTML HUD와 강화·스킬·장비·퀘스트·던전 탭, 팝업 |
| `tests/` | Vitest. `balance.test.ts`는 스테이지 도달 시간을 출력 |
| `docs/study-guide.md` | 코드 학습 가이드: 읽는 순서, 핵심 로직, 파일·줄 위치 |
| `docs/idle-rpg-design.md` | 방치형 RPG의 로직, 특징, 설계 규칙 |

## MVP 범위

- 자동 전투: 5마리씩 몰려오는 몹을 16마리 처치하면 보스(30초 제한)가 나온다. 실패하면 파밍하다가 "보스 도전"을 누른다.
- 그래픽: 스틱맨 리그(`src/scenes/stickman.ts`)를 코드로 그린다. 돌진 연타(가벼움·가벼움·묵직함), 잔상, 부분 히트스톱, 줌 펀치, 래그돌 사망, 검 궤적, 큰 데미지 숫자, 콤보
- 골드 강화 스탯 7종: 공격력, 체력, 회복, 공속, 치명타 확률, 치명타 피해, 연속 베기
- 자동 시전 스킬 4종: 참격파, 회전베기, 낙뢰, 광폭화
- 장비 소환(💎): 보유 효과 합산, 장착 효과 ×3, 중복 장비로 강화
- 방치 보상: 최대 12시간
- 퀘스트(💎): 자정에 초기화되는 일일 퀘스트 6개 + 전부 완료 보너스, 끝없이 단계가 올라가는 업적 5종
- 던전(🔑 하루 2개씩): 황금 동굴은 30초 동안 처치한 만큼 골드, 보석 광산은 단계별 보스를 잡으면 보석. 광산은 실패하면 열쇠가 줄지 않는다
- 다음 단계: 환생, 영구 재화, 유물

디버그용으로 브라우저 콘솔에서 `ddooby.store.state`를 확인할 수 있다.
