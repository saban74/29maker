// 잉크로드 - 지도 정보
// 지도 위의 모든 것(기지, 길, 강, 숲의 벽, 망루, 괴수 자리)의 "위치"만 적어 둔 파일입니다.
// 그림은 map-art.js 가, 길찾기는 pathfinding.js 가 이 정보를 읽어서 씁니다.
// 숫자를 바꾸면 지도 모양이 바뀝니다. (단위: 픽셀, 지도 전체는 가로 3200 x 세로 1600)
window.IR = window.IR || {};

(function (IR) {
  const W = 3200, H = 1600;

  // 항상 같은 지도가 그려지도록 "정해진 순서로 나오는" 난수를 씁니다.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 지도 한가운데를 기준으로 반 바퀴 돌린 자리 (두 진영이 공평하도록)
  const flip = (p) => [W - p[0], H - p[1]];

  // 기지(심장석)
  const bases = {
    dawn: { x: 170, y: 800, name: '새벽 왕국', color: '#3d7fb8' },
    dusk: { x: W - 170, y: 800, name: '황혼 부족', color: '#c4603a' },
  };

  // 길 3개 (점을 이은 선, 폭 120)
  const LANE_WIDTH = 120;
  const lanes = [
    { name: '북쪽 산길', pts: [[170, 800], [170, 190], [W - 170, 190], [W - 170, 800]], label: [880, 196] },
    { name: '가운데 다리길', pts: [[170, 800], [W - 170, 800]], label: [900, 806] },
    { name: '남쪽 해안길', pts: [[170, 800], [170, H - 190], [W - 170, H - 190], [W - 170, 800]], label: [880, H - 184] },
  ];

  // 잉크강: 지도 가운데를 위아래로 구불구불 흐름. 걸을 수는 있지만 느려집니다.
  const river = {
    halfWidth: 105,
    x(y) { return 1600 + 38 * Math.sin(y / 170) + 18 * Math.sin(y / 61 + 1.3); },
  };

  // 숲 4구역 (그늘숲)
  const zones = [
    { x0: 300, y0: 300, x1: 1460, y1: 690 },
    { x0: 1740, y0: 300, x1: 2900, y1: 690 },
    { x0: 300, y0: 910, x1: 1460, y1: 1300 },
    { x0: 1740, y0: 910, x1: 2900, y1: 1300 },
  ];

  // 숲 속 "벽"(빽빽한 나무 덤불). 영웅은 이 벽을 지나가지 못하고 돌아서 갑니다.
  // pts = 벽의 중심선, r = 벽 두께의 절반
  const wallsUpperLeft = [
    { pts: [[420, 380], [700, 380], [760, 470]], r: 45 },
    { pts: [[960, 330], [960, 520]], r: 45 },
    { pts: [[1180, 420], [1380, 420], [1380, 560]], r: 45 },
    { pts: [[520, 600], [820, 620]], r: 45 },
    { pts: [[1050, 640], [1250, 600]], r: 40 },
  ];
  const wallsLowerLeft = [
    { pts: [[420, 1000], [640, 1000]], r: 45 },
    { pts: [[820, 960], [820, 1120], [700, 1200]], r: 45 },
    { pts: [[1000, 1250], [1300, 1250]], r: 45 },
    { pts: [[1100, 1000], [1350, 1060]], r: 45 },
    { pts: [[420, 1240], [520, 1190]], r: 40 },
  ];
  const flipWall = (w) => ({ pts: w.pts.map(flip), r: w.r });
  const walls = [
    ...wallsUpperLeft,
    ...wallsLowerLeft,
    ...wallsUpperLeft.map(flipWall), // 오른쪽 아래
    ...wallsLowerLeft.map(flipWall), // 오른쪽 위
  ];

  // 숲 짐승 캠프 자리 (1단계에서는 그림만)
  const campsLeft = [[600, 500], [1100, 500], [600, 1110], [1100, 1140]];
  const camps = [...campsLeft, ...campsLeft.map(flip)];

  // 큰 괴수 자리 (1단계에서는 그림만, 지나갈 수 없음)
  const monsters = [
    { kind: 'turtle', name: '먹물 거북', x: 1600, y: 500, r: 55 },
    { kind: 'golem', name: '나침반 골렘', x: 1600, y: 1100, r: 55 },
  ];

  // 망루 (길마다 진영당 2개 + 가운데 길 심장석 앞 1개)
  const towersDawn = [
    [600, 190], [1150, 190],
    [420, 800], [650, 800], [1150, 800],
    [600, H - 190], [1150, H - 190],
  ];
  const towers = [
    ...towersDawn.map((p) => ({ x: p[0], y: p[1], team: 'dawn' })),
    ...towersDawn.map((p) => { const q = flip(p); return { x: q[0], y: q[1], team: 'dusk' }; }),
  ];
  const TOWER_RADIUS = 30;
  const CORE_RADIUS = 55;

  // 지도 가장자리는 울창한 숲이라 못 들어감
  const border = { left: 95, right: W - 95, top: 110, bottom: H - 110 };

  IR.map = {
    W, H, rng, bases, lanes, LANE_WIDTH, river, zones, walls, camps, monsters,
    towers, TOWER_RADIUS, CORE_RADIUS, border,
    heroStart: { x: 300, y: 800 },
  };
})(window.IR);
