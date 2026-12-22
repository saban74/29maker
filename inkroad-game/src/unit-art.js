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

  // 그림 이름 → { 그리는 함수, 기준점 }
  IR.TEX = {
    'hero-sea': { ox: 0.5, oy: 0.88 },
    'hero-kiri': { ox: 0.5, oy: 0.88 },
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
    add('hero-sea', heroSea());
    add('hero-kiri', heroKiri());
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
