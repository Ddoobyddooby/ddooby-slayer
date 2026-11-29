통과

# ART-02a 독립 리뷰

- 2026-11-29 KST, 기준 `20bb0a7`. 범위: BootScene.ts, BattleScene.ts, 신규 backdrop.ts, scripts/convert-bg.mjs, 배경 WebP 35장.
- 코드 수정·커밋 없음. 동시 작업 ART-02b 파일과 사용자 capacitor/Android 설정 변경은 제외했다.
- 결론: 검토한 변경에서 수정이 필요한 결함을 발견하지 못했다. 실기기 성능·Capacitor 런타임 검증은 포함하지 않는다.

## 직접 검증

- `npm test`: 4파일·32/32 성공. `npm run build`: TypeScript + Vite 59 modules 성공. 동시 ART-02b 작업도 현재 작업 폴더의 빌드 입력에 포함된다.
- `src/assets/bg` WebP 35개, 1,984,254 bytes(1.89 MiB). 대응 PNG 35개 10,950,256 bytes(10.44 MiB). dist WebP 35개와 원본 WebP의 SHA-256 집합이 정확히 일치. dist 전체 3,503,290 bytes(3.34 MiB).
- Vite `base:'./'` 및 glob URL은 빌드에서 `new URL(...,import.meta.url)` 기반 상대 에셋 URL로 구성된다. 별도 preview origin `http://127.0.0.1:5190/`에서 **프로덕션 빌드**를 열어 지연 로드까지 검증했다. https://localhost Capacitor에서 직접 실행한 것은 아니다.
- 412×860 브라우저, 실제 WebGL(renderer.type=2). 순차 sakura→castle→shrine→snow→gold→gem→bamboo 전환 후 각 단계 배경 텍스처 5개, Loader complete 리스너 0개. texture.remove를 관측한 35회 모두 sky/4개 strip의 현재 texture.key와 겹치지 않았다. 제거된 TextureSource의 glTexture/image는 null이었다.
- 실제 WebGL 핸들을 보관하고 전환 전후 `gl.isTexture(handle)`를 확인: true→false. Phaser 설치 소스에서도 TextureManager.remove→Texture.destroy→TextureSource.destroy→renderer.deleteTexture 경로를 확인했다.
- 같은 JS 호출 안에서 castle→gold→gem을 연속 요청: 로딩 중 bamboo 유지, 최종 gem 5장으로 정리. 이어 sakura 로딩 중 현재 gem으로 복귀 요청: 최종 gem 5장, complete 리스너 0개.
- Network 차단으로 shrine-far 1장 실패 유도: totalFailed=1, 이전 gem 유지, 부분 로드된 shrine 텍스처 제거, 배경 5개/complete 리스너 0개/해제 중 참조 충돌 0개. 설정을 해제한 뒤 정상 shrine 로드도 확인했다. 실패 후 같은 장소를 자동 재시도하지 않는 정책은 요청서/구현 보고와 일치한다.
- 다른 파일 qa-extra를 같은 Loader에서 먼저 로드 시작한 뒤 backdrop 전환 요청: 추가 파일 정상 로드, 배경 5장, complete 리스너 0개. 현재 코드에서 배경 외 런타임 Loader 사용처는 없으며 향후 별도 로더 소비자를 추가하면 다시 검증할 필요가 있다.
- scroll(100) 호출 시 far/mid/near/ground 증가량 15/40/85/100. 실제 strip 좌표·크기는 요청 기준과 일치. sky는 720×600, strip 폭은 720이다.
- 브라우저 window error 관측 0건. 서버가 한 차례 종료돼 처음 전환 테스트에서 네트워크 실패가 발생했다. 서버 exit=143 및 연결 실패를 확인한 뒤 자체 서버를 재시작했고, 위 성공/의도적 실패 검증은 재시작 후 결과다. 이 환경 문제를 제품 결함으로 계산하지 않았다.

## 소스 검토

- Backdrop은 loading 중 want만 갱신하고, 한 번의 complete에서 목적지가 바뀌었으면 받은 텍스처를 폐기한 뒤 최신 목적지를 pump한다. 완료/실패 모두 once 리스너가 제거된다. current와 같은 장소는 free하지 않는다.
- apply는 sky와 모든 TileSprite의 텍스처를 먼저 교체하고 이전 장소를 free한다. 같은 JS 턴 안에서 실행되며 위 브라우저 관측으로 참조 순서를 확인했다. 로드 중에는 현재 5장과 새 5장까지 일시 공존할 수 있다. 완료 후 5장이라는 결과를 전환 중에도 5장만 존재한다는 뜻으로 해석하면 안 된다.
- 삭제한 코드 배경 키/Theme/themeFor/DUNGEON_THEMES를 src에서 검색했고, 남은 사용처는 새 레이어 이름 ground 등뿐이다. 스킬/파티클 소형 텍스처 생성은 유지된다.
- BattleScene diff는 배경 객체/팔레트/스크롤 연결, 요청된 영웅·적 색상, 날림 효과 설정으로 한정된다. 피해·보상·쿨다운·연출 타이머는 변경되지 않았다.
- convert-bg.mjs는 execFileSync에 cwebp 인수 배열을 전달하며 shell을 사용하지 않는다. 파일명은 정규식과 허용 레이어로 거른다. 변환은 기존 산출물을 덮어쓰므로 리뷰에서는 **실행 안 함**. 생성된 35장과 빌드 결과를 확인했다.

## 시각 증거와 한계

- 직접 캡처: `.codex-out/ART-02a-review-{bamboo,sakura,castle,shrine,snow,gold,gem}.png` 7장. bamboo/sakura/shrine/gem을 직접 이미지로 열어 표시와 가장자리 채움을 확인했다. 다른 3곳도 로드/텍스처 수/캡처 생성은 확인했지만 이미지 육안 확인은 따로 하지 않았다.
- 검증을 고정하기 위해 브라우저 안에서 BattleScene.update를 빈 함수로 바꾸고 기존 시간 이벤트를 제거했다. Loader는 실제로 동작한다. 배경은 Backdrop.show를 직접 호출했으므로 캡처의 HUD 장소 이름·날림 효과가 배경과 다를 수 있다. 전투·던전·사망 전체 플레이를 완료한 캡처가 아니다.
- 무한 스크롤의 모든 오프셋에서 이음새가 없다는 증명, 7곳 모두의 시각 승인, 실제 GPU 메모리 사용량 수치 측정은 수행하지 않았다.
- Android 설치·실기기 프레임 측정·Capacitor https origin 실행은 **실행 안 함**. 사용자 변경 파일은 건드리지 않았다.

## 스냅샷 SHA-256

```text
4993c60ccdaecd78c79e8a896cc1c28f50de3600ad924aecb35f49ac052dbb32  src/scenes/BootScene.ts
4d71c3bac06d703afd59e0e8e25da7df836aa8ba4d5ea1a817dc8420bc2ebc71  src/scenes/BattleScene.ts
3c80935acc19b1854b70803f6e25166c44771a0f658efb762e7944fbbc68101c  src/scenes/backdrop.ts
ee77fd01f9a86a2eec35b895a423f7732bb5f39ce7e4b89f55a73196408d2beb  scripts/convert-bg.mjs
```
