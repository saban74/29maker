// 잉크로드 - 움직이는 것들의 그림 (영웅, 병사, 망루, 심장석, 기술 효과)
// 그림 파일 없이 코드로 그려서 Phaser 에 "texture(그림 조각)"로 등록합니다.
// TEX 표의 ox, oy 는 그림에서 "발 밑(기준점)"이 어디인지입니다. (0~1 비율)
window.IR = window.IR || {};

(function (IR) {
  const { INK, blobPts, closedPath } = IR.art;
  const TEAM = { dawn: '#3d7fb8', dusk: '#c4603a' };
  const TEAM_DARK = { dawn: '#1f4e78', dusk: '#7a3418' };

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    return [c, ctx];
  }

  // ── 영웅 ────────────────────────────────────────────

  // 물결검 세아 (새벽 왕국 검사)
  function heroSea() {
    const [c, ctx] = canvas(72, 84);
    const x = 36, y = 46;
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
    // 물결 모양 칼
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
    ctx.fillStyle = '#2d3e57';
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 22);
    ctx.quadraticCurveTo(x - 12, y - 38, x + 2, y - 36);
    ctx.quadraticCurveTo(x + 14, y - 36, x + 13, y - 24);
    ctx.quadraticCurveTo(x + 4, y - 30, x - 4, y - 26);
    ctx.quadraticCurveTo(x - 8, y - 22, x - 13, y - 16);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + 5, y - 21, 1.8, 0, 6.28); ctx.fill();
    return c;
  }

  // 덩굴활 키리 (황혼 부족 사수)
  function heroKiri() {
    const [c, ctx] = canvas(72, 84);
    const x = 34, y = 46;
    // 망토
    ctx.fillStyle = '#c4603a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 14);
    ctx.quadraticCurveTo(x - 22, y + 8, x - 16, y + 26);
    ctx.quadraticCurveTo(x, y + 31, x + 15, y + 25);
    ctx.quadraticCurveTo(x + 17, y + 4, x + 6, y - 14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#7a3418';
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 10); ctx.quadraticCurveTo(x + 16, y + 6, x + 13, y + 24); ctx.quadraticCurveTo(x + 6, y + 28, x + 2, y + 26); ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // 덩굴 활
    ctx.strokeStyle = '#4e6b37';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x + 14, y - 4, 24, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x + 14, y - 4, 24, -1.25, 1.25); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 21.5, y - 26.8); ctx.lineTo(x + 21.5, y + 18.8); ctx.stroke();
    ctx.fillStyle = '#7fae4a';
    [[x + 27, y - 22], [x + 33, y - 4], [x + 28, y + 14]].forEach(([lx, ly]) => {
      ctx.beginPath(); ctx.ellipse(lx, ly, 4, 2.4, 0.6, 0, 6.28); ctx.fill(); ctx.stroke();
    });
    // 머리 + 두건
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#e8c39d';
    ctx.beginPath(); ctx.arc(x, y - 22, 11.5, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a7a3a';
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 18);
    ctx.quadraticCurveTo(x - 14, y - 40, x + 2, y - 38);
    ctx.quadraticCurveTo(x + 14, y - 36, x + 12, y - 26);
    ctx.quadraticCurveTo(x + 2, y - 30, x - 6, y - 26);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + 5, y - 21, 1.8, 0, 6.28); ctx.fill();
    // 얼굴의 덩굴 무늬
    ctx.strokeStyle = '#4e6b37';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 17); ctx.quadraticCurveTo(x - 2, y - 14, x + 2, y - 17); ctx.stroke();
    return c;
  }

  // ── 병사 ────────────────────────────────────────────

  // 잉크 병사 (근접: 방패와 창 / 원거리: 깃펜 지팡이)
  function minion(team, ranged) {
    const [c, ctx] = canvas(44, 50);
    const x = 22, y = 30;
    const col = TEAM[team];
    ctx.lineWidth = 1.8;
    // 몸
    ctx.fillStyle = ranged ? '#efe2bd' : col;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 6);
    ctx.quadraticCurveTo(x - 12, y + 10, x - 8, y + 15);
    ctx.lineTo(x + 8, y + 15);
    ctx.quadraticCurveTo(x + 12, y + 10, x + 9, y - 6);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (ranged) {
      ctx.fillStyle = col;
      ctx.fillRect(x - 9, y + 4, 18, 4);
      ctx.strokeRect(x - 9, y + 4, 18, 4);
    }
    // 머리 (잉크 방울 같은 얼굴)
    ctx.fillStyle = '#3a2717';
    ctx.beginPath(); ctx.arc(x, y - 12, 8, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#f3e4c2';
    ctx.beginPath(); ctx.arc(x + 3, y - 13, 1.6, 0, 6.28); ctx.arc(x - 2, y - 13, 1.6, 0, 6.28); ctx.fill();
    if (ranged) {
      // 뾰족 모자 + 깃펜 지팡이
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - 9, y - 16); ctx.lineTo(x + 2, y - 30); ctx.lineTo(x + 9, y - 15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 13, y + 14); ctx.lineTo(x + 15, y - 18); ctx.stroke();
      ctx.fillStyle = '#f6f0dc';
      ctx.beginPath(); ctx.moveTo(x + 15, y - 18); ctx.quadraticCurveTo(x + 24, y - 24, x + 19, y - 34); ctx.quadraticCurveTo(x + 12, y - 26, x + 15, y - 18); ctx.fill(); ctx.stroke();
    } else {
      // 투구
      ctx.fillStyle = '#c9bea4';
      ctx.beginPath(); ctx.arc(x, y - 14, 8.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 창
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 12, y + 14); ctx.lineTo(x + 14, y - 24); ctx.stroke();
      ctx.fillStyle = '#d6e6ef';
      ctx.beginPath(); ctx.moveTo(x + 14, y - 32); ctx.lineTo(x + 18, y - 22); ctx.lineTo(x + 10, y - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      // 방패
      ctx.fillStyle = TEAM_DARK[team];
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x - 15, y - 4); ctx.lineTo(x - 5, y - 4); ctx.lineTo(x - 6, y + 8); ctx.lineTo(x - 10, y + 12); ctx.lineTo(x - 14, y + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    return c;
  }

  // ── 망루와 심장석 ────────────────────────────────────

  function tower(team) {
    const [c, ctx] = canvas(96, 110);
    const x = 48, y = 70;
    const col = TEAM[team];
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#2b2a1a';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 14, 30, 16, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#c9bea4';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 26, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(x, y - 6, 17, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.fillStyle = '#efe2bd';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.28;
      ctx.beginPath(); ctx.rect(x + Math.cos(a) * 17 - 3, y - 6 + Math.sin(a) * 17 - 3, 6, 6); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 52); ctx.stroke();
    ctx.fillStyle = col;
    const dir = team === 'dawn' ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x, y - 52); ctx.quadraticCurveTo(x + 14 * dir, y - 52, x + 26 * dir, y - 45); ctx.quadraticCurveTo(x + 14 * dir, y - 40, x, y - 38);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    return c;
  }

  // 무너진 망루 / 부서진 심장석 (돌무더기)
  function rubble(w, h, cx, cy, spread, rnd) {
    const [c, ctx] = canvas(w, h);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#2b2a1a';
    ctx.beginPath(); ctx.ellipse(cx + 6, cy + 10, spread * 1.1, spread * 0.55, 0, 0, 6.28); ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = rnd() * 6.28, d = rnd() * spread * 0.8;
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d * 0.6;
      const pts = blobPts(px, py, 5 + rnd() * 7, 0.4, rnd, 6);
      ctx.globalAlpha = 1;
      ctx.fillStyle = rnd() < 0.5 ? '#a49a86' : '#c9bea4';
      closedPath(ctx, pts); ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // 그을린 잉크 자국
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = INK;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(cx + (rnd() - 0.5) * spread, cy + (rnd() - 0.5) * spread * 0.5, 2 + rnd() * 3, 0, 6.28); ctx.fill();
    }
    return c;
  }

  function core(team) {
    const [c, ctx] = canvas(120, 120);
    const x = 60, y = 60;
    const col = TEAM[team];
    ctx.fillStyle = '#c9bea4';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, 50, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(x, y, 42, 0, 6.28); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 40); ctx.lineTo(x + 24, y); ctx.lineTo(x, y + 40); ctx.lineTo(x - 24, y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 30); ctx.lineTo(x + 6, y - 8); ctx.lineTo(x - 10, y - 2); ctx.closePath();
    ctx.fill();
    return c;
  }

  // ── 기술·공격 효과 ───────────────────────────────────

  function fxWave() { // 세아 Q: 물결 베기 (오른쪽을 향한 초승달 물결)
    const [c, ctx] = canvas(70, 100);
    ctx.fillStyle = '#8fc3df';
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 6);
    ctx.quadraticCurveTo(70, 50, 20, 94);
    ctx.quadraticCurveTo(46, 50, 20, 6);
    ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    ctx.strokeStyle = '#f3fbff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, 22); ctx.quadraticCurveTo(52, 50, 30, 78); ctx.stroke();
    return c;
  }

  function fxVine() { // 키리 Q: 덩굴 화살
    const [c, ctx] = canvas(64, 20);
    ctx.strokeStyle = '#4e6b37';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(2, 10); ctx.quadraticCurveTo(20, 2, 30, 10); ctx.quadraticCurveTo(42, 18, 52, 10); ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#7fae4a';
    ctx.beginPath(); ctx.moveTo(62, 10); ctx.lineTo(50, 4); ctx.lineTo(52, 10); ctx.lineTo(50, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    [[16, 5], [38, 15]].forEach(([lx, ly]) => { ctx.beginPath(); ctx.ellipse(lx, ly, 4, 2.2, 0.5, 0, 6.28); ctx.fill(); ctx.stroke(); });
    return c;
  }

  function fxArrow() {
    const [c, ctx] = canvas(40, 10);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(32, 5); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.moveTo(39, 5); ctx.lineTo(30, 1); ctx.lineTo(30, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c4603a';
    ctx.beginPath(); ctx.moveTo(2, 1); ctx.lineTo(7, 5); ctx.lineTo(2, 9); ctx.stroke();
    return c;
  }

  function fxOrb(color) {
    const [c, ctx] = canvas(32, 32);
    const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    g.addColorStop(0, '#fff8e6');
    g.addColorStop(0.4, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(16, 16, 15, 0, 6.28); ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(16, 16, 6, 0, 6.28); ctx.stroke();
    return c;
  }

  function fxInk() {
    const [c, ctx] = canvas(16, 16);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(8, 8, 4.5, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(3, 9, 2, 0, 6.28); ctx.fill();
    return c;
  }

  function fxSlash() { // 칼질 자국
    const [c, ctx] = canvas(70, 70);
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(20, 35, 30, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(20, 35, 33, -1.0, 1.0); ctx.stroke();
    return c;
  }

  function foot() {
    const [c, ctx] = canvas(10, 14);
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(5, 7, 3.5, 5.5, 0, 0, 6.28); ctx.fill();
    return c;
  }


  // ── 새 영웅들 (3단계) ─────────────────────────────
  // 공통 몸통: 망토와 머리
  function body(ctx, x, y, cloak, dark) {
    ctx.fillStyle = cloak;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 14);
    ctx.quadraticCurveTo(x - 23, y + 7, x - 17, y + 26);
    ctx.quadraticCurveTo(x, y + 31, x + 16, y + 25);
    ctx.quadraticCurveTo(x + 18, y + 4, x + 6, y - 14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 10); ctx.quadraticCurveTo(x + 16, y + 6, x + 14, y + 24); ctx.quadraticCurveTo(x + 6, y + 28, x + 2, y + 26); ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  function head(ctx, x, y, skin) {
    ctx.lineWidth = 2.2;
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(x, y - 22, 12, 0, 6.28); ctx.fill(); ctx.stroke();
  }
  function eye(ctx, x, y) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(x + 5, y - 21, 1.8, 0, 6.28); ctx.fill();
  }

  function heroBran() { // 바위등 브란: 등에 성벽 조각, 덥수룩한 수염
    const [c, ctx] = canvas(76, 88);
    const x = 36, y = 50;
    // 등의 성벽 조각
    ctx.fillStyle = '#b6ad99';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.rect(x - 26, y - 34, 30, 40); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 1.2;
    [[x - 26, y - 22, x + 4, y - 22], [x - 26, y - 10, x + 4, y - 10], [x - 12, y - 34, x - 12, y - 22], [x - 18, y - 22, x - 18, y - 10], [x - 6, y - 10, x - 6, y + 6]].forEach(([a, b, c2, d]) => {
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke();
    });
    ctx.fillStyle = '#efe2bd';
    for (let i = 0; i < 3; i++) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.rect(x - 26 + i * 11, y - 40, 7, 6); ctx.fill(); ctx.stroke(); }
    body(ctx, x + 2, y, '#7a6a4a', '#3f3424');
    // 굵은 팔과 주먹
    ctx.fillStyle = '#d9b48f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 20, y + 4, 7, 0, 6.28); ctx.fill(); ctx.stroke();
    head(ctx, x + 2, y, '#d9b48f');
    // 수염
    ctx.fillStyle = '#8a5a2a';
    ctx.beginPath(); ctx.moveTo(x - 8, y - 20); ctx.quadraticCurveTo(x + 2, y - 2, x + 14, y - 18); ctx.quadraticCurveTo(x + 4, y - 14, x - 8, y - 20); ctx.fill(); ctx.stroke();
    eye(ctx, x + 2, y);
    return c;
  }

  function heroOren() { // 별잉크 오렌: 별 모자와 깃펜 지팡이
    const [c, ctx] = canvas(72, 92);
    const x = 34, y = 54;
    body(ctx, x, y, '#5b4a9a', '#2c2350');
    ctx.fillStyle = '#efe2bd';
    [[x - 8, y + 8], [x + 4, y + 16], [x - 2, y - 2]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, 6.28); ctx.fill(); });
    // 지팡이
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 22, y - 30); ctx.stroke();
    const g = ctx.createRadialGradient(x + 22, y - 34, 1, x + 22, y - 34, 11);
    g.addColorStop(0, '#fff8e6'); g.addColorStop(0.5, '#b9a8ff'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 22, y - 34, 11, 0, 6.28); ctx.fill();
    head(ctx, x, y, '#f0d2b0');
    eye(ctx, x, y);
    // 뾰족한 별 모자
    ctx.fillStyle = '#5b4a9a';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x - 16, y - 28); ctx.quadraticCurveTo(x - 4, y - 36, x + 15, y - 28); ctx.lineTo(x + 2, y - 58); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d36a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.4 : 5.5; ctx.lineTo(x + 1 + Math.cos(a) * r, y - 41 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    return c;
  }

  function heroMuga() { // 모닥불 무가: 털 두건과 불씨 지팡이
    const [c, ctx] = canvas(72, 88);
    const x = 34, y = 50;
    body(ctx, x, y, '#b5502a', '#5e2410');
    // 털 목도리
    ctx.fillStyle = '#e9dcc0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y - 11, 13, 6, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    // 불씨 지팡이
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 20, y - 24); ctx.stroke();
    ctx.fillStyle = '#f0a03a';
    ctx.beginPath(); ctx.moveTo(x + 20, y - 44); ctx.quadraticCurveTo(x + 30, y - 32, x + 22, y - 24); ctx.quadraticCurveTo(x + 12, y - 30, x + 20, y - 44); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff1b8';
    ctx.beginPath(); ctx.moveTo(x + 21, y - 36); ctx.quadraticCurveTo(x + 25, y - 30, x + 21, y - 26); ctx.quadraticCurveTo(x + 17, y - 30, x + 21, y - 36); ctx.fill();
    head(ctx, x, y, '#c8946a');
    // 털 두건
    ctx.fillStyle = '#8a6a48'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x - 14, y - 18); ctx.quadraticCurveTo(x - 16, y - 40, x + 1, y - 38); ctx.quadraticCurveTo(x + 14, y - 37, x + 13, y - 26); ctx.quadraticCurveTo(x + 2, y - 31, x - 7, y - 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    eye(ctx, x, y);
    // 얼굴의 불꽃 무늬
    ctx.strokeStyle = '#f0a03a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 4, y - 16); ctx.lineTo(x, y - 20); ctx.lineTo(x + 3, y - 16); ctx.stroke();
    return c;
  }

  function heroJar() { // 뿔가면 자르: 뿔 달린 가면과 휜 칼
    const [c, ctx] = canvas(76, 90);
    const x = 34, y = 52;
    body(ctx, x, y, '#6e2a22', '#33100c');
    // 휜 칼
    ctx.fillStyle = '#d6e6ef'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 14, y + 6); ctx.quadraticCurveTo(x + 40, y - 6, x + 36, y - 36); ctx.quadraticCurveTo(x + 30, y - 12, x + 12, y + 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(x + 8, y + 2); ctx.lineTo(x + 18, y + 10); ctx.stroke();
    head(ctx, x, y, '#c08a64');
    // 가면
    ctx.fillStyle = '#efe2bd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 11, y - 30); ctx.quadraticCurveTo(x + 2, y - 36, x + 13, y - 30); ctx.lineTo(x + 11, y - 16); ctx.quadraticCurveTo(x + 1, y - 10, x - 9, y - 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(x - 3, y - 23, 2.4, 3.2, 0, 0, 6.28); ctx.ellipse(x + 6, y - 23, 2.4, 3.2, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = '#b0402c'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 1, y - 30); ctx.lineTo(x + 1, y - 18); ctx.stroke();
    ctx.strokeStyle = INK;
    // 뿔
    ctx.fillStyle = '#e8dcc0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 30); ctx.quadraticCurveTo(x - 24, y - 38, x - 18, y - 52); ctx.quadraticCurveTo(x - 14, y - 40, x - 4, y - 33); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 12, y - 30); ctx.quadraticCurveTo(x + 26, y - 38, x + 20, y - 52); ctx.quadraticCurveTo(x + 16, y - 40, x + 6, y - 33); ctx.closePath(); ctx.fill(); ctx.stroke();
    return c;
  }

  // ── 중립 괴수 ────────────────────────────────────
  function monBeast() { // 숲 짐승: 뿔 달린 잉크 멧돼지
    const [c, ctx] = canvas(76, 60);
    const x = 38, y = 38;
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#2b2a1a';
    ctx.beginPath(); ctx.ellipse(x + 4, y + 14, 28, 8, 0, 0, 6.28); ctx.fill();
    ctx.globalAlpha = 1; ctx.lineWidth = 2.2;
    ctx.fillStyle = '#5a4a3a';
    [[x - 16, y + 10], [x - 6, y + 12], [x + 8, y + 12], [x + 18, y + 10]].forEach(([lx, ly]) => { ctx.beginPath(); ctx.rect(lx - 3, ly - 6, 6, 10); ctx.fill(); ctx.stroke(); });
    ctx.fillStyle = '#6e5a44';
    ctx.beginPath(); ctx.ellipse(x - 2, y, 24, 15, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    // 갈기
    ctx.fillStyle = '#3a2717';
    ctx.beginPath(); ctx.moveTo(x - 20, y - 8); for (let i = 0; i < 6; i++) ctx.lineTo(x - 18 + i * 6, y - 16 - (i % 2) * 5); ctx.lineTo(x + 14, y - 8); ctx.closePath(); ctx.fill();
    // 머리와 엄니
    ctx.fillStyle = '#6e5a44';
    ctx.beginPath(); ctx.ellipse(x + 22, y + 2, 11, 9, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3ead0';
    ctx.beginPath(); ctx.moveTo(x + 28, y + 6); ctx.quadraticCurveTo(x + 36, y + 2, x + 34, y - 6); ctx.quadraticCurveTo(x + 32, y + 2, x + 26, y + 3); ctx.fill(); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#e8b04a';
    ctx.beginPath(); ctx.arc(x + 24, y - 1, 2, 0, 6.28); ctx.fill();
    return c;
  }
  function monTurtle() {
    const [c, ctx] = canvas(130, 130);
    IR.art.drawTurtle(ctx, 65, 72, IR.map.rng(5));
    return c;
  }
  function monGolem() {
    const [c, ctx] = canvas(140, 150);
    IR.art.drawGolem(ctx, 70, 92);
    return c;
  }

  function fxRock() {
    const [c, ctx] = canvas(30, 30);
    const pts = blobPts(15, 15, 11, 0.35, IR.map.rng(9), 8);
    ctx.fillStyle = '#a49a86'; closedPath(ctx, pts); ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    return c;
  }
  function fxStar() {
    const [c, ctx] = canvas(30, 30);
    const g = ctx.createRadialGradient(15, 15, 1, 15, 15, 14);
    g.addColorStop(0, '#fff8e6'); g.addColorStop(0.45, '#9d8cff'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(15, 15, 14, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#f3d36a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.6 : 6.5; ctx.lineTo(15 + Math.cos(a) * r, 15 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
    return c;
  }
  function fxEmber() {
    const [c, ctx] = canvas(30, 30);
    const g = ctx.createRadialGradient(15, 15, 1, 15, 15, 14);
    g.addColorStop(0, '#fff1b8'); g.addColorStop(0.5, '#f0a03a'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(15, 15, 14, 0, 6.28); ctx.fill();
    return c;
  }

  // ── 5단계 새 영웅 ────────────────────────────────
  function star(ctx, x, y, r1, r2, n) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
  }

  function heroLumi() { // 등불지기 루미: 긴 장대 끝 등불, 노란 두건
    const [c, ctx] = canvas(74, 92);
    const x = 34, y = 54;
    body(ctx, x, y, '#d9b24a', '#7a5a18');
    // 장대와 등불
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 22, y - 30); ctx.quadraticCurveTo(x + 30, y - 36, x + 30, y - 28); ctx.stroke();
    const g = ctx.createRadialGradient(x + 30, y - 20, 1, x + 30, y - 20, 14);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, 'rgba(243,211,106,.8)'); g.addColorStop(1, 'rgba(243,211,106,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 30, y - 20, 14, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#f3d36a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.rect(x + 26, y - 26, 8, 11); ctx.fill(); ctx.stroke();
    head(ctx, x, y, '#f0d2b0');
    // 두건
    ctx.fillStyle = '#efe2bd'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x - 14, y - 16); ctx.quadraticCurveTo(x - 16, y - 40, x, y - 38); ctx.quadraticCurveTo(x + 15, y - 38, x + 13, y - 24); ctx.quadraticCurveTo(x + 2, y - 30, x - 6, y - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d36a'; star(ctx, x - 4, y - 32, 4, 1.8, 4); ctx.fill();
    eye(ctx, x, y);
    return c;
  }

  function heroMiro() { // 그림자붓 미로: 검은 복면, 등에 큰 붓
    const [c, ctx] = canvas(76, 92);
    const x = 36, y = 54;
    // 등의 큰 붓
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 20, y + 16); ctx.lineTo(x + 14, y - 44); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.moveTo(x + 12, y - 40); ctx.quadraticCurveTo(x + 24, y - 52, x + 22, y - 60); ctx.quadraticCurveTo(x + 12, y - 52, x + 9, y - 44); ctx.closePath(); ctx.fill();
    body(ctx, x, y, '#3b3a4a', '#15141c');
    // 허리띠
    ctx.fillStyle = '#b0402c'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.rect(x - 15, y + 4, 30, 5); ctx.fill(); ctx.stroke();
    head(ctx, x, y, '#e0bc96');
    // 복면
    ctx.fillStyle = '#2a2932'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 22, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 12, y - 19); ctx.quadraticCurveTo(x, y - 6, x + 12, y - 19); ctx.lineTo(x + 12, y - 17); ctx.quadraticCurveTo(x, y - 9, x - 12, y - 17); ctx.fill();
    ctx.fillStyle = '#2a2932'; ctx.beginPath(); ctx.moveTo(x - 10, y - 18); ctx.lineTo(x + 11, y - 18); ctx.lineTo(x + 10, y - 11); ctx.quadraticCurveTo(x, y - 8, x - 9, y - 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 복면 꼬리
    ctx.beginPath(); ctx.moveTo(x - 11, y - 25); ctx.quadraticCurveTo(x - 24, y - 28, x - 28, y - 20); ctx.quadraticCurveTo(x - 22, y - 24, x - 11, y - 21); ctx.fill();
    ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.ellipse(x + 5, y - 22, 3, 1.8, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + 5.5, y - 22, 1.3, 0, 6.28); ctx.fill();
    return c;
  }

  function heroGordon() { // 쇠사슬 고든: 투구, 몸에 감은 쇠사슬, 쇠공
    const [c, ctx] = canvas(90, 92);
    const x = 36, y = 52;
    body(ctx, x, y, '#5a6470', '#262c33');
    // 감은 쇠사슬
    ctx.strokeStyle = '#9aa0a6'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x - 12 + i * 5, y - 6 + i * 4, 3.4, 2.2, 0.6, 0, 6.28); ctx.stroke(); }
    ctx.strokeStyle = INK;
    // 손에서 늘어진 사슬과 쇠공
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(x + 22 + i * 3, y + 4 + i * 6, 2.2, 3.2, 0.2, 0, 6.28); ctx.stroke(); }
    ctx.fillStyle = '#6b6b6b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(x + 34, y + 30, 8, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; [[0, -11], [10, 0], [0, 11], [-10, 0]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(x + 34 + dx * 0.7, y + 30 + dy * 0.7); ctx.lineTo(x + 34 + dx * 1.15, y + 30 + dy * 1.15); ctx.lineWidth = 3; ctx.stroke(); });
    ctx.fillStyle = '#d9b48f'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 20, y + 2, 6.5, 0, 6.28); ctx.fill(); ctx.stroke();
    head(ctx, x, y, '#d9b48f');
    // 투구
    ctx.fillStyle = '#8a9098'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(x, y - 24, 13, Math.PI, 0); ctx.lineTo(x + 13, y - 20); ctx.lineTo(x - 13, y - 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 37); ctx.lineTo(x, y - 20); ctx.lineWidth = 1.6; ctx.stroke();
    eye(ctx, x, y + 1);
    // 수염
    ctx.fillStyle = '#5a3a1a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 6, y - 15); ctx.quadraticCurveTo(x + 3, y - 6, x + 11, y - 15); ctx.closePath(); ctx.fill(); ctx.stroke();
    return c;
  }

  function heroPopo() { // 독버섯 포포: 커다란 버섯 모자를 쓴 작은 마법사
    const [c, ctx] = canvas(80, 90);
    const x = 38, y = 56;
    body(ctx, x, y, '#6b7a3a', '#2f3818');
    // 버섯 지팡이
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + 18, y + 24); ctx.lineTo(x + 20, y - 14); ctx.stroke();
    ctx.fillStyle = '#b0402c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(x + 20, y - 18, 9, 6, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.beginPath(); ctx.arc(x + 17, y - 21, 1.6, 0, 6.28); ctx.arc(x + 23, y - 20, 1.4, 0, 6.28); ctx.fill();
    head(ctx, x, y, '#e8c8a0');
    eye(ctx, x, y);
    // 큰 버섯 모자
    ctx.fillStyle = '#b0402c'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 26, y - 26); ctx.quadraticCurveTo(x - 24, y - 56, x, y - 56); ctx.quadraticCurveTo(x + 24, y - 56, x + 26, y - 26); ctx.quadraticCurveTo(x, y - 32, x - 26, y - 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.lineWidth = 1.4;
    [[x - 12, y - 44, 4.5], [x + 6, y - 48, 3.5], [x + 15, y - 36, 3.8], [x - 4, y - 36, 2.8]].forEach(([sx, sy, r]) => { ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.28); ctx.fill(); ctx.stroke(); });
    // 포자 알갱이
    ctx.fillStyle = '#c8d87a';
    [[x - 28, y - 10], [x - 24, y + 4], [x + 30, y - 30]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, 6.28); ctx.fill(); });
    return c;
  }

  function heroHarang() { // 바람매 하랑: 깃털 머리띠, 큰 활, 어깨 위 매
    const [c, ctx] = canvas(82, 92);
    const x = 36, y = 54;
    // 활
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(x + 22, y - 30); ctx.quadraticCurveTo(x + 40, y, x + 22, y + 24); ctx.stroke();
    ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 22, y - 30); ctx.lineTo(x + 22, y + 24); ctx.stroke();
    body(ctx, x, y, '#4a7a8a', '#1f3d47');
    head(ctx, x, y, '#c8946a');
    eye(ctx, x, y);
    // 머리띠와 깃털
    ctx.fillStyle = '#b0402c'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.rect(x - 12, y - 30, 24, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 30); ctx.quadraticCurveTo(x - 22, y - 46, x - 14, y - 56); ctx.quadraticCurveTo(x - 10, y - 44, x - 6, y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    // 어깨 위 매
    const hx = x - 18, hy = y - 14;
    ctx.fillStyle = '#8a6a48'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(hx, hy, 8, 6, -0.3, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 4, hy - 2); ctx.quadraticCurveTo(hx - 18, hy - 14, hx - 20, hy - 2); ctx.quadraticCurveTo(hx - 12, hy, hx - 4, hy + 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.beginPath(); ctx.arc(hx + 6, hy - 6, 4.5, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0a03a'; ctx.beginPath(); ctx.moveTo(hx + 10, hy - 7); ctx.lineTo(hx + 14, hy - 5); ctx.lineTo(hx + 10, hy - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + 7, hy - 7, 1.1, 0, 6.28); ctx.fill();
    return c;
  }

  function heroGor() { // 늪거인 고르: 크고 둥근 몸, 이끼와 늪풀
    const [c, ctx] = canvas(92, 100);
    const x = 44, y = 60;
    // 큰 몸
    ctx.fillStyle = '#5e7a4a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x - 10, y - 30); ctx.quadraticCurveTo(x - 36, y - 10, x - 28, y + 28); ctx.quadraticCurveTo(x, y + 36, x + 28, y + 28); ctx.quadraticCurveTo(x + 36, y - 10, x + 10, y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#2a3a20';
    ctx.beginPath(); ctx.moveTo(x + 4, y - 26); ctx.quadraticCurveTo(x + 32, y - 4, x + 26, y + 26); ctx.quadraticCurveTo(x + 12, y + 32, x + 4, y + 30); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    // 이끼 얼룩
    ctx.fillStyle = '#8aa060';
    [[x - 16, y - 4, 6], [x + 8, y + 10, 5], [x - 4, y + 20, 4]].forEach(([sx, sy, r]) => { ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.28); ctx.fill(); });
    // 큰 팔
    ctx.fillStyle = '#5e7a4a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(x + 30, y + 10, 9, 14, -0.3, 0, 6.28); ctx.fill(); ctx.stroke();
    // 머리 (몸에 묻힌)
    ctx.fillStyle = '#6e8a56'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(x + 2, y - 30, 15, 12, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3d36a';
    ctx.beginPath(); ctx.arc(x - 3, y - 32, 2.6, 0, 6.28); ctx.arc(x + 8, y - 32, 2.6, 0, 6.28); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x - 2.5, y - 32, 1.1, 0, 6.28); ctx.arc(x + 8.5, y - 32, 1.1, 0, 6.28); ctx.fill();
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - 4, y - 24); ctx.quadraticCurveTo(x + 3, y - 21, x + 10, y - 24); ctx.stroke();
    // 머리 위 늪풀
    ctx.strokeStyle = '#3f6a2a'; ctx.lineWidth = 2.2;
    [[-8, -40, -14, -54], [0, -42, 2, -58], [8, -40, 14, -52]].forEach(([a, b, c2, d]) => { ctx.beginPath(); ctx.moveTo(x + a, y + b); ctx.quadraticCurveTo(x + (a + c2) / 2 - 4, y + (b + d) / 2, x + c2, y + d); ctx.stroke(); });
    ctx.strokeStyle = INK;
    return c;
  }

  function fxLight() {
    const [c, ctx] = canvas(30, 30);
    const g = ctx.createRadialGradient(15, 15, 1, 15, 15, 14);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.45, '#f3d36a'); g.addColorStop(1, 'rgba(243,211,106,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(15, 15, 14, 0, 6.28); ctx.fill();
    return c;
  }
  function fxShuriken() {
    const [c, ctx] = canvas(26, 26);
    ctx.fillStyle = '#3a3a48'; ctx.lineWidth = 1.4;
    star(ctx, 13, 13, 11, 3.5, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.beginPath(); ctx.arc(13, 13, 2, 0, 6.28); ctx.fill();
    return c;
  }
  function fxChain() { // 오른쪽을 향한 갈고리
    const [c, ctx] = canvas(44, 22);
    ctx.strokeStyle = '#7a7f86'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(5 + i * 7, 11, 3.6, 2.4, 0, 0, 6.28); ctx.stroke(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(30, 11); ctx.lineTo(38, 11); ctx.quadraticCurveTo(44, 4, 36, 3); ctx.moveTo(38, 11); ctx.quadraticCurveTo(44, 18, 36, 19); ctx.stroke();
    return c;
  }
  function fxSpore() {
    const [c, ctx] = canvas(30, 30);
    const g = ctx.createRadialGradient(15, 15, 1, 15, 15, 14);
    g.addColorStop(0, '#eef5c0'); g.addColorStop(0.5, '#9ab84a'); g.addColorStop(1, 'rgba(122,154,58,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(15, 15, 14, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#5a7a2a'; [[10, 11], [19, 13], [14, 19]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 6.28); ctx.fill(); });
    return c;
  }
  function fxFeather() { // 오른쪽을 향한 깃털 화살
    const [c, ctx] = canvas(44, 18);
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(4, 9); ctx.lineTo(40, 9); ctx.stroke();
    ctx.fillStyle = '#efe2bd'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2, 9); ctx.quadraticCurveTo(8, 1, 16, 4); ctx.lineTo(14, 9); ctx.quadraticCurveTo(8, 17, 2, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8fb8c8'; ctx.beginPath(); ctx.moveTo(42, 9); ctx.lineTo(34, 4); ctx.lineTo(36, 9); ctx.lineTo(34, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    return c;
  }

  // 그림 이름 → { 그리는 함수, 기준점 }
  IR.TEX = {
    'hero-sea': { ox: 0.5, oy: 0.88 },
    'hero-kiri': { ox: 0.5, oy: 0.88 },
    'hero-bran': { ox: 0.5, oy: 0.86 },
    'hero-oren': { ox: 0.5, oy: 0.88 },
    'hero-muga': { ox: 0.5, oy: 0.86 },
    'hero-jar': { ox: 0.5, oy: 0.87 },
    'hero-lumi': { ox: 0.5, oy: 0.88 },
    'hero-miro': { ox: 0.5, oy: 0.88 },
    'hero-gordon': { ox: 0.41, oy: 0.85 },
    'hero-popo': { ox: 0.48, oy: 0.9 },
    'hero-harang': { ox: 0.45, oy: 0.88 },
    'hero-gor': { ox: 0.48, oy: 0.86 },
    'mon-beast': { ox: 0.5, oy: 0.85 },
    'mon-turtle': { ox: 0.5, oy: 0.8 },
    'mon-golem': { ox: 0.5, oy: 0.84 },
    'minion-melee-dawn': { ox: 0.5, oy: 0.9 },
    'minion-melee-dusk': { ox: 0.5, oy: 0.9 },
    'minion-ranged-dawn': { ox: 0.5, oy: 0.9 },
    'minion-ranged-dusk': { ox: 0.5, oy: 0.9 },
    'tower-dawn': { ox: 0.5, oy: 70 / 110 },
    'tower-dusk': { ox: 0.5, oy: 70 / 110 },
    'tower-rubble': { ox: 0.5, oy: 70 / 110 },
    'core-dawn': { ox: 0.5, oy: 0.5 },
    'core-dusk': { ox: 0.5, oy: 0.5 },
    'core-rubble': { ox: 0.5, oy: 0.5 },
  };

  IR.TEAM_COLOR = TEAM;

  IR.paintUnits = function (scene) {
    const rnd = IR.map.rng(77);
    const add = (key, cv) => scene.textures.addCanvas(key, cv);
    const heroes = { 'hero-sea': heroSea(), 'hero-kiri': heroKiri(), 'hero-bran': heroBran(), 'hero-oren': heroOren(), 'hero-muga': heroMuga(), 'hero-jar': heroJar(),
      'hero-lumi': heroLumi(), 'hero-miro': heroMiro(), 'hero-gordon': heroGordon(), 'hero-popo': heroPopo(), 'hero-harang': heroHarang(), 'hero-gor': heroGor() };
    IR.heroPortraits = {};
    Object.keys(heroes).forEach((k) => { add(k, heroes[k]); IR.heroPortraits[k] = heroes[k].toDataURL(); });
    add('mon-beast', monBeast());
    add('mon-turtle', monTurtle());
    add('mon-golem', monGolem());
    add('fx-rock', fxRock());
    add('fx-star', fxStar());
    add('fx-ember', fxEmber());
    add('fx-light', fxLight());
    add('fx-shuriken', fxShuriken());
    add('fx-chain', fxChain());
    add('fx-spore', fxSpore());
    add('fx-feather', fxFeather());
    ['dawn', 'dusk'].forEach((t) => {
      add(`minion-melee-${t}`, minion(t, false));
      add(`minion-ranged-${t}`, minion(t, true));
      add(`tower-${t}`, tower(t));
      add(`core-${t}`, core(t));
      add(`fx-orb-${t}`, fxOrb(TEAM[t]));
    });
    add('tower-rubble', rubble(96, 110, 48, 72, 30, rnd));
    add('core-rubble', rubble(120, 120, 60, 62, 46, rnd));
    add('fx-wave', fxWave());
    add('fx-vine', fxVine());
    add('fx-arrow', fxArrow());
    add('fx-ink', fxInk());
    add('fx-slash', fxSlash());
    add('foot', foot());
  };
})(window.IR);
