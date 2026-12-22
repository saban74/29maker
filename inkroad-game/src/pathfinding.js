// 잉크로드 - 길찾기
// 지도를 작은 칸(20픽셀)으로 나누고, 벽이 있는 칸을 "막힘"으로 표시합니다.
// 클릭한 곳까지 막힌 칸을 피해 가장 짧은 길을 찾습니다(A* 방법).
// 찾은 길은 지그재그가 되지 않도록, 똑바로 갈 수 있는 구간은 한 번에 잇습니다.
window.IR = window.IR || {};

(function (IR) {
  const HERO_RADIUS = 22; // 영웅 몸 크기: 벽에서 이만큼 떨어져서 걷습니다.

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + t * dx, cy = ay + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  function Nav(map, cell) {
    this.map = map;
    this.cell = cell || 20;
    this.cols = Math.ceil(map.W / this.cell);
    this.rows = Math.ceil(map.H / this.cell);
    this.blocked = new Uint8Array(this.cols * this.rows);
    this._build();
  }

  // 한 점이 벽·망루·괴수·가장자리 안에 있는지 (영웅 몸 크기 포함)
  Nav.prototype.pointHitsSolid = function (x, y) {
    const m = this.map, b = m.border;
    if (x < b.left || x > b.right || y < b.top || y > b.bottom) return true;
    for (const w of m.walls) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        const a = w.pts[i], c = w.pts[i + 1];
        if (distToSegment(x, y, a[0], a[1], c[0], c[1]) < w.r + HERO_RADIUS) return true;
      }
    }
    for (const t of m.towers) {
      if (Math.hypot(x - t.x, y - t.y) < m.TOWER_RADIUS + HERO_RADIUS) return true;
    }
    for (const mo of m.monsters) {
      if (Math.hypot(x - mo.x, y - mo.y) < mo.r + HERO_RADIUS) return true;
    }
    for (const k in m.bases) {
      const base = m.bases[k];
      if (Math.hypot(x - base.x, y - base.y) < m.CORE_RADIUS + HERO_RADIUS) return true;
    }
    return false;
  };

  Nav.prototype._build = function () {
    const c = this.cell;
    for (let r = 0; r < this.rows; r++) {
      for (let q = 0; q < this.cols; q++) {
        this.blocked[r * this.cols + q] = this.pointHitsSolid(q * c + c / 2, r * c + c / 2) ? 1 : 0;
      }
    }
  };

  Nav.prototype.cellOf = function (x, y) {
    const q = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cell)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cell)));
    return [q, r];
  };

  Nav.prototype.isBlocked = function (x, y) {
    const [q, r] = this.cellOf(x, y);
    return this.blocked[r * this.cols + q] === 1;
  };

  // 막힌 곳을 클릭하면, 그 근처에서 가장 가까운 걸을 수 있는 칸을 찾습니다.
  Nav.prototype.nearestFree = function (x, y) {
    if (!this.isBlocked(x, y)) return { x, y };
    const [q0, r0] = this.cellOf(x, y);
    const c = this.cell;
    for (let ring = 1; ring < 60; ring++) {
      let best = null, bestD = Infinity;
      for (let dr = -ring; dr <= ring; dr++) {
        for (let dq = -ring; dq <= ring; dq++) {
          if (Math.max(Math.abs(dq), Math.abs(dr)) !== ring) continue;
          const q = q0 + dq, r = r0 + dr;
          if (q < 0 || r < 0 || q >= this.cols || r >= this.rows) continue;
          if (this.blocked[r * this.cols + q]) continue;
          const cx = q * c + c / 2, cy = r * c + c / 2;
          const d = Math.hypot(cx - x, cy - y);
          if (d < bestD) { bestD = d; best = { x: cx, y: cy }; }
        }
      }
      if (best) return best;
    }
    return null;
  };

  // 두 점 사이를 똑바로 걸어갈 수 있는지
  Nav.prototype.lineClear = function (ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const steps = Math.ceil(d / 6);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this.isBlocked(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  };

  // A* 길찾기. 결과: [{x,y}, ...] (출발점은 빼고, 도착점까지)
  Nav.prototype.findPath = function (sx, sy, tx, ty) {
    const goal = this.nearestFree(tx, ty);
    if (!goal) return [];
    const start = this.isBlocked(sx, sy) ? this.nearestFree(sx, sy) : { x: sx, y: sy };
    if (!start) return [];
    if (this.lineClear(start.x, start.y, goal.x, goal.y)) return [goal];

    const cols = this.cols, rows = this.rows, N = cols * rows;
    const [sq, sr] = this.cellOf(start.x, start.y);
    const [gq, gr] = this.cellOf(goal.x, goal.y);
    const sIdx = sr * cols + sq, gIdx = gr * cols + gq;

    const g = new Float32Array(N).fill(Infinity);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const heap = []; // [f, idx] 작은 값이 먼저 나오는 더미

    const push = (f, idx) => {
      heap.push([f, idx]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    const h = (q, r) => {
      const dx = Math.abs(q - gq), dy = Math.abs(r - gr);
      return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
    };

    g[sIdx] = 0;
    push(h(sq, sr), sIdx);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    let found = false;

    while (heap.length) {
      const [, idx] = pop();
      if (closed[idx]) continue;
      closed[idx] = 1;
      if (idx === gIdx) { found = true; break; }
      const q = idx % cols, r = (idx / cols) | 0;
      for (const [dq, dr, cost] of dirs) {
        const nq = q + dq, nr = r + dr;
        if (nq < 0 || nr < 0 || nq >= cols || nr >= rows) continue;
        const n = nr * cols + nq;
        if (this.blocked[n] || closed[n]) continue;
        // 대각선으로 벽 모서리를 스치지 않도록
        if (dq && dr && (this.blocked[r * cols + nq] || this.blocked[nr * cols + q])) continue;
        const ng = g[idx] + cost;
        if (ng < g[n]) {
          g[n] = ng;
          came[n] = idx;
          push(ng + h(nq, nr), n);
        }
      }
    }
    if (!found) return [];

    // 칸 목록 → 점 목록
    const c = this.cell;
    const raw = [];
    for (let i = gIdx; i !== -1 && i !== sIdx; i = came[i]) {
      raw.push({ x: (i % cols) * c + c / 2, y: ((i / cols) | 0) * c + c / 2 });
    }
    raw.reverse();
    raw[raw.length - 1] = goal;

    // 똑바로 갈 수 있는 곳은 건너뛰어 길을 매끄럽게
    const out = [];
    let cur = start, i = 0;
    while (i < raw.length) {
      let j = raw.length - 1;
      while (j > i && !this.lineClear(cur.x, cur.y, raw[j].x, raw[j].y)) j--;
      out.push(raw[j]);
      cur = raw[j];
      i = j + 1;
    }
    return out;
  };

  IR.Nav = Nav;
  IR.HERO_RADIUS = HERO_RADIUS;
})(window.IR);
