// 잉크로드 - 손그림 지도 그리기
// 그림 파일 없이, 코드로 양피지·잉크·수채화 느낌의 지도를 한 장 그립니다.
// 정해진 난수(씨앗 값)를 쓰기 때문에 매번 똑같은 지도가 나옵니다.
window.IR = window.IR || {};

(function (IR) {
  const INK = '#3a2717';
  const PAPER = '#ead9b1';
  const DIRT = '#d8bd8a';
  const FONT = '"Nanum Pen Script", "Gowun Batang", serif';

  // ── 붓·펜 도구들 ─────────────────────────────────────────────

  // 선을 잘게 나누고 조금씩 흔들어 손으로 그은 느낌을 냅니다.
  function wobble(pts, amp, step, rnd) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const d = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.round(d / step));
      const nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1);
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const j = (i === 0 && k === 0) ? 0 : (rnd() - 0.5) * 2 * amp;
        out.push([ax + (bx - ax) * t + nx * j, ay + (by - ay) * t + ny * j]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }

  function tracePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  // 잉크 선: 두 번 살짝 다르게 그어 스케치 느낌
  function inkLine(ctx, pts, width, rnd, alpha) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = (alpha || 0.85) * (pass ? 0.45 : 1);
      ctx.lineWidth = width * (pass ? 0.6 : 1);
      tracePath(ctx, wobble(pts, 1.6, 10, rnd));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 울퉁불퉁한 둥근 모양 (수채화 얼룩, 나무 머리, 바위)
  function blobPts(cx, cy, r, irr, rnd, n) {
    n = n || 14;
    const pts = [];
    const ph = rnd() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (1 + Math.sin(a * 3 + ph) * irr * 0.5 + (rnd() - 0.5) * irr);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return pts;
  }
  function closedPath(ctx, pts) {
    ctx.beginPath();
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(pts[n - 1], pts[0]);
    ctx.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      m = mid(p, q);
      ctx.quadraticCurveTo(p[0], p[1], m[0], m[1]);
    }
    ctx.closePath();
  }
  function wash(ctx, cx, cy, r, color, alpha, rnd, irr) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    closedPath(ctx, blobPts(cx, cy, r, irr == null ? 0.35 : irr, rnd));
    ctx.fill();
    ctx.restore();
  }

  function label(ctx, text, x, y, size, alpha, rot) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 종이 색 테두리로 글씨가 그림 위에서도 잘 보이게
    ctx.globalAlpha = 0.75 * alpha;
    ctx.lineWidth = 6;
    ctx.strokeStyle = PAPER;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // ── 지도 조각들 ─────────────────────────────────────────────

  function drawParchment(ctx, m, rnd) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, m.W, m.H);
    // 오래된 얼룩
    for (let i = 0; i < 70; i++) {
      wash(ctx, rnd() * m.W, rnd() * m.H, 80 + rnd() * 260, rnd() < 0.5 ? '#c9a56a' : '#f6ead0', 0.07 + rnd() * 0.06, rnd, 0.6);
    }
    // 종이 결 (작은 점과 섬유)
    for (let i = 0; i < 45000; i++) {
      ctx.globalAlpha = 0.05 + rnd() * 0.08;
      ctx.fillStyle = rnd() < 0.7 ? '#8a6a3e' : '#fff8e6';
      ctx.fillRect(rnd() * m.W, rnd() * m.H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
    }
    ctx.strokeStyle = '#8a6a3e';
    for (let i = 0; i < 900; i++) {
      const x = rnd() * m.W, y = rnd() * m.H, a = rnd() * 6.28, l = 6 + rnd() * 18;
      ctx.globalAlpha = 0.05;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // 옛 지도의 방위선 (아주 옅게)
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.06;
    ctx.lineWidth = 1.2;
    [[1600, 800], [700, 1450], [2500, 150]].forEach(([cx, cy]) => {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 4000, cy + Math.sin(a) * 4000);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawGrass(ctx, m, rnd) {
    // 들판 전체에 옅은 초록 물감
    for (let i = 0; i < 260; i++) {
      wash(ctx, rnd() * m.W, rnd() * m.H, 60 + rnd() * 160, rnd() < 0.5 ? '#7f9a55' : '#9aae66', 0.06, rnd, 0.6);
    }
    // 숲 구역은 더 짙게
    for (const z of m.zones) {
      for (let i = 0; i < 70; i++) {
        const x = z.x0 + rnd() * (z.x1 - z.x0), y = z.y0 + rnd() * (z.y1 - z.y0);
        wash(ctx, x, y, 50 + rnd() * 110, rnd() < 0.5 ? '#5f7d3e' : '#7a944d', 0.07, rnd, 0.6);
      }
    }
    // 가장자리 숲
    const b = m.border;
    for (let i = 0; i < 260; i++) {
      const side = (rnd() * 4) | 0;
      let x, y;
      if (side === 0) { x = rnd() * b.left; y = rnd() * m.H; }
      else if (side === 1) { x = b.right + rnd() * (m.W - b.right); y = rnd() * m.H; }
      else if (side === 2) { x = rnd() * m.W; y = rnd() * b.top; }
      else { x = rnd() * m.W; y = b.bottom + rnd() * (m.H - b.bottom); }
      wash(ctx, x, y, 50 + rnd() * 80, '#4f6b34', 0.1, rnd, 0.5);
    }
  }

  function drawLanes(ctx, m, rnd) {
    const center = m.lanes.map((l) => wobble(l.pts, 7, 60, rnd));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 1) 잉크 테두리 (모든 길 먼저)
    center.forEach((pts) => {
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = m.LANE_WIDTH + 6;
      tracePath(ctx, pts);
      ctx.stroke();
    });
    // 2) 흙길 색 (테두리 위를 덮어 안쪽만 남김)
    center.forEach((pts) => {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = DIRT;
      ctx.lineWidth = m.LANE_WIDTH;
      tracePath(ctx, pts);
      ctx.stroke();
    });
    // 3) 흙 얼룩과 수레바퀴 자국
    center.forEach((pts) => {
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = '#b8925a';
      ctx.lineWidth = m.LANE_WIDTH * 0.7;
      tracePath(ctx, wobble(pts, 10, 50, rnd));
      ctx.stroke();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([22, 16]);
      [-22, 22].forEach((off) => {
        const p2 = pts.map(([x, y]) => [x + off * 0.3, y + off]);
        tracePath(ctx, wobble(p2, 2, 30, rnd));
        ctx.stroke();
      });
      ctx.setLineDash([]);
    });
    ctx.restore();
    // 자갈
    m.lanes.forEach((l) => {
      for (let i = 0; i < l.pts.length - 1; i++) {
        const [ax, ay] = l.pts[i], [bx, by] = l.pts[i + 1];
        const d = Math.hypot(bx - ax, by - ay);
        for (let k = 0; k < d / 22; k++) {
          const t = rnd();
          const off = (rnd() - 0.5) * m.LANE_WIDTH * 0.85;
          const nx = -(by - ay) / d, ny = (bx - ax) / d;
          const x = ax + (bx - ax) * t + nx * off, y = ay + (by - ay) * t + ny * off;
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = rnd() < 0.5 ? '#9c7a4a' : '#f3e4c2';
          ctx.beginPath();
          ctx.ellipse(x, y, 1.5 + rnd() * 2.5, 1 + rnd() * 1.6, rnd() * 3, 0, 6.28);
          ctx.fill();
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  function drawRiver(ctx, m, rnd) {
    const r = m.river;
    const left = [], right = [];
    for (let y = -20; y <= m.H + 20; y += 16) {
      const cx = r.x(y);
      left.push([cx - r.halfWidth + Math.sin(y / 37) * 5 + (rnd() - 0.5) * 4, y]);
      right.push([cx + r.halfWidth + Math.sin(y / 41 + 2) * 5 + (rnd() - 0.5) * 4, y]);
    }
    const band = (scale, color, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      left.forEach(([x, y], i) => {
        const cx = r.x(y);
        const px = cx + (x - cx) * scale;
        i ? ctx.lineTo(px, y) : ctx.moveTo(px, y);
      });
      for (let i = right.length - 1; i >= 0; i--) {
        const [x, y] = right[i];
        const cx = r.x(y);
        ctx.lineTo(cx + (x - cx) * scale, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    band(1.0, '#9cc2d4', 0.85);
    band(0.92, '#7fb0c9', 0.35);
    band(0.7, '#5f97b8', 0.22);
    band(0.35, '#4c84a8', 0.15);
    // 물감 번짐
    for (let i = 0; i < 90; i++) {
      const y = rnd() * m.H;
      wash(ctx, r.x(y) + (rnd() - 0.5) * r.halfWidth * 1.2, y, 20 + rnd() * 50, rnd() < 0.5 ? '#4f86ab' : '#d8ecf2', 0.1, rnd, 0.6);
    }
    // 강둑 잉크 선
    inkLine(ctx, left, 2.6, rnd);
    inkLine(ctx, right, 2.6, rnd);
    // 물결 표시
    ctx.save();
    ctx.strokeStyle = '#2f5a78';
    ctx.lineCap = 'round';
    for (let i = 0; i < 140; i++) {
      const y = rnd() * m.H;
      const x = r.x(y) + (rnd() - 0.5) * r.halfWidth * 1.5;
      const w = 8 + rnd() * 8;
      ctx.globalAlpha = 0.35 + rnd() * 0.25;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x - w / 2, y - 5, x, y);
      ctx.quadraticCurveTo(x + w / 2, y + 5, x + w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBridges(ctx, m, rnd) {
    const ys = m.lanes.map((l) => (l.pts.length === 2 ? l.pts[0][1] : l.pts[1][1]));
    ys.forEach((y) => {
      const cx = m.river.x(y);
      const x0 = cx - m.river.halfWidth - 26, x1 = cx + m.river.halfWidth + 26;
      const hw = m.LANE_WIDTH / 2 - 4;
      ctx.save();
      // 다리 그림자
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#1f2f3a';
      ctx.fillRect(x0 + 6, y - hw + 10, x1 - x0, hw * 2);
      // 널빤지
      ctx.globalAlpha = 1;
      for (let x = x0; x < x1; x += 14) {
        ctx.fillStyle = rnd() < 0.5 ? '#b98d58' : '#a87c4a';
        ctx.fillRect(x, y - hw + (rnd() - 0.5) * 3, 13, hw * 2 + (rnd() - 0.5) * 4);
      }
      for (let x = x0; x <= x1; x += 14) {
        inkLine(ctx, [[x, y - hw], [x, y + hw]], 1.1, rnd, 0.55);
      }
      // 난간
      inkLine(ctx, [[x0, y - hw], [x1, y - hw]], 3, rnd);
      inkLine(ctx, [[x0, y + hw], [x1, y + hw]], 3, rnd);
      for (let x = x0; x <= x1; x += (x1 - x0) / 4) {
        ctx.fillStyle = '#7a5530';
        [y - hw, y + hw].forEach((py) => {
          ctx.beginPath();
          ctx.arc(x, py, 5, 0, 6.28);
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      }
      ctx.restore();
    });
  }

  // 나무 한 그루 (위에서 내려다본 둥근 나무 머리)
  function tree(ctx, x, y, r, rnd, dark) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#2b2a1a';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.35, y + r * 0.55, r * 0.95, r * 0.6, 0, 0, 6.28);
    ctx.fill();
    ctx.globalAlpha = 1;
    // 줄기
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 2.5, y + r * 0.2, 5, r * 0.55);
    const pts = blobPts(x, y - r * 0.15, r, 0.28, rnd, 11);
    ctx.fillStyle = dark ? '#5a7a3a' : '#71924a';
    closedPath(ctx, pts);
    ctx.fill();
    // 밝은 쪽, 어두운 쪽
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#a9c06e';
    closedPath(ctx, blobPts(x - r * 0.28, y - r * 0.45, r * 0.5, 0.3, rnd, 9));
    ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#2f4a22';
    closedPath(ctx, blobPts(x + r * 0.25, y + r * 0.1, r * 0.55, 0.3, rnd, 9));
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    closedPath(ctx, pts);
    ctx.stroke();
    // 잎 결 몇 줄
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = 0.3 + rnd() * 1.2;
      ctx.beginPath();
      ctx.arc(x + (rnd() - 0.3) * r * 0.6, y - r * 0.1 + (rnd() - 0.3) * r * 0.5, r * 0.3, a, a + 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function rock(ctx, x, y, r, rnd) {
    const pts = blobPts(x, y, r, 0.35, rnd, 8);
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#2b2a1a';
    closedPath(ctx, pts.map(([px, py]) => [px + 4, py + 5]));
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#a49a86';
    closedPath(ctx, pts);
    ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#5f574a';
    closedPath(ctx, blobPts(x + r * 0.25, y + r * 0.2, r * 0.55, 0.3, rnd, 7));
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    closedPath(ctx, pts);
    ctx.stroke();
    ctx.restore();
  }

  function grassTuft(ctx, x, y, rnd) {
    ctx.save();
    ctx.strokeStyle = '#3f5a2a';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const bx = x + (i - 1.5) * 3;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.quadraticCurveTo(bx + (rnd() - 0.5) * 4, y - 5, bx + (i - 1.5) * 2.2, y - 8 - rnd() * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWoods(ctx, m, rnd, nav) {
    const items = [];
    // 벽 = 빽빽한 나무 덤불
    for (const w of m.walls) {
      for (let i = 0; i < w.pts.length - 1; i++) {
        const [ax, ay] = w.pts[i], [bx, by] = w.pts[i + 1];
        const d = Math.hypot(bx - ax, by - ay);
        for (let s = 0; s <= d; s += 20) {
          const t = s / d;
          for (let k = 0; k < 2; k++) {
            const a = rnd() * 6.28, rr = rnd() * w.r * 0.6;
            items.push({ kind: 'tree', x: ax + (bx - ax) * t + Math.cos(a) * rr, y: ay + (by - ay) * t + Math.sin(a) * rr, r: 20 + rnd() * 10, dark: rnd() < 0.5 });
          }
        }
      }
      // 벽 끝에 바위 하나씩
      const e = w.pts[w.pts.length - 1];
      items.push({ kind: 'rock', x: e[0] + (rnd() - 0.5) * 30, y: e[1] + (rnd() - 0.5) * 30, r: 16 + rnd() * 8 });
    }
    // 가장자리 숲 (지도 바깥 테두리)
    const b = m.border;
    for (let x = 10; x < m.W; x += 34) {
      items.push({ kind: 'tree', x: x + (rnd() - 0.5) * 18, y: 30 + rnd() * (b.top - 40), r: 22 + rnd() * 12, dark: true });
      items.push({ kind: 'tree', x: x + (rnd() - 0.5) * 18, y: b.bottom + 20 + rnd() * (m.H - b.bottom - 30), r: 22 + rnd() * 12, dark: true });
    }
    for (let y = b.top; y < b.bottom; y += 34) {
      items.push({ kind: 'tree', x: 20 + rnd() * (b.left - 40), y: y + (rnd() - 0.5) * 18, r: 22 + rnd() * 12, dark: true });
      items.push({ kind: 'tree', x: b.right + 20 + rnd() * (m.W - b.right - 40), y: y + (rnd() - 0.5) * 18, r: 22 + rnd() * 12, dark: true });
    }
    // 숲 구역 안에 드문드문 나무 (걸을 수 있는 곳에만, 캠프·길과 떨어지게)
    const nearCamp = (x, y) => m.camps.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 90);
    for (const z of m.zones) {
      let placed = 0, tries = 0;
      while (placed < 14 && tries++ < 400) {
        const x = z.x0 + 30 + rnd() * (z.x1 - z.x0 - 60), y = z.y0 + 30 + rnd() * (z.y1 - z.y0 - 60);
        if (Math.abs(x - m.river.x(y)) < m.river.halfWidth + 60) continue;
        if (nav.isBlocked(x, y) || nearCamp(x, y)) continue;
        // 작은 나무는 장식이라 길을 막지 않지만, 너무 촘촘하지 않게
        if (items.some((it) => it.small && Math.hypot(it.x - x, it.y - y) < 120)) continue;
        items.push({ kind: 'tree', x, y, r: 13 + rnd() * 5, dark: false, small: true });
        placed++;
      }
    }
    // 덤불 (풀숲)
    for (let i = 0; i < 520; i++) {
      const z = m.zones[(rnd() * 4) | 0];
      const x = z.x0 + rnd() * (z.x1 - z.x0), y = z.y0 + rnd() * (z.y1 - z.y0);
      if (Math.abs(x - m.river.x(y)) < m.river.halfWidth + 10) continue;
      grassTuft(ctx, x, y, rnd);
    }
    items.sort((a, c) => a.y - c.y);
    for (const it of items) {
      if (it.kind === 'tree') tree(ctx, it.x, it.y, it.r, rnd, it.dark);
      else rock(ctx, it.x, it.y, it.r, rnd);
    }
  }

  function drawCamps(ctx, m, rnd) {
    for (const [x, y] of m.camps) {
      wash(ctx, x, y, 52, '#e9dcae', 0.55, rnd, 0.3);
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([6, 7]);
      ctx.lineWidth = 1.6;
      closedPath(ctx, blobPts(x, y, 46, 0.12, rnd, 16));
      ctx.stroke();
      ctx.setLineDash([]);
      // 발자국 그림
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(x, y + 5, 9, 7.5, 0, 0, 6.28);
      ctx.fill();
      [[-11, -8], [-4, -14], [4, -14], [11, -8]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.ellipse(x + dx, y + dy, 3.4, 4.4, dx * 0.04, 0, 6.28);
        ctx.fill();
      });
      ctx.restore();
    }
  }

  function drawTurtle(ctx, x, y, rnd) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#1d2a33';
    ctx.beginPath(); ctx.ellipse(6, 10, 50, 34, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#5e7f5a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    // 다리와 머리
    [[-34, -22], [34, -22], [-34, 22], [34, 22]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.ellipse(dx, dy, 11, 8, Math.atan2(dy, dx), 0, 6.28); ctx.fill(); ctx.stroke();
    });
    ctx.beginPath(); ctx.ellipse(0, -44, 12, 14, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-5, -48, 2.2, 0, 6.28); ctx.arc(5, -48, 2.2, 0, 6.28); ctx.fill();
    // 등딱지 (먹물이 번진 무늬)
    ctx.fillStyle = '#3c5148';
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 34, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e9dcae';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.28;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 30); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 11, 0, 0, 6.28); ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#11181c';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc((rnd() - 0.5) * 50, (rnd() - 0.5) * 40, 2 + rnd() * 4, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }

  function drawGolem(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#1d2a33';
    ctx.beginPath(); ctx.ellipse(6, 30, 52, 20, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    const block = (bx, by, w, h, c) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(bx + 3, by); ctx.lineTo(bx + w, by + 2); ctx.lineTo(bx + w - 2, by + h); ctx.lineTo(bx, by + h - 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
    };
    block(-36, 4, 20, 30, '#9b9180');   // 다리
    block(16, 4, 20, 30, '#9b9180');
    block(-58, -34, 22, 40, '#a9a08d'); // 팔
    block(36, -34, 22, 40, '#a9a08d');
    block(-38, -42, 76, 52, '#b6ad99'); // 몸
    block(-16, -66, 32, 26, '#a9a08d'); // 머리
    ctx.fillStyle = '#e8b04a';
    ctx.fillRect(-9, -57, 5, 4); ctx.fillRect(4, -57, 5, 4);
    // 가슴의 나침반
    ctx.fillStyle = '#efe2bd';
    ctx.beginPath(); ctx.arc(0, -16, 17, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b0402c';
    ctx.beginPath(); ctx.moveTo(0, -31); ctx.lineTo(5, -16); ctx.lineTo(-5, -16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(5, -16); ctx.lineTo(-5, -16); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawMonsters(ctx, m, rnd) {
    for (const mo of m.monsters) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath(); ctx.arc(mo.x, mo.y, 92, 0, 6.28); ctx.stroke();
      ctx.restore();
      if (mo.kind === 'turtle') drawTurtle(ctx, mo.x, mo.y, rnd);
      else drawGolem(ctx, mo.x, mo.y);
      label(ctx, mo.name, mo.x, mo.y + 76, 30, 0.9);
    }
  }

  function drawTower(ctx, t, m, rnd) {
    const color = m.bases[t.team].color;
    const { x, y } = t;
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#2b2a1a';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 14, 30, 16, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    // 돌 받침
    ctx.fillStyle = '#c9bea4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 26, 0, 6.28); ctx.fill(); ctx.stroke();
    // 탑 몸통 (진영 색)
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(x, y - 6, 17, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    // 성가퀴 (탑 꼭대기 톱니)
    ctx.fillStyle = '#efe2bd';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28;
      ctx.beginPath(); ctx.rect(x + Math.cos(a) * 17 - 3, y - 6 + Math.sin(a) * 17 - 3, 6, 6); ctx.fill(); ctx.stroke();
    }
    // 깃발
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 44); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    const dir = t.team === 'dawn' ? 1 : -1;
    ctx.moveTo(x, y - 44); ctx.quadraticCurveTo(x + 12 * dir, y - 44, x + 22 * dir, y - 38); ctx.quadraticCurveTo(x + 12 * dir, y - 34, x, y - 32);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawBase(ctx, key, m, rnd) {
    const b = m.bases[key];
    const { x, y } = b;
    // 광장
    wash(ctx, x, y, 140, DIRT, 0.9, rnd, 0.12);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.85;
    closedPath(ctx, blobPts(x, y, 128, 0.06, rnd, 24));
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(x, y, 104, 0, 6.28); ctx.stroke();
    ctx.setLineDash([]);
    // 진영 색 빛
    const g = ctx.createRadialGradient(x, y, 10, x, y, 100);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 100, 0, 6.28); ctx.fill();
    // 심장석 (다이아몬드 모양 돌)
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#c9bea4';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, 50, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(x, y - 40); ctx.lineTo(x + 24, y); ctx.lineTo(x, y + 40); ctx.lineTo(x - 24, y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 30); ctx.lineTo(x + 6, y - 8); ctx.lineTo(x - 10, y - 2); ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, b.name, x, y + 78, 32, 0.95);
  }

  function drawVignette(ctx, m) {
    const g = (x0, y0, x1, y1) => {
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(70,40,15,0.55)');
      gr.addColorStop(1, 'rgba(70,40,15,0)');
      return gr;
    };
    ctx.save();
    ctx.fillStyle = g(0, 0, 160, 0); ctx.fillRect(0, 0, 160, m.H);
    ctx.fillStyle = g(m.W, 0, m.W - 160, 0); ctx.fillRect(m.W - 160, 0, 160, m.H);
    ctx.fillStyle = g(0, 0, 0, 140); ctx.fillRect(0, 0, m.W, 140);
    ctx.fillStyle = g(0, m.H, 0, m.H - 140); ctx.fillRect(0, m.H - 140, m.W, 140);
    ctx.restore();
  }

  function drawLabels(ctx, m) {
    m.lanes.forEach((l) => label(ctx, l.name, l.label[0], l.label[1], 38, 0.6));
    // 강 이름은 글자를 위에서 아래로 세워서
    [330, 1270].forEach((cy) => {
      ['잉', '크', '강'].forEach((ch, i) => {
        const y = cy + (i - 1) * 42;
        label(ctx, ch, m.river.x(y), y, 42, 0.7);
      });
    });
    const zoneNames = ['그늘숲', '그늘숲', '그늘숲', '그늘숲'];
    m.zones.forEach((z, i) => {
      const cx = (z.x0 + z.x1) / 2, cy = i < 2 ? z.y0 + 40 : z.y1 - 30;
      label(ctx, zoneNames[i], cx, cy, 30, 0.45);
    });
  }

  // 지도 전체를 그려 canvas 하나로 돌려줍니다.
  IR.paintMap = function (map, nav) {
    const canvas = document.createElement('canvas');
    canvas.width = map.W;
    canvas.height = map.H;
    const ctx = canvas.getContext('2d');
    const rnd = map.rng(20261222);
    drawParchment(ctx, map, rnd);
    drawGrass(ctx, map, rnd);
    drawLanes(ctx, map, rnd);
    drawRiver(ctx, map, rnd);
    drawBridges(ctx, map, rnd);
    drawCamps(ctx, map, rnd);
    drawWoods(ctx, map, rnd, nav);
    drawMonsters(ctx, map, rnd);
    map.towers.forEach((t) => drawTower(ctx, t, map, rnd));
    drawBase(ctx, 'dawn', map, rnd);
    drawBase(ctx, 'dusk', map, rnd);
    drawLabels(ctx, map);
    drawVignette(ctx, map);
    return canvas;
  };

  // 영웅 그림 (물결검 세아 - 새벽 왕국 검사)
  IR.paintHero = function () {
    const c = document.createElement('canvas');
    c.width = 72; c.height = 84;
    const ctx = c.getContext('2d');
    const x = 36, y = 46;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    // 망토
    ctx.fillStyle = '#3d7fb8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 14);
    ctx.quadraticCurveTo(x - 24, y + 6, x - 18, y + 26);
    ctx.quadraticCurveTo(x, y + 32, x + 18, y + 24);
    ctx.quadraticCurveTo(x + 20, y + 4, x + 6, y - 14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#1f4e78';
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 10); ctx.quadraticCurveTo(x + 18, y + 6, x + 16, y + 24); ctx.quadraticCurveTo(x + 6, y + 28, x + 2, y + 26); ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // 검 (물결 모양 칼날)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#d6e6ef';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 4);
    ctx.quadraticCurveTo(x + 24, y - 6, x + 22, y - 16);
    ctx.quadraticCurveTo(x + 30, y - 26, x + 30, y - 38);
    ctx.lineTo(x + 34, y - 36);
    ctx.quadraticCurveTo(x + 34, y - 24, x + 27, y - 14);
    ctx.quadraticCurveTo(x + 28, y - 4, x + 18, y + 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 10, y + 2); ctx.lineTo(x + 22, y + 10); ctx.lineWidth = 3.2; ctx.stroke();
    // 머리
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#f0d2b0';
    ctx.beginPath(); ctx.arc(x, y - 22, 12, 0, 6.28); ctx.fill(); ctx.stroke();
    // 머리카락
    ctx.fillStyle = '#2d3e57';
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 22);
    ctx.quadraticCurveTo(x - 12, y - 38, x + 2, y - 36);
    ctx.quadraticCurveTo(x + 14, y - 36, x + 13, y - 24);
    ctx.quadraticCurveTo(x + 4, y - 30, x - 4, y - 26);
    ctx.quadraticCurveTo(x - 8, y - 22, x - 13, y - 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 눈
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + 5, y - 21, 1.8, 0, 6.28); ctx.fill();
    return c;
  };

  IR.MAP_FONT = FONT;
})(window.IR);
