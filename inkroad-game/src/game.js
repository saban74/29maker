// 잉크로드 - 1단계 "움직이는 지도"
// 손그림 지도 위에서 영웅 한 명이 클릭한 곳으로 걸어가고, 카메라가 따라갑니다.
// 벽(빽빽한 숲)이나 망루가 가로막으면 돌아서 갑니다.
window.IR = window.IR || {};

(function (IR) {
  const M = IR.map;
  const HERO_SPEED = 330;      // 1초에 걷는 거리(픽셀)
  const RIVER_SLOW = 0.7;      // 강 위에서는 70% 속도
  const EDGE_PAN = 900;        // 자유 카메라: 화면 가장자리에서 움직이는 속도
  const MINI_W = 320, MINI_H = 160, MINI_PAD = 16;

  class MapScene extends Phaser.Scene {
    constructor() { super('map'); }

    create() {
      const nav = new IR.Nav(M, 20);
      this.nav = nav;

      // 1) 지도 그림
      this.textures.addCanvas('map', IR.paintMap(M, nav));
      this.textures.addCanvas('hero', IR.paintHero());
      this.makeSmallTextures();
      this.add.image(0, 0, 'map').setOrigin(0, 0).setDepth(0);

      // 2) 길 미리보기, 발자국, 클릭 표시
      this.pathGfx = this.add.graphics().setDepth(5);
      this.footprints = this.add.group();
      this.debugGfx = this.add.graphics().setDepth(4).setVisible(false);
      this.drawDebug();

      // 3) 영웅
      const s = M.heroStart;
      this.shadow = this.add.ellipse(s.x, s.y + 4, 40, 16, 0x2b2a1a, 0.28).setDepth(9);
      this.hero = this.add.image(s.x, s.y, 'hero').setOrigin(0.5, 0.88).setDepth(10);
      this.heroPos = { x: s.x, y: s.y };
      this.path = [];
      this.walkT = 0;
      this.stepDist = 0;
      this.stepSide = 1;

      // 4) 카메라
      const cam = this.cameras.main;
      cam.setBounds(0, 0, M.W, M.H);
      cam.setBackgroundColor('#2a2018');
      this.camLocked = true;
      cam.startFollow(this.hero, true, 0.12, 0.12);

      // 5) 작은 지도(미니맵): 같은 장면을 아주 작게 비추는 두 번째 카메라
      this.mini = this.cameras.add(0, 0, MINI_W, MINI_H).setZoom(MINI_W / M.W).setName('mini');
      this.mini.centerOn(M.W / 2, M.H / 2);
      this.mini.setBackgroundColor('#2a2018');
      this.miniHero = this.add.circle(s.x, s.y, 55, 0x3d7fb8).setStrokeStyle(22, 0xffffff).setDepth(50);
      this.miniView = this.add.graphics().setDepth(51);
      cam.ignore([this.miniHero, this.miniView]);
      this.mini.ignore([this.pathGfx, this.debugGfx, this.shadow]);
      this.placeMinimap();
      this.scale.on('resize', () => this.placeMinimap());

      // 6) 입력
      this.input.mouse.disableContextMenu();
      this.lastRepath = 0;
      this.input.on('pointerdown', (p) => this.onPointer(p, true));
      this.input.on('pointermove', (p) => { if (p.isDown) this.onPointer(p, false); });
      this.keys = this.input.keyboard.addKeys('SPACE,Y,G');
      this.keys.Y.on('down', () => this.toggleCamera());
      this.keys.G.on('down', () => this.debugGfx.setVisible(!this.debugGfx.visible));

      this.updateHud();
      document.getElementById('loading').classList.add('hide');

      // 시험·확인용 (브라우저 개발자 도구에서 window.__ir 로 볼 수 있음)
      window.__ir = {
        scene: this,
        moveTo: (x, y) => this.moveTo(x, y, true),
        get hero() { return { x: window.__ir.scene.heroPos.x, y: window.__ir.scene.heroPos.y }; },
        get path() { return window.__ir.scene.path.slice(); },
      };
    }

    makeSmallTextures() {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x3a2717, 1);
      g.fillEllipse(5, 7, 7, 11);
      g.generateTexture('foot', 10, 14);
      g.destroy();
    }

    placeMinimap() {
      const w = this.scale.width, h = this.scale.height;
      this.mini.setPosition(w - MINI_W - MINI_PAD, h - MINI_H - MINI_PAD);
      const frame = document.getElementById('minimap-frame');
      if (frame) {
        frame.style.width = MINI_W + 'px';
        frame.style.height = MINI_H + 'px';
        frame.style.right = MINI_PAD + 'px';
        frame.style.bottom = MINI_PAD + 'px';
      }
    }

    inMinimap(p) {
      const m = this.mini;
      return p.x >= m.x && p.x <= m.x + MINI_W && p.y >= m.y && p.y <= m.y + MINI_H;
    }

    onPointer(p, isClick) {
      let wx, wy;
      if (this.inMinimap(p)) {
        wx = ((p.x - this.mini.x) / MINI_W) * M.W;
        wy = ((p.y - this.mini.y) / MINI_H) * M.H;
      } else {
        const pt = this.cameras.main.getWorldPoint(p.x, p.y);
        wx = pt.x; wy = pt.y;
      }
      // 버튼을 누른 채 끌면 계속 따라가되, 너무 자주 다시 계산하지 않게
      const now = this.time.now;
      if (!isClick && now - this.lastRepath < 120) return;
      this.lastRepath = now;
      this.moveTo(wx, wy, isClick);
    }

    moveTo(x, y, showMarker) {
      const path = this.nav.findPath(this.heroPos.x, this.heroPos.y, x, y);
      this.path = path;
      if (showMarker && path.length) {
        const end = path[path.length - 1];
        this.clickMarker(end.x, end.y);
      }
      return path;
    }

    clickMarker(x, y) {
      const ring = this.add.circle(x, y, 22).setStrokeStyle(3, 0x3a2717, 0.9).setDepth(6);
      const dot = this.add.circle(x, y, 4, 0x3a2717, 0.9).setDepth(6);
      this.mini.ignore([ring, dot]);
      ring.setScale(0.3);
      this.tweens.add({ targets: ring, scale: 1.3, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      this.tweens.add({ targets: dot, alpha: 0, duration: 700, delay: 200, onComplete: () => dot.destroy() });
    }

    toggleCamera() {
      const cam = this.cameras.main;
      this.camLocked = !this.camLocked;
      if (this.camLocked) cam.startFollow(this.hero, true, 0.12, 0.12);
      else cam.stopFollow();
      this.updateHud();
    }

    updateHud() {
      const el = document.getElementById('cam-mode');
      if (el) el.textContent = this.camLocked ? '카메라: 영웅 따라가기 (Y)' : '카메라: 자유 이동 (Y)';
    }

    inRiver(x, y) {
      return Math.abs(x - M.river.x(y)) < M.river.halfWidth;
    }

    leaveFootprint(x, y, angle) {
      const side = this.stepSide = -this.stepSide;
      const nx = Math.cos(angle + Math.PI / 2) * 6 * side, ny = Math.sin(angle + Math.PI / 2) * 6 * side;
      const f = this.add.image(x + nx, y + ny, 'foot').setDepth(3).setAlpha(0.55).setRotation(angle + Math.PI / 2);
      this.mini.ignore(f);
      this.tweens.add({ targets: f, alpha: 0, duration: 1600, delay: 300, onComplete: () => f.destroy() });
    }

    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      const hp = this.heroPos;
      let moving = false;

      // 영웅 걷기
      if (this.path.length) {
        let budget = HERO_SPEED * dt * (this.inRiver(hp.x, hp.y) ? RIVER_SLOW : 1);
        while (budget > 0 && this.path.length) {
          const t = this.path[0];
          const dx = t.x - hp.x, dy = t.y - hp.y, d = Math.hypot(dx, dy);
          if (d <= budget) {
            hp.x = t.x; hp.y = t.y; budget -= d; this.path.shift();
          } else {
            hp.x += (dx / d) * budget; hp.y += (dy / d) * budget;
            this.stepDist += budget;
            if (Math.abs(dx) > 2) this.hero.setFlipX(dx < 0);
            if (this.stepDist > 26) { this.stepDist = 0; this.leaveFootprint(hp.x, hp.y, Math.atan2(dy, dx)); }
            budget = 0;
          }
          moving = true;
        }
      }

      // 걸을 때 몸이 살짝 통통 튀고 흔들림
      if (moving) this.walkT += dt * 12; else this.walkT = 0;
      const bob = moving ? Math.abs(Math.sin(this.walkT)) * 4 : 0;
      this.hero.setPosition(hp.x, hp.y - bob);
      this.hero.setRotation(moving ? Math.sin(this.walkT) * 0.06 : 0);
      this.shadow.setPosition(hp.x, hp.y + 2);
      this.miniHero.setPosition(hp.x, hp.y);

      // 남은 길을 점선으로
      const g = this.pathGfx;
      g.clear();
      if (this.path.length) {
        g.fillStyle(0x3a2717, 0.45);
        let px = hp.x, py = hp.y;
        for (const p of this.path) {
          const d = Math.hypot(p.x - px, p.y - py);
          for (let s = 14; s < d; s += 16) g.fillCircle(px + ((p.x - px) * s) / d, py + ((p.y - py) * s) / d, 2.6);
          px = p.x; py = p.y;
        }
      }

      // 카메라
      const cam = this.cameras.main;
      if (this.keys.SPACE.isDown) {
        cam.centerOn(hp.x, hp.y);
      } else if (!this.camLocked) {
        const p = this.input.activePointer;
        const w = this.scale.width, h = this.scale.height, e = 24;
        if (p.x >= 0 && p.y >= 0 && !this.inMinimap(p)) {
          if (p.x < e) cam.scrollX -= EDGE_PAN * dt;
          if (p.x > w - e) cam.scrollX += EDGE_PAN * dt;
          if (p.y < e) cam.scrollY -= EDGE_PAN * dt;
          if (p.y > h - e) cam.scrollY += EDGE_PAN * dt;
        }
      }

      // 미니맵의 "지금 보는 곳" 네모
      const v = cam.worldView;
      this.miniView.clear();
      this.miniView.lineStyle(20, 0xfff3d6, 0.95);
      this.miniView.strokeRect(v.x, v.y, v.width, v.height);
    }

    // G 키: 걸을 수 없는 칸을 붉게 보여 줌 (확인용)
    drawDebug() {
      const n = this.nav, g = this.debugGfx, c = n.cell;
      g.fillStyle(0xb0402c, 0.28);
      for (let r = 0; r < n.rows; r++) {
        for (let q = 0; q < n.cols; q++) {
          if (n.blocked[r * n.cols + q]) g.fillRect(q * c, r * c, c, c);
        }
      }
    }
  }

  // 손글씨 글꼴을 먼저 불러온 뒤(최대 2.5초 기다림) 게임을 시작합니다.
  // 인터넷이 없으면 기본 글꼴로 그려집니다.
  function start() {
    new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: '#2a2018',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      scene: [MapScene],
    });
  }
  const fontReady = document.fonts && document.fonts.load
    ? Promise.race([
        Promise.all([document.fonts.load('40px "Nanum Pen Script"', '잉크강'), document.fonts.load('16px "Gowun Batang"', '잉크')]),
        new Promise((r) => setTimeout(r, 2500)),
      ]).catch(() => {})
    : Promise.resolve();
  fontReady.then(start);
})(window.IR);
