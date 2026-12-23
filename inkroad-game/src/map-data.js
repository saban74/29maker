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
  // order: 0 = 바깥 망루, 1 = 안쪽 망루, 2 = 심장석 앞 망루. 작은 번호부터 차례로 부숴야 합니다.
  const towersDawn = [
    { x: 1150, y: 190, lane: 'north', order: 0 }, { x: 600, y: 190, lane: 'north', order: 1 },
    { x: 1150, y: 800, lane: 'mid', order: 0 }, { x: 650, y: 800, lane: 'mid', order: 1 }, { x: 420, y: 800, lane: 'mid', order: 2 },
    { x: 1150, y: H - 190, lane: 'south', order: 0 }, { x: 600, y: H - 190, lane: 'south', order: 1 },
  ];
  const flipLane = { north: 'south', south: 'north', mid: 'mid' };
  const towers = [
    ...towersDawn.map((t) => ({ ...t, team: 'dawn' })),
    ...towersDawn.map((t) => { const q = flip([t.x, t.y]); return { ...t, x: q[0], y: q[1], team: 'dusk', lane: flipLane[t.lane] }; }),
  ];
  const TOWER_RADIUS = 30;
  const CORE_RADIUS = 55;

  // 지도 가장자리는 울창한 숲이라 못 들어감
  const border = { left: 95, right: W - 95, top: 110, bottom: H - 110 };

  // 길 이름표(key)를 붙여 둡니다.
  lanes[0].key = 'north'; lanes[1].key = 'mid'; lanes[2].key = 'south';

  // ── 길 재기 도구 ─────────────────────────────────
  // 길 위의 위치를 "새벽 왕국 기지에서 몇 픽셀 걸어온 곳인가(s)"로 나타냅니다.
  // 병사는 s 를 늘리며(새벽) 또는 줄이며(황혼) 길을 따라 행군합니다.
  lanes.forEach((l) => {
    l.segs = [];
    let acc = 0;
    for (let i = 0; i < l.pts.length - 1; i++) {
      const [ax, ay] = l.pts[i], [bx, by] = l.pts[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      l.segs.push({ ax, ay, bx, by, len, s0: acc });
      acc += len;
    }
    l.length = acc;
  });
  const laneByKey = {};
  lanes.forEach((l) => { laneByKey[l.key] = l; });

  // 점 (x,y) 에서 가장 가까운 길 위의 위치 → { s, x, y, d(떨어진 거리) }
  function laneProject(key, x, y) {
    const l = laneByKey[key];
    let best = null;
    for (const g of l.segs) {
      const dx = g.bx - g.ax, dy = g.by - g.ay;
      let t = ((x - g.ax) * dx + (y - g.ay) * dy) / (g.len * g.len);
      t = Math.max(0, Math.min(1, t));
      const px = g.ax + dx * t, py = g.ay + dy * t, d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) best = { s: g.s0 + t * g.len, x: px, y: py, d };
    }
    return best;
  }
  // 길 위 위치 s 의 좌표
  function lanePoint(key, s) {
    const l = laneByKey[key];
    s = Math.max(0, Math.min(l.length, s));
    for (const g of l.segs) {
      if (s <= g.s0 + g.len) {
        const t = (s - g.s0) / g.len;
        return { x: g.ax + (g.bx - g.ax) * t, y: g.ay + (g.by - g.ay) * t };
      }
    }
    const g = l.segs[l.segs.length - 1];
    return { x: g.bx, y: g.by };
  }

  // 각 망루가 자기 길의 어디쯤(s)에 있는지
  towers.forEach((t) => { t.s = laneProject(t.lane, t.x, t.y).s; });

  // 숲 짐승 캠프와 큰 괴수 자리
  const monsterSpots = [
    ...camps.map(([x, y], i) => ({ id: `camp${i}`, kind: 'beast', x, y })),
    { id: 'turtle', kind: 'turtle', x: monsters[0].x, y: monsters[0].y },
    { id: 'golem', kind: 'golem', x: monsters[1].x, y: monsters[1].y },
  ];

  // 영웅 3명이 서는 자리 (기지 광장 안)
  const heroSpots = (team) => {
    const b = bases[team], dir = team === 'dawn' ? 1 : -1;
    return [{ x: b.x + dir * 130, y: b.y - 50 }, { x: b.x + dir * 135, y: b.y }, { x: b.x + dir * 130, y: b.y + 50 }];
  };

  IR.map = {
    W, H, rng, bases, lanes, laneByKey, laneProject, lanePoint, LANE_WIDTH, river, zones, walls, camps, monsters,
    monsterSpots, towers, TOWER_RADIUS, CORE_RADIUS, border,
    heroStart: { x: 300, y: 800 },
    spawn: {
      dawn: { hero: { x: 300, y: 800 }, heroes: heroSpots('dawn') },
      dusk: { hero: { x: W - 300, y: 800 }, heroes: heroSpots('dusk') },
    },
    MINION_SPAWN_S: 110, // 기지에서 이만큼 떨어진 길 위에서 병사가 나옴
  };
})(window.IR);
