# ART-01b · 수묵화 패럴랙스 배경

2026-11-27 · [PNG 원본 폴더](../assets/concept-src/ART-01b/) · [선택된 전투 화풍](../assets/concept-src/ART-01/battle-B-sakura.png)

## 파일 목록

장소마다 게임용 레이어 5장과 같은 레이어로 합성한 미리보기 1장이 있다. 표의 링크는 각 PNG 원본이다.

| 장소 | 고정 하늘 | 원경 | 중경 | 근경 | 지면 | 미리보기 |
|---|---|---|---|---|---|---|
| 대나무 숲 | [bamboo-sky](../assets/concept-src/ART-01b/bamboo-sky.png) | [bamboo-far](../assets/concept-src/ART-01b/bamboo-far.png) | [bamboo-mid](../assets/concept-src/ART-01b/bamboo-mid.png) | [bamboo-near](../assets/concept-src/ART-01b/bamboo-near.png) | [bamboo-ground](../assets/concept-src/ART-01b/bamboo-ground.png) | [bamboo-preview](../assets/concept-src/ART-01b/bamboo-preview.png) |
| 벚꽃 마을 | [sakura-sky](../assets/concept-src/ART-01b/sakura-sky.png) | [sakura-far](../assets/concept-src/ART-01b/sakura-far.png) | [sakura-mid](../assets/concept-src/ART-01b/sakura-mid.png) | [sakura-near](../assets/concept-src/ART-01b/sakura-near.png) | [sakura-ground](../assets/concept-src/ART-01b/sakura-ground.png) | [sakura-preview](../assets/concept-src/ART-01b/sakura-preview.png) |
| 석양 성곽 | [castle-sky](../assets/concept-src/ART-01b/castle-sky.png) | [castle-far](../assets/concept-src/ART-01b/castle-far.png) | [castle-mid](../assets/concept-src/ART-01b/castle-mid.png) | [castle-near](../assets/concept-src/ART-01b/castle-near.png) | [castle-ground](../assets/concept-src/ART-01b/castle-ground.png) | [castle-preview](../assets/concept-src/ART-01b/castle-preview.png) |
| 달밤 신사 | [shrine-sky](../assets/concept-src/ART-01b/shrine-sky.png) | [shrine-far](../assets/concept-src/ART-01b/shrine-far.png) | [shrine-mid](../assets/concept-src/ART-01b/shrine-mid.png) | [shrine-near](../assets/concept-src/ART-01b/shrine-near.png) | [shrine-ground](../assets/concept-src/ART-01b/shrine-ground.png) | [shrine-preview](../assets/concept-src/ART-01b/shrine-preview.png) |
| 설산 | [snow-sky](../assets/concept-src/ART-01b/snow-sky.png) | [snow-far](../assets/concept-src/ART-01b/snow-far.png) | [snow-mid](../assets/concept-src/ART-01b/snow-mid.png) | [snow-near](../assets/concept-src/ART-01b/snow-near.png) | [snow-ground](../assets/concept-src/ART-01b/snow-ground.png) | [snow-preview](../assets/concept-src/ART-01b/snow-preview.png) |
| 황금 창고 | [gold-sky](../assets/concept-src/ART-01b/gold-sky.png) | [gold-far](../assets/concept-src/ART-01b/gold-far.png) | [gold-mid](../assets/concept-src/ART-01b/gold-mid.png) | [gold-near](../assets/concept-src/ART-01b/gold-near.png) | [gold-ground](../assets/concept-src/ART-01b/gold-ground.png) | [gold-preview](../assets/concept-src/ART-01b/gold-preview.png) |
| 수정 동굴 | [gem-sky](../assets/concept-src/ART-01b/gem-sky.png) | [gem-far](../assets/concept-src/ART-01b/gem-far.png) | [gem-mid](../assets/concept-src/ART-01b/gem-mid.png) | [gem-near](../assets/concept-src/ART-01b/gem-near.png) | [gem-ground](../assets/concept-src/ART-01b/gem-ground.png) | [gem-preview](../assets/concept-src/ART-01b/gem-preview.png) |

## 기준 좌표

| 레이어 | 크기 | 캔버스에서 위쪽 y | 처리 |
|---|---|---:|---|
| sky | 720×600 | 0 | 불투명 고정 한지 바탕. 석양 성곽의 해와 달밤 신사의 달 포함 |
| far | 1440×300 | 200 | 투명 반복 원경. 산 능선·안개·동굴 암벽 |
| mid | 1440×300 | 200 | 투명 반복 중경. 장소별 건물·지형·실내 표식 |
| near | 1440×420 | 80 | 투명 반복 근경. 원본 x=200~520을 전 높이에서 비움 |
| ground | 480×100 | 500 | 불투명 반복. 돌 단면과 길 표면, 장소별 먹색 |
| preview | 720×600 | 0 | 다섯 층의 정지 합성. 반복 경계가 화면 x=32에 오게 배치 |

## 소재와 제작

- **대나무 숲** · 옥빛 대나무, 초가 쉼터와 울타리.
- **벚꽃 마을** · 연분홍 벚꽃, 기와집과 아치형 석교.
- **석양 성곽** · 주홍 해, 망루와 긴 성벽, 붉은 소나무.
- **달밤 신사** · 보름달, 남빛 신사 문과 석등, 삼나무.
- **설산** · 청회색 설봉, 산막과 눈 덮인 소나무.
- **황금 창고** · 황금빛 창고 벽, 서까래, 금괴와 나무궤짝.
- **수정 동굴** · 청록 바위 천장, 멀리 보이는 동굴 벽, 각진 수정 결정.

생성 지시는 글자와 낙관 없이 옅은 수묵으로 그린 투명 파노라마, 먹이 끊긴 가장자리와 뿌리까지 보이는 세로 근경, 안개 속에 소실되는 먼 능선이었다. 장소별 중경 7점과 근경 7점, 일반 산맥·설산·동굴 원경 3점을 OpenAI 내장 ImageGen으로 생성했다. 일반 산맥 원화는 위치·크기·먹 농담·색을 달리해 다섯 장소에 사용했다. 황금 창고 뒤편은 희미한 산수화처럼 처리했다.

한지 결·돌길 질감은 같은 프로젝트의 ART-01 수묵 배경 생성 원본에서 채취했다. 하늘 농담, 천체, 창고의 고정 들보, 각 층의 먹 농도와 반복 경계는 이 작업에서 설계했다. 중경과 근경은 캔버스 좌우 경계를 걸치는 같은 물체를 반대편에도 그렸고, 지면은 겹치는 질감 구간에서 부드럽게 연결했다. 외부 참조 이미지·폰트·게임 에셋은 사용하지 않았다. 생성 원화에는 사용 계정의 OpenAI 이용 조건이 적용된다.

## 검증

- PNG 42개를 디코딩해 표의 크기를 확인했다. 하늘·지면·미리보기 21장은 모든 픽셀이 불투명했다. 원경·중경·근경 21장에서는 투명 픽셀과 그림 픽셀을 모두 확인했다.
- 근경 7장 모두 원본 x=200~520(양 끝 포함)의 최대 알파가 0이었다. 이 수치는 원본 좌표 기준이며 스크롤하면 화면에서 근경이 지나는 위치도 달라진다.
- 반복 레이어 28개 각각의 마지막 80열과 다음 복사본의 첫 80열을 붙여 확인했다. 수목 줄기, 지붕·산 윤곽과 지면 질감에서 수직 절단선이 보이지 않았다. 7개 완성 미리보기에서도 같은 경계를 확인했다.
- 저장된 5개 레이어를 다시 디코딩하고 두 복사본 경계를 포함하도록 재합성했다. 7곳 모두 저장된 preview와 픽셀 차이 0이었다. 게임에 연결한 스크롤 및 실기기 가독성은 검증 전이다.
