Mathematical — 페이드 전환 및 Point 시작값 수정

1. 압축을 풉니다.
2. 기존 폴더에서 script.js와 dial.js를 바꿉니다.
3. style.css, index.html, images, icons, 폰트 파일은 그대로 둡니다.
4. Live Server에서 Ctrl+F5로 강력 새로고침합니다.

변경사항
- Image: 막대/격자는 크기가 커지는 대신 고정된 크기로 투명도 0→1.
  모든 칸의 경계를 같은 정수 픽셀 좌표로 계산해 경계 흰 줄을 방지합니다.
- Image, Graph, Line 등장: ease-in-out. 기존 그리기 방향 유지.
- 표현 또는 방향 다이얼이 움직이면 기존 그래픽과 격자 배경이 다이얼의
  이동에 맞춰 ease-in-out 페이드아웃됩니다. 다이얼을 원위치로 되돌리면
  그래픽도 복원됩니다. 선택 확정 후 새 그래픽의 등장 모션이 시작됩니다.
  즉시 전환 시에는 200ms 페이드아웃이 적용됩니다.
- Point: n=0~100. 0에서 아무 점도 그리지 않습니다.
- Graph: n=0~100, Image/Line: n=1~100.
- 기존 이미지를 조작하던 중 n값을 직접 변경하면 등장 모션은 종료됩니다.

script.js 앞쪽에서 조정
MODE_MOTION_MS = 900       등장 시간(ms)
MODE_FADE_OUT_MS = 200     즉시 전환 시 페이드아웃 시간(ms)
SELECTOR_FADE_DISTANCE = .8   다이얼 이동량 대비 페이드 거리
IMAGE_REVEAL_BARS = 24
IMAGE_REVEAL_GRID_COLUMNS = 12
IMAGE_REVEAL_GRID_ROWS = 15

dial.js 앞쪽에서 조정
NUMBER_HIT_WIDTH = 140
NUMBER_SPACE_HEIGHT = 260
(기존에 직접 수정한 마우스 인식 영역 수치가 있다면 해당 숫자로 변경 가능)

만약 기존 dial.js에 개별적으로 수정한 값(숫자 높이, 인식 영역 등)이 많다면
dial.js 전체를 교체하지 말고, 기존 파일에 아래 두 부분만 수정해도 됩니다.

A. createSelector의 paint()에서 state.els.forEach(...);가 종료된 직후,
   paint 함수의 마지막 닫는 중괄호 바로 앞에 다음 한 줄 추가:
   window.setMathematicalSelectorMotion?.(isExpression?'expression':'direction',Math.abs(state.selected-state.pos));

B. resetNumber()의 기존 numberMin=selectedExpression===1?0:1;을
   numberMin=selectedExpression===1||selectedExpression===3?0:1;
   로 교체.

검증: 24개 합성 PNG 레이어를 이용한 자바스크립트 모의 테스트에서
Point 0 초기화, 각 표현과 방향 전환, 중간 투명도, 정수 픽셀 경계,
그래프와 라인 진행, 숫자/다이얼 기존 입력 동작을 확인했습니다.
원본 이미지와 실제 브라우저에서의 외관은 별도로 확인이 필요합니다.
