// 잉크로드 - 2단계 "혼자 하는 길 하나"
// 이 파일은 화면과 입력을 맡습니다. (전투 규칙은 units.js, 컴퓨터 상대는 ai.js)
//   - 클릭: 땅 = 걸어가기, 적 = 공격
//   - Q W E R: 마우스가 가리키는 쪽으로 기술
//   - B: 귀환, S: 멈춤, Space: 내 영웅 보기, Y: 카메라 고정/자유, H: 도움말
window.IR = window.IR || {};

(function (IR) {
  const M = IR.map;
  const EDGE_PAN = 900;
  const MINI_W = 320, MINI_H = 160, MINI_PAD = 16;
  const TEAM_HEX = { dawn: 0x4f8fc8, dusk: 0xc4603a };
  const $ = (id) => document.getElementById(id);

  class GameScene extends Phaser.Scene {
    constructor() { super('game'); }

    create() {
      this.nav = new IR.Nav(M, 20);
      this.textures.addCanvas('map', IR.paintMap(M, this.nav));
      IR.paintUnits(this);
      this.add.image(0, 0, 'map').setOrigin(0, 0).setDepth(0);

      // 카메라 2개: 큰 화면(main)과 작은 지도(mini)
      const cam = this.cameras.main;
      cam.setBounds(0, 0, M.W, M.H);
      cam.setBackgroundColor('#2a2018');
      this.mini = this.cameras.add(0, 0, MINI_W, MINI_H).setZoom(MINI_W / M.W).setName('mini');
      this.mini.centerOn(M.W / 2, M.H / 2);
      this.mini.setBackgroundColor('#2a2018');

      // 그림 층
      this.ground = this.mainOnly(this.add.graphics().setDepth(2));   // 망루 사거리, 발밑 고리
      this.pathGfx = this.mainOnly(this.add.graphics().setDepth(5));  // 남은 길 점선
      this.bars = this.mainOnly(this.add.graphics().setDepth(40));    // 체력 막대
      this.debugGfx = this.mainOnly(this.add.graphics().setDepth(4).setVisible(false));
      this.miniDots = this.add.graphics().setDepth(60);               // 작은 지도의 점
      this.miniView = this.add.graphics().setDepth(61);
      cam.ignore([this.miniDots, this.miniView]);
      this.drawDebug();
      this.floatCount = 0;

      // 전투 세계와 영웅
      this.world = new IR.World(this, M, this.nav);
      this.player = this.world.makeHero('sea', 'dawn', true);
      this.enemy = this.world.makeHero('kiri', 'dusk', false);
      this.ai = new IR.HeroAI(this.world, this.enemy);
      this.levelTexts = new Map();
      [this.player, this.enemy].forEach((h) => {
        const t = this.mainOnly(this.add.text(0, 0, '1', {
          fontFamily: 'Gowun Batang, serif', fontSize: '13px', fontStyle: 'bold', color: '#efe2bd',
          backgroundColor: '#3a2717', padding: { x: 4, y: 1 },
        }).setOrigin(1, 0.5).setDepth(41));
        this.levelTexts.set(h, t);
      });
      this.bindWorldEvents();

      cam.startFollow(this.player.sprite, true, 0.12, 0.12);
      this.camLocked = true;
      this.placeMinimap();
      this.scale.on('resize', () => this.placeMinimap());

      // 입력
      this.input.mouse.disableContextMenu();
      this.lastRepath = 0;
      this.input.on('pointerdown', (p) => this.onPointer(p, true));
      this.input.on('pointermove', (p) => {
        if (p.isDown) this.onPointer(p, false);
        this.updateCursor(p);
      });
      this.keys = this.input.keyboard.addKeys('Q,W,E,R,B,S,SPACE,Y,G,H');
      ['Q', 'W', 'E', 'R'].forEach((k) => this.keys[k].on('down', () => this.playerCast(k)));
      this.keys.B.on('down', () => { if (this.world.started) this.world.startRecall(this.player); });
      this.keys.S.on('down', () => this.world.commandStop(this.player));
      this.keys.Y.on('down', () => this.toggleCamera());
      this.keys.G.on('down', () => this.debugGfx.setVisible(!this.debugGfx.visible));
      this.keys.H.on('down', () => $('help').classList.toggle('hide'));

      this.setupHud();
      this.hudAt = 0;
      this.timeScale = 1;
      $('loading').classList.add('hide');

      // 시험·확인용 (개발자 도구에서 window.__ir 로 볼 수 있음)
      const scene = this;
      window.__ir = {
        scene, world: this.world, player: this.player, enemy: this.enemy, ai: this.ai,
        start: (d) => scene.startGame(d || 'normal'),
        step: (sec) => { for (let i = 0; i < Math.round(sec / 0.05); i++) scene.tick(0.05); },
        set timeScale(v) { scene.timeScale = v; },
        moveTo: (x, y) => scene.world.commandMove(scene.player, x, y),
        attack: (u) => scene.world.commandAttack(scene.player, u),
        cast: (k, x, y) => scene.world.castSkill(scene.player, k, x, y),
      };
    }

    // 작은 지도에는 안 보이고 큰 화면에만 보이게
    mainOnly(obj) { this.mini.ignore(obj); return obj; }

    // ── 시작과 끝 ──────────────────────────────────────
    startGame(difficulty) {
      this.world.setDifficulty(difficulty);
      this.ai.setDifficulty(difficulty);
      this.world.started = true;
      $('start').classList.add('hide');
      this.toast('황혼 부족의 심장석을 부수세요!', 'big');
    }

    endGame(over) {
      const win = over.winner === 'dawn';
      const p = this.player;
      const t = Math.floor(over.time);
      $('end-title').textContent = win ? '승리!' : '패배…';
      $('end-sub').textContent = win ? '황혼 부족의 심장석이 무너졌습니다.' : '새벽 왕국의 심장석이 무너졌습니다.';
      $('end-stats').innerHTML = [
        ['경기 시간', `${Math.floor(t / 60)}분 ${String(t % 60).padStart(2, '0')}초`],
        ['적 영웅 처치 / 내가 쓰러짐', `${this.world.kills.dawn} / ${p.deaths}`],
        ['병사 처치', `${p.cs}`],
        ['부순 망루', `${this.world.towersDown.dusk}개`],
        ['최종 레벨', `${p.level}`],
      ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
      const core = over.core;
      this.cameras.main.stopFollow();
      this.cameras.main.pan(core.x, core.y, 900, 'Sine.easeInOut');
      this.burst(core.x, core.y, 160, TEAM_HEX[core.team]);
      setTimeout(() => $('end').classList.remove('hide'), 1300);
    }

    bindWorldEvents() {
      const w = this.world;
      w.on('step', ({ unit, angle }) => { if (unit.kind === 'hero') this.footprint(unit, angle); });
      w.on('wave', ({ no }) => { if (no === 1) this.toast('병사들이 가운데 길로 출발했습니다'); });
      w.on('levelup', ({ hero }) => {
        if (!hero.isPlayer) return;
        this.floatText(hero.x, hero.y - 100, `레벨 ${hero.level}!`, '#8a5a12', 34);
        if (hero.level === 6) this.toast('궁극기 R 「해일」이 열렸습니다!', 'big');
      });
      w.on('herokill', ({ victim }) => {
        if (victim.isPlayer) this.toast('세아가 쓰러졌습니다…');
        else this.toast('키리를 쓰러뜨렸습니다!', 'big');
      });
      w.on('towerdown', ({ tower }) => {
        this.burst(tower.x, tower.y, 90, TEAM_HEX[tower.team]);
        this.cameras.main.shake(180, 0.004);
        const name = ['바깥', '안쪽', '심장석 앞'][tower.order];
        if (tower.team === 'dusk') this.toast(`적의 ${name} 망루를 무너뜨렸습니다!`, 'big');
        else this.toast(`우리 ${name} 망루가 무너졌습니다`);
        if (tower.team === 'dusk' && tower.lane === 'mid' && tower.order === 2) this.toast('이제 적 심장석을 부술 수 있습니다!', 'big');
      });
      w.on('recall', ({ hero, state }) => {
        if (!hero.isPlayer) return;
        if (state === 'cancel') this.toast('귀환이 끊겼습니다');
        if (state === 'done') this.cameras.main.centerOn(hero.x, hero.y);
      });
      w.on('respawn', ({ hero }) => { if (hero.isPlayer) this.cameras.main.centerOn(hero.x, hero.y); });
      w.on('gameover', (over) => this.endGame(over));
    }

    // ── 입력 ───────────────────────────────────────────
    pointerWorld(p) {
      if (this.inMinimap(p)) return { x: ((p.x - this.mini.x) / MINI_W) * M.W, y: ((p.y - this.mini.y) / MINI_H) * M.H, mini: true };
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      return { x: pt.x, y: pt.y, mini: false };
    }

    onPointer(p, isClick) {
      if (!this.world.started || this.world.over) return;
      const now = this.time.now;
      if (!isClick && now - this.lastRepath < 120) return;
      this.lastRepath = now;
      const wp = this.pointerWorld(p);
      const foe = wp.mini ? null : this.world.enemyAt('dawn', wp.x, wp.y);
      if (foe) {
        if (isClick) {
          this.world.commandAttack(this.player, foe);
          this.clickMarker(foe.x, foe.y, 0xb0402c);
        }
        return;
      }
      const path = this.world.commandMove(this.player, wp.x, wp.y);
      if (isClick && path.length) { const e = path[path.length - 1]; this.clickMarker(e.x, e.y, 0x3a2717); }
    }

    updateCursor(p) {
      if (!this.world.started) return;
      const wp = this.pointerWorld(p);
      const foe = !wp.mini && this.world.enemyAt('dawn', wp.x, wp.y);
      const want = foe ? 'crosshair' : 'default';
      if (this.cursor !== want) { this.cursor = want; this.input.setDefaultCursor(want); }
    }

    playerCast(key) {
      if (!this.world.started || this.world.over) return;
      const wp = this.pointerWorld(this.input.activePointer);
      const r = this.world.castSkill(this.player, key, wp.x, wp.y);
      const msg = { locked: '6레벨에 열립니다', cooldown: '아직 다시 쓸 수 없습니다', mana: '마나가 부족합니다', rooted: '덩굴에 묶여 움직일 수 없습니다', dead: '' }[r];
      if (msg) {
        this.floatText(this.player.x, this.player.y - 104, msg, '#6b5b45', 22);
        const slot = $(`slot-${key}`);
        slot.classList.remove('shake'); void slot.offsetWidth; slot.classList.add('shake');
      }
    }

    toggleCamera() {
      const cam = this.cameras.main;
      this.camLocked = !this.camLocked;
      if (this.camLocked) cam.startFollow(this.player.sprite, true, 0.12, 0.12); else cam.stopFollow();
    }

    placeMinimap() {
      const w = this.scale.width, h = this.scale.height;
      this.mini.setPosition(w - MINI_W - MINI_PAD, h - MINI_H - MINI_PAD);
      const f = $('minimap-frame');
      Object.assign(f.style, { width: MINI_W + 'px', height: MINI_H + 'px', right: MINI_PAD + 'px', bottom: MINI_PAD + 'px' });
    }

    inMinimap(p) {
      const m = this.mini;
      return p.x >= m.x && p.x <= m.x + MINI_W && p.y >= m.y && p.y <= m.y + MINI_H;
    }

    // ── 효과 (units.js 가 부름) ────────────────────────────
    floatText(x, y, text, color, size) {
      if (this.floatCount > 50) return;
      this.floatCount++;
      const t = this.mainOnly(this.add.text(x, y, text, {
        fontFamily: '"Nanum Pen Script", "Gowun Batang", serif', fontSize: `${size || 22}px`, color: color || '#3a2717',
        stroke: '#efe2bd', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(45));
      this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => { t.destroy(); this.floatCount--; } });
    }

    burst(x, y, r, color) {
      const ring = this.mainOnly(this.add.circle(x, y, r).setStrokeStyle(6, color, 0.9).setDepth(31));
      ring.setScale(0.5);
      this.tweens.add({ targets: ring, scale: 1.15, alpha: 0, duration: 450, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * 6.28, d = r * (0.3 + Math.random() * 0.7);
        const dot = this.mainOnly(this.add.circle(x, y, 3 + Math.random() * 4, 0x3a2717, 0.8).setDepth(31));
        this.tweens.add({ targets: dot, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, alpha: 0, duration: 500, onComplete: () => dot.destroy() });
      }
    }

    slashFx(u, t) {
      const a = Math.atan2(t.y - u.y, t.x - u.x);
      const s = this.mainOnly(this.add.image(u.x + Math.cos(a) * 26, u.y - 20 + Math.sin(a) * 26, 'fx-slash').setRotation(a).setDepth(32));
      this.tweens.add({ targets: s, alpha: 0, scale: 1.2, duration: 220, onComplete: () => s.destroy() });
    }

    footprint(u, angle) {
      const side = (u.stepSide = -(u.stepSide || 1));
      const nx = Math.cos(angle + Math.PI / 2) * 6 * side, ny = Math.sin(angle + Math.PI / 2) * 6 * side;
      const f = this.mainOnly(this.add.image(u.x + nx, u.y + ny, 'foot').setDepth(3).setAlpha(0.5).setRotation(angle + Math.PI / 2));
      this.tweens.add({ targets: f, alpha: 0, duration: 1500, delay: 300, onComplete: () => f.destroy() });
    }

    clickMarker(x, y, color) {
      const ring = this.mainOnly(this.add.circle(x, y, 22).setStrokeStyle(3, color, 0.9).setDepth(6));
      ring.setScale(0.3);
      this.tweens.add({ targets: ring, scale: 1.3, alpha: 0, duration: 500, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }

    // ── 매 순간 ────────────────────────────────────────
    tick(dt) {
      this.world.update(dt);
      if (this.world.started && !this.world.over) this.ai.update();
    }

    update(time, delta) {
      let dt = (Math.min(delta, 50) / 1000) * this.timeScale;
      while (dt > 0) { const s = Math.min(dt, 0.05); this.tick(s); dt -= s; }
      this.world.render();
      this.drawOverlays();
      this.updateCamera(Math.min(delta, 50) / 1000);
      if (time - this.hudAt > 100) { this.hudAt = time; this.updateHud(); }
    }

    updateCamera(dt) {
      const cam = this.cameras.main;
      if (this.world.over) return;
      if (this.keys.SPACE.isDown) cam.centerOn(this.player.x, this.player.y);
      else if (!this.camLocked) {
        const p = this.input.activePointer, w = this.scale.width, h = this.scale.height, e = 24;
        if (p.x >= 0 && p.y >= 0 && !this.inMinimap(p)) {
          if (p.x < e) cam.scrollX -= EDGE_PAN * dt;
          if (p.x > w - e) cam.scrollX += EDGE_PAN * dt;
          if (p.y < e) cam.scrollY -= EDGE_PAN * dt;
          if (p.y > h - e) cam.scrollY += EDGE_PAN * dt;
        }
      }
      const v = cam.worldView;
      this.miniView.clear();
      this.miniView.lineStyle(20, 0xfff3d6, 0.95);
      this.miniView.strokeRect(v.x, v.y, v.width, v.height);
    }

    drawOverlays() {
      const w = this.world, g = this.ground, b = this.bars, p = this.player, now = w.time;
      g.clear(); b.clear();

      // 가까운 적 망루의 사거리 (나를 노리면 진하게)
      for (const t of w.units) {
        if (t.kind !== 'tower' || !t.alive || t.team === 'dawn' || !p.alive) continue;
        const d = IR.dist(t, p);
        if (d > t.range + 260) continue;
        const aimed = t.target === p;
        g.lineStyle(aimed ? 4 : 2, 0xb0402c, aimed ? 0.85 : 0.35);
        g.strokeCircle(t.x, t.y, t.range);
        if (aimed) { g.lineStyle(2, 0xb0402c, 0.7); g.lineBetween(t.x, t.y - 52, p.x, p.y - 24); }
      }
      // 내가 노리는 적
      if (p.target && p.target.alive) {
        g.lineStyle(3, 0xb0402c, 0.9);
        g.strokeEllipse(p.target.x, p.target.y + 2, p.target.r * 2.6, p.target.r * 1.3);
      }

      for (const u of w.units) {
        if (!u.alive) continue;
        const s = u.st;
        // 상태 고리
        if (now < s.rootUntil) { g.lineStyle(5, 0x4e6b37, 0.95); g.strokeEllipse(u.x, u.y + 2, u.r * 3, u.r * 1.4); }
        if (s.shield > 0 && now < s.shieldUntil) { g.lineStyle(4, 0x9fd3ee, 0.9); g.strokeCircle(u.x, u.y - 22, 34); }
        if (now < s.slowUntil) { g.fillStyle(0x5f97b8, 0.35); g.fillEllipse(u.x, u.y + 2, u.r * 2.4, u.r * 1.1); }
        if (u.channel) {
          const k = (now - u.channel.start) / (u.channel.until - u.channel.start);
          g.lineStyle(4, 0x3d7fb8, 0.9);
          g.beginPath(); g.arc(u.x, u.y - 22, 40, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.strokePath();
        }
        this.drawBar(u);
      }
      this.levelTexts.forEach((t, h) => {
        t.setVisible(h.alive);
        if (h.alive) t.setText(String(h.level)).setPosition(h.x - 36, h.y - 84);
      });

      // 남은 길 점선 (내 영웅)
      const pg = this.pathGfx;
      pg.clear();
      if (p.alive && p.path.length && !p.target) {
        pg.fillStyle(0x3a2717, 0.4);
        let px = p.x, py = p.y;
        for (const q of p.path) {
          const d = Math.hypot(q.x - px, q.y - py);
          for (let s = 14; s < d; s += 16) pg.fillCircle(px + ((q.x - px) * s) / d, py + ((q.y - py) * s) / d, 2.6);
          px = q.x; py = q.y;
        }
      }

      // 작은 지도
      const md = this.miniDots;
      md.clear();
      for (const u of w.units) {
        if (!u.alive) continue;
        const col = TEAM_HEX[u.team];
        if (u.kind === 'minion') { md.fillStyle(col, 1); md.fillCircle(u.x, u.y, 26); }
        else if (u.kind === 'tower') { md.fillStyle(col, 1); md.fillRect(u.x - 40, u.y - 40, 80, 80); md.lineStyle(10, 0x3a2717); md.strokeRect(u.x - 40, u.y - 40, 80, 80); }
        else if (u.kind === 'core') { md.fillStyle(col, 1); md.fillCircle(u.x, u.y, 90); md.lineStyle(14, 0x3a2717); md.strokeCircle(u.x, u.y, 90); }
      }
      for (const h of [this.enemy, this.player]) {
        if (!h.alive) continue;
        md.fillStyle(h.isPlayer ? 0x5fa04a : TEAM_HEX[h.team], 1);
        md.fillCircle(h.x, h.y, 70);
        md.lineStyle(22, 0xffffff, 1);
        md.strokeCircle(h.x, h.y, 70);
      }
    }

    drawBar(u) {
      const b = this.bars, w = this.world;
      let bw, bh, by;
      if (u.kind === 'minion') { bw = 34; bh = 5; by = u.y - 40; }
      else if (u.kind === 'hero') { bw = 66; bh = 8; by = u.y - 88; }
      else if (u.kind === 'tower') { bw = 76; bh = 7; by = u.y - 100; }
      else { bw = 110; bh = 9; by = u.y - 72; }
      const bx = u.x - bw / 2;
      const locked = (u.kind === 'tower' || u.kind === 'core') && !w.isVulnerable(u);
      b.fillStyle(0x2a1c10, 0.85);
      b.fillRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
      const col = u.isPlayer ? 0x5fa04a : locked ? 0x8a8070 : TEAM_HEX[u.team];
      const k = Math.max(0, u.hp / u.maxHp);
      b.fillStyle(col, 1);
      b.fillRect(bx, by, bw * k, bh);
      if (u.st.shield > 0 && w.time < u.st.shieldUntil) {
        const sk = Math.min(1 - k, u.st.shield / u.maxHp);
        b.fillStyle(0xf3fbff, 1);
        b.fillRect(bx + bw * k, by, bw * sk, bh);
      }
      if (u.kind === 'hero') {
        // 체력 눈금 (100마다)
        b.lineStyle(1, 0x2a1c10, 0.6);
        for (let v = 100; v < u.maxHp; v += 100) { const x = bx + bw * (v / u.maxHp); b.lineBetween(x, by, x, by + bh); }
        b.fillStyle(0x2a1c10, 0.85); b.fillRect(bx - 1.5, by + bh + 1.5, bw + 3, 5);
        b.fillStyle(0x6aa0e0, 1); b.fillRect(bx, by + bh + 2.5, bw * (u.mp / u.maxMp), 3);
      }
      if (locked) {
        // 자물쇠 표시: 아직 부술 수 없는 건물
        const lx = bx + bw + 10, ly = by + bh / 2;
        b.fillStyle(0x3a2717, 1);
        b.fillRect(lx - 5, ly - 2, 10, 8);
        b.lineStyle(2, 0x3a2717, 1);
        b.beginPath(); b.arc(lx, ly - 2, 3.5, Math.PI, 0); b.strokePath();
      }
    }

    // ── 화면 글자판 (HTML) ───────────────────────────────
    setupHud() {
      const d = this.player.def;
      ['Q', 'W', 'E', 'R'].forEach((k) => {
        const s = d.skills[k];
        const el = $(`slot-${k}`);
        el.querySelector('.tip').innerHTML = `<b>${k} · ${s.name}</b><br>${s.desc}<br><small>마나 ${s.mana} · 다시 쓰기 ${s.cd}초${s.minLevel ? ` · ${s.minLevel}레벨부터` : ''}</small>`;
      });
      document.querySelectorAll('[data-diff]').forEach((btn) => btn.addEventListener('click', () => this.startGame(btn.dataset.diff)));
      $('again').addEventListener('click', () => location.reload());
    }

    updateHud() {
      const w = this.world, p = this.player, e = this.enemy, now = w.time;
      $('hp-fill').style.width = `${(p.hp / p.maxHp) * 100}%`;
      $('hp-text').textContent = `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`;
      $('mp-fill').style.width = `${(p.mp / p.maxMp) * 100}%`;
      $('mp-text').textContent = `${Math.floor(p.mp)} / ${Math.round(p.maxMp)}`;
      $('lvl').textContent = p.level;
      $('xp-fill').style.width = p.level >= IR.MAX_LEVEL ? '100%' : `${(p.xp / IR.xpNeed(p.level)) * 100}%`;
      ['Q', 'W', 'E', 'R'].forEach((k) => {
        const s = p.def.skills[k], el = $(`slot-${k}`);
        const left = Math.max(0, p.cd[k] - now);
        const locked = p.level < (s.minLevel || 1);
        el.classList.toggle('locked', locked);
        el.classList.toggle('nomana', !locked && p.mp < s.mana);
        el.querySelector('.cd').style.height = locked ? '100%' : `${(left / s.cd) * 100}%`;
        el.querySelector('.cdt').textContent = locked ? `${s.minLevel}Lv` : left > 0 ? Math.ceil(left) : '';
      });
      $('e-hp-fill').style.width = e.alive ? `${(e.hp / e.maxHp) * 100}%` : '0%';
      $('e-lvl').textContent = e.level;
      $('e-status').textContent = e.alive ? this.ai.status : `다시 태어나기까지 ${Math.ceil(e.respawnAt - now)}초`;
      const t = Math.floor(now);
      $('timer').textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      $('score').textContent = `${w.kills.dawn} : ${w.kills.dusk}`;
      $('towers').textContent = `망루 ${w.towersDown.dusk} : ${w.towersDown.dawn}`;
      const dead = !p.alive && !w.over;
      $('death').classList.toggle('hide', !dead);
      document.getElementById('game').classList.toggle('dead', dead);
      if (dead) $('death-time').textContent = Math.ceil(p.respawnAt - now);
      $('cam-mode').textContent = this.camLocked ? '카메라: 따라가기 (Y)' : '카메라: 자유 (Y)';
    }

    toast(text, kind) {
      const box = $('toasts');
      const el = document.createElement('div');
      el.className = 'toast' + (kind === 'big' ? ' big' : '');
      el.textContent = text;
      box.appendChild(el);
      while (box.children.length > 4) box.firstChild.remove();
      setTimeout(() => el.classList.add('out'), 2600);
      setTimeout(() => el.remove(), 3200);
    }

    // G 키: 걸을 수 없는 칸을 붉게 (확인용)
    drawDebug() {
      const n = this.nav, g = this.debugGfx, c = n.cell;
      g.fillStyle(0xb0402c, 0.28);
      for (let r = 0; r < n.rows; r++) for (let q = 0; q < n.cols; q++) if (n.blocked[r * n.cols + q]) g.fillRect(q * c, r * c, c, c);
    }
  }

  // 손글씨 글꼴을 먼저 불러온 뒤(최대 2.5초) 시작. 인터넷이 없으면 기본 글꼴.
  function boot() {
    new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: '#2a2018',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      scene: [GameScene],
    });
  }
  const fontReady = document.fonts && document.fonts.load
    ? Promise.race([
        Promise.all([document.fonts.load('40px "Nanum Pen Script"', '잉크강'), document.fonts.load('16px "Gowun Batang"', '잉크')]),
        new Promise((r) => setTimeout(r, 2500)),
      ]).catch(() => {})
    : Promise.resolve();
  fontReady.then(boot);
})(window.IR);
