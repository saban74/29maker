// 잉크로드 - 전투 세계 (World)
// 영웅·병사·망루·심장석이 움직이고, 때리고, 쓰러지는 규칙이 모두 여기 있습니다.
//
// 큰 흐름 (매 순간 update 가 불림)
//   1. 병사 무리 출발 시간인지 확인
//   2. 영웅: 따라가기·공격·회복·부활
//   3. 병사: 가까운 적을 골라 공격, 없으면 적 기지 쪽으로 행군
//   4. 망루: 사거리 안의 적을 쏨 (병사 먼저, 내 편 영웅을 때린 적 영웅은 바로)
//   5. 날아가는 것(화살·물결·포탄)과 범위 기술 처리
//
// 망루 규칙: 바깥 망루 → 안쪽 망루 → 심장석 앞 망루 순서로만 부술 수 있고,
//            가운데 길 망루가 모두 무너져야 심장석을 부술 수 있습니다.
window.IR = window.IR || {};

(function (IR) {
  const U = IR.UNITS;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const edge = (a, b) => dist(a, b) - a.r - b.r;
  const other = (team) => (team === 'dawn' ? 'dusk' : 'dawn');
  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  class World {
    constructor(scene, map, nav, opts) {
      this.scene = scene;
      this.map = map;
      this.nav = nav;
      this.difficulty = (opts && opts.difficulty) || 'normal';
      this.aiMult = 1;
      this.time = 0;
      this.units = [];
      this.projectiles = [];
      this.areas = [];
      this.started = false;
      this.over = null;
      this.nextWave = U.FIRST_WAVE;
      this.waveNo = 0;
      this.spawnQueue = [];
      this.kills = { dawn: 0, dusk: 0 };
      this.towersDown = { dawn: 0, dusk: 0 };
      this.listeners = {};
      this.nextId = 1;
      this.buildStructures();
    }

    // ── 알림 (화면 글자, 효과음 등에 씀) ─────────────────
    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, data) { (this.listeners[ev] || []).forEach((f) => f(data)); }

    setDifficulty(d) {
      this.difficulty = d;
      this.aiMult = d === 'easy' ? 0.6 : 1; // 쉬움: 컴퓨터 피해 60%
    }

    // ── 만들기 ─────────────────────────────────────────
    makeUnit(o) {
      const u = Object.assign({
        id: this.nextId++, alive: true, x: 0, y: 0, r: 20, hp: 1, maxHp: 1, ad: 0, as: 1, range: 50, speed: 0,
        atkReady: 0, target: null, path: [], facing: 1, moving: false,
        st: { rootUntil: 0, slowUntil: 0, slow: 0, shield: 0, shieldUntil: 0, hasteUntil: 0, haste: 0, atkHasteUntil: 0, atkHaste: 0 },
        force: null, forceUntil: 0, flashUntil: 0,
      }, o);
      const t = IR.TEX[u.tex] || { ox: 0.5, oy: 0.5 };
      u.sprite = this.scene.add.image(u.x, u.y, u.tex).setOrigin(t.ox, t.oy).setDepth(10 + u.y / 2000);
      this.scene.mainOnly(u.sprite);
      this.units.push(u);
      return u;
    }

    buildStructures() {
      for (const t of this.map.towers) {
        this.makeUnit({
          kind: 'tower', team: t.team, lane: t.lane, order: t.order, tex: `tower-${t.team}`,
          x: t.x, y: t.y, r: U.tower.r, hp: U.tower.hp, maxHp: U.tower.hp,
          range: U.tower.range, as: U.tower.as, streak: 0,
        });
      }
      for (const team of ['dawn', 'dusk']) {
        const b = this.map.bases[team];
        this.makeUnit({ kind: 'core', team, tex: `core-${team}`, x: b.x, y: b.y, r: U.core.r, hp: U.core.hp, maxHp: U.core.hp });
      }
    }

    makeHero(key, team, isPlayer) {
      const d = IR.HEROES[key];
      const sp = this.map.spawn[team].hero;
      const h = this.makeUnit({
        kind: 'hero', key, def: d, name: d.name, team, isPlayer, tex: d.tex, x: sp.x, y: sp.y, r: 22,
        level: 1, xp: 0, maxHp: d.hp, hp: d.hp, maxMp: d.mp, mp: d.mp, ad: d.ad, as: d.as, range: d.range,
        speed: d.speed, ranged: d.ranged, projTex: d.projTex, projSpeed: d.projSpeed || 1000,
        cd: { Q: 0, W: 0, E: 0, R: 0 }, respawnAt: 0, channel: null, dashState: null,
        deaths: 0, heroKills: 0, cs: 0, stepDist: 0, facing: team === 'dawn' ? 1 : -1,
      });
      h.shadow = this.scene.add.ellipse(h.x, h.y + 2, 40, 16, 0x2b2a1a, 0.28).setDepth(9);
      this.scene.mainOnly(h.shadow);
      return h;
    }

    spawnMinion(team, type) {
      const s = U[type];
      const sp = this.map.spawn[team].minion;
      const hpScale = 1 + 0.03 * (this.waveNo - 1), adScale = 1 + 0.02 * (this.waveNo - 1);
      return this.makeUnit({
        kind: 'minion', type, team, tex: `minion-${type}-${team}`,
        x: sp.x, y: sp.y + (Math.random() - 0.5) * 40, r: s.r,
        maxHp: s.hp * hpScale, hp: s.hp * hpScale, ad: s.ad * adScale, as: s.as, range: s.range, speed: s.speed,
        ranged: type === 'ranged', projTex: 'fx-ink', projSpeed: 700, xp: s.xp, aggro: s.aggro,
        laneOffset: (Math.random() - 0.5) * 70, retargetAt: 0, facing: team === 'dawn' ? 1 : -1,
      });
    }

    // ── 찾기 ───────────────────────────────────────────
    isStructure(u) { return u.kind === 'tower' || u.kind === 'core'; }

    // 이 건물을 지금 부술 수 있는가 (앞 망루가 먼저 무너졌는가)
    isVulnerable(s) {
      if (s.kind === 'tower') {
        return !this.units.some((v) => v.kind === 'tower' && v.alive && v.team === s.team && v.lane === s.lane && v.order < s.order);
      }
      if (s.kind === 'core') {
        return !this.units.some((v) => v.kind === 'tower' && v.alive && v.team === s.team && v.lane === 'mid');
      }
      return true;
    }

    isTargetable(t) { return t.alive && (!this.isStructure(t) || this.isVulnerable(t)); }

    enemiesOf(team) { return this.units.filter((v) => v.alive && v.team !== team); }

    heroOf(team) { return this.units.find((v) => v.kind === 'hero' && v.team === team); }

    towerOf(team, lane, order) {
      return this.units.find((v) => v.kind === 'tower' && v.team === team && v.lane === lane && v.order === order);
    }

    // 클릭한 곳에 있는 적 (영웅을 먼저)
    enemyAt(team, x, y) {
      let best = null, bestScore = Infinity;
      for (const v of this.units) {
        if (!v.alive || v.team === team) continue;
        const pad = v.kind === 'hero' ? 28 : v.kind === 'minion' ? 16 : 10;
        const cy = v.kind === 'hero' ? v.y - 24 : v.kind === 'minion' ? v.y - 12 : v.y - 10;
        const d = Math.min(Math.hypot(x - v.x, y - v.y), Math.hypot(x - v.x, y - cy));
        if (d > v.r + pad) continue;
        const score = d - (v.kind === 'hero' ? 30 : 0);
        if (score < bestScore) { bestScore = score; best = v; }
      }
      return best;
    }

    inRiver(x, y) { return Math.abs(x - this.map.river.x(y)) < this.map.river.halfWidth; }

    // ── 명령 (플레이어와 컴퓨터가 똑같이 씀) ───────────────
    commandMove(h, x, y) {
      if (!h.alive) return [];
      h.target = null;
      this.cancelRecall(h);
      h.path = this.nav.findPath(h.x, h.y, x, y);
      return h.path;
    }

    commandAttack(h, t) {
      if (!h.alive || !t || !t.alive || t.team === h.team) return;
      h.target = t;
      this.cancelRecall(h);
      h.repathAt = 0;
    }

    commandStop(h) { h.path = []; h.target = null; }

    startRecall(h) {
      if (!h.alive || h.channel || h.dashState) return false;
      h.path = []; h.target = null;
      h.channel = { start: this.time, until: this.time + 4 };
      this.emit('recall', { hero: h, state: 'start' });
      return true;
    }

    cancelRecall(h) {
      if (h.channel) { h.channel = null; this.emit('recall', { hero: h, state: 'cancel' }); }
    }

    // 기술 쓰기. 결과: 'ok' | 'locked' | 'cooldown' | 'mana' | 'rooted' | 'dead'
    castSkill(h, key, tx, ty) {
      const s = h.def.skills[key];
      if (!s) return 'none';
      if (!h.alive) return 'dead';
      if (h.level < (s.minLevel || 1)) return 'locked';
      if (this.time < h.cd[key]) return 'cooldown';
      if (h.mp < s.mana) return 'mana';
      if (s.isDash && this.time < h.st.rootUntil) return 'rooted';
      if (h.dashState) return 'busy';
      h.mp -= s.mana;
      h.cd[key] = this.time + s.cd;
      this.cancelRecall(h);
      if (Math.abs(tx - h.x) > 2) h.facing = tx < h.x ? -1 : 1;
      s.cast(this, h, tx, ty);
      this.emit('cast', { hero: h, key });
      return 'ok';
    }

    // ── 기술 도구 ──────────────────────────────────────
    skillshot(o) {
      const p = Object.assign({ kind: 'line', traveled: 0, hit: new Set() }, o);
      p.sprite = this.scene.add.image(p.x, p.y, o.tex).setDepth(30).setRotation(Math.atan2(o.dy, o.dx));
      this.scene.mainOnly(p.sprite);
      this.projectiles.push(p);
    }

    homing(src, target, dmg, tex, speed) {
      const y0 = src.kind === 'tower' ? src.y - 52 : src.kind === 'hero' ? src.y - 26 : src.y - 14;
      const p = { kind: 'homing', src, target, dmg, x: src.x, y: y0, speed };
      p.sprite = this.scene.add.image(p.x, p.y, tex).setDepth(30);
      this.scene.mainOnly(p.sprite);
      this.projectiles.push(p);
    }

    area(o) {
      const a = Object.assign({ start: this.time, at: this.time + o.delay }, o);
      a.gfx = this.scene.add.graphics().setDepth(2);
      this.scene.mainOnly(a.gfx);
      this.areas.push(a);
    }

    dash(u, tx, ty, o) {
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy) || 1;
      const len = Math.min(d, o.maxDist);
      u.dashState = {
        tx: u.x + (dx / d) * len, ty: u.y + (dy / d) * len, speed: o.speed, onPass: o.onPass, hit: new Set(),
      };
      u.path = [];
    }

    applyStatus(t, o) {
      const s = t.st, now = this.time;
      if (o.root) { s.rootUntil = Math.max(s.rootUntil, now + o.root); this.cancelRecall(t); }
      if (o.slow) { s.slow = o.slow; s.slowUntil = now + o.slowDur; }
      if (o.shield) { s.shield = o.shield; s.shieldUntil = now + o.shieldDur; }
      if (o.haste) { s.haste = o.haste; s.hasteUntil = now + o.hasteDur; }
      if (o.atkHaste) { s.atkHaste = o.atkHaste; s.atkHasteUntil = now + o.atkHasteDur; }
    }

    // ── 피해와 쓰러짐 ──────────────────────────────────
    damage(src, dst, amount, opts) {
      if (!dst.alive || this.over) return 0;
      if (this.isStructure(dst) && !this.isVulnerable(dst)) {
        if (!dst.protMsgAt || this.time - dst.protMsgAt > 1.2) {
          dst.protMsgAt = this.time;
          if (src && src.isPlayer) this.scene.floatText(dst.x, dst.y - 70, '보호됨 · 앞 망루부터', '#6b5b45', 22);
        }
        return 0;
      }
      let a = amount;
      if (src && src.kind === 'hero' && !src.isPlayer) a *= this.aiMult;
      const s = dst.st;
      if (s.shield > 0 && this.time < s.shieldUntil) {
        const absorbed = Math.min(s.shield, a);
        s.shield -= absorbed;
        a -= absorbed;
      }
      dst.hp -= a;
      dst.flashUntil = this.time + 0.09;
      dst.lastHitAt = this.time;
      if (dst.kind === 'hero') this.cancelRecall(dst);
      if ((src && src.isPlayer) || dst.isPlayer) {
        const col = dst.isPlayer ? '#b0402c' : (opts && opts.skill) ? '#2f6fa8' : '#3a2717';
        this.scene.floatText(dst.x + (Math.random() - 0.5) * 20, dst.y - (dst.kind === 'hero' ? 80 : 46), String(Math.round(amount)), col, (opts && opts.skill) ? 26 : 21);
      }
      if (src && src.kind === 'hero' && dst.kind === 'hero') this.heroAggression(src, dst);
      if (dst.hp <= 0) this.kill(dst, src);
      return a;
    }

    // 적 영웅이 내 편 영웅을 때리면: 근처 내 망루와 병사가 그 적 영웅을 노림
    heroAggression(att, victim) {
      for (const v of this.units) {
        if (!v.alive || v.team !== victim.team) continue;
        if (v.kind === 'tower' && dist(v, att) <= v.range) { v.force = att; v.forceUntil = this.time + 3; }
        if (v.kind === 'minion' && dist(v, att) <= 600) { v.force = att; v.forceUntil = this.time + 3; }
      }
    }

    gainXp(h, n) {
      if (!h) return;
      h.xp += n;
      while (h.level < IR.MAX_LEVEL && h.xp >= IR.xpNeed(h.level)) {
        h.xp -= IR.xpNeed(h.level);
        h.level++;
        const d = h.def;
        h.maxHp += d.hpL; h.hp += d.hpL;
        h.maxMp += d.mpL; h.mp += d.mpL;
        h.ad += d.adL;
        this.emit('levelup', { hero: h });
      }
    }

    kill(dst, src) {
      dst.alive = false;
      dst.hp = 0;
      dst.target = null;
      const enemyTeam = other(dst.team);
      const enemyHero = this.heroOf(enemyTeam);
      if (dst.kind === 'minion') {
        if (enemyHero && enemyHero.alive && dist(enemyHero, dst) < 1000) this.gainXp(enemyHero, dst.xp);
        if (src && src.kind === 'hero') src.cs++;
        this.scene.tweens.add({ targets: dst.sprite, alpha: 0, y: dst.sprite.y - 8, duration: 450, onComplete: () => dst.sprite.destroy() });
      } else if (dst.kind === 'hero') {
        dst.deaths++;
        dst.respawnAt = this.time + 5 + 2 * dst.level;
        dst.path = []; dst.channel = null; dst.dashState = null;
        this.kills[enemyTeam]++;
        if (src && src.kind === 'hero') src.heroKills++;
        this.gainXp(enemyHero, 150 + 40 * dst.level);
        this.scene.tweens.add({ targets: dst.sprite, alpha: 0, duration: 500 });
        dst.shadow.setVisible(false);
        this.emit('herokill', { victim: dst, killer: src });
      } else if (dst.kind === 'tower') {
        dst.sprite.setTexture('tower-rubble');
        this.towersDown[dst.team]++;
        this.gainXp(enemyHero, 150);
        this.emit('towerdown', { tower: dst });
      } else if (dst.kind === 'core') {
        dst.sprite.setTexture('core-rubble');
        this.over = { winner: enemyTeam, time: this.time, core: dst };
        this.emit('gameover', this.over);
      }
    }

    respawn(h) {
      const sp = this.map.spawn[h.team].hero;
      h.alive = true;
      h.hp = h.maxHp; h.mp = h.maxMp;
      h.x = sp.x; h.y = sp.y;
      h.path = []; h.target = null;
      h.st.rootUntil = 0; h.st.slowUntil = 0; h.st.shield = 0;
      h.sprite.setAlpha(1);
      h.shadow.setVisible(true);
      this.emit('respawn', { hero: h });
    }

    // ── 매 순간 ────────────────────────────────────────
    update(dt) {
      if (!this.started || this.over) return;
      this.time += dt;
      this.spawnWaves();
      for (const u of this.units) {
        if (u.kind === 'hero') this.updateHero(u, dt);
        else if (!u.alive) continue;
        else if (u.kind === 'minion') this.updateMinion(u, dt);
        else if (u.kind === 'tower') this.updateTower(u, dt);
        if (this.over) return;
      }
      this.separate();
      this.updateProjectiles(dt);
      this.updateAreas();
      this.units = this.units.filter((u) => u.alive || u.kind !== 'minion');
    }

    spawnWaves() {
      if (this.time >= this.nextWave) {
        this.waveNo++;
        this.nextWave += U.WAVE_EVERY;
        ['dawn', 'dusk'].forEach((team) => {
          ['melee', 'melee', 'melee', 'ranged', 'ranged'].forEach((type, i) => {
            this.spawnQueue.push({ at: this.time + i * 0.7, team, type });
          });
        });
        this.emit('wave', { no: this.waveNo });
      }
      while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
        const q = this.spawnQueue.shift();
        this.spawnMinion(q.team, q.type);
      }
      this.spawnQueue.sort((a, b) => a.at - b.at);
    }

    speedOf(u) {
      const s = u.st, now = this.time;
      let v = u.speed;
      if (now < s.slowUntil) v *= 1 - s.slow;
      if (now < s.hasteUntil) v *= 1 + s.haste;
      if (this.inRiver(u.x, u.y)) v *= 0.7;
      return v;
    }

    updateHero(h, dt) {
      if (!h.alive) {
        if (this.time >= h.respawnAt) this.respawn(h);
        return;
      }
      const d = h.def;
      const base = this.map.bases[h.team];
      const regen = dist(h, base) < 260 ? 0.12 : 0; // 내 기지 광장에서는 빨리 회복
      h.hp = Math.min(h.maxHp, h.hp + (d.hpRegen + h.maxHp * regen) * dt);
      h.mp = Math.min(h.maxMp, h.mp + (d.mpRegen + h.maxMp * regen) * dt);
      if (this.time > h.st.shieldUntil) h.st.shield = 0;
      h.moving = false;

      if (h.dashState) { this.updateDash(h, dt); return; }
      if (h.channel) {
        if (this.time >= h.channel.until) {
          const sp = this.map.spawn[h.team].hero;
          h.x = sp.x; h.y = sp.y;
          h.channel = null;
          this.emit('recall', { hero: h, state: 'done' });
        }
        return;
      }

      let t = h.target;
      if (t && (!t.alive || t.team === h.team)) { h.target = null; t = null; }
      if (t) {
        if (edge(h, t) <= h.range) {
          h.path = [];
          this.tryAttack(h, t);
        } else if (this.time >= (h.repathAt || 0)) {
          h.path = this.nav.findPath(h.x, h.y, t.x, t.y);
          h.repathAt = this.time + 0.25;
        }
      }
      this.followPath(h, dt);
    }

    followPath(u, dt) {
      if (!u.path.length || this.time < u.st.rootUntil) return;
      let budget = this.speedOf(u) * dt;
      while (budget > 0 && u.path.length) {
        const p = u.path[0];
        const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy);
        if (d <= budget) {
          u.x = p.x; u.y = p.y; budget -= d; u.path.shift();
        } else {
          u.x += (dx / d) * budget; u.y += (dy / d) * budget;
          if (Math.abs(dx) > 2) u.facing = dx < 0 ? -1 : 1;
          u.stepDist = (u.stepDist || 0) + budget;
          if (u.stepDist > 26) { u.stepDist = 0; this.emit('step', { unit: u, angle: Math.atan2(dy, dx) }); }
          budget = 0;
        }
        u.moving = true;
      }
      this.collideStructures(u);
    }

    updateDash(u, dt) {
      const ds = u.dashState;
      const dx = ds.tx - u.x, dy = ds.ty - u.y, d = Math.hypot(dx, dy);
      const step = ds.speed * dt;
      let nx, ny, done = false;
      if (d <= step) { nx = ds.tx; ny = ds.ty; done = true; } else { nx = u.x + (dx / d) * step; ny = u.y + (dy / d) * step; }
      if (this.nav.isBlocked(nx, ny)) done = true;
      else { u.x = nx; u.y = ny; }
      if (Math.abs(dx) > 2) u.facing = dx < 0 ? -1 : 1;
      u.moving = true;
      if (ds.onPass) {
        for (const e of this.units) {
          if (!e.alive || e.team === u.team || this.isStructure(e) || ds.hit.has(e.id)) continue;
          if (dist(u, e) <= u.r + e.r + 14) { ds.hit.add(e.id); ds.onPass(e); }
        }
      }
      this.emit('dashstep', { unit: u });
      if (done) { u.dashState = null; this.collideStructures(u); u.repathAt = 0; }
    }

    // 살아 있는 망루·심장석과 겹치면 밖으로 밀어냄
    collideStructures(u) {
      for (const s of this.units) {
        if (!s.alive || !this.isStructure(s)) continue;
        const dx = u.x - s.x, dy = u.y - s.y, d = Math.hypot(dx, dy), min = s.r + u.r;
        if (d < min) {
          const k = d > 0.01 ? min / d : 1;
          const nx = s.x + (d > 0.01 ? dx * k : min), ny = s.y + (d > 0.01 ? dy * k : 0);
          if (u.kind !== 'hero' || !this.nav.isBlocked(nx, ny)) { u.x = nx; u.y = ny; }
        }
      }
    }

    tryAttack(u, t) {
      if (this.time < u.atkReady) return;
      const haste = this.time < u.st.atkHasteUntil ? u.st.atkHaste : 0;
      u.atkReady = this.time + 1 / (u.as * (1 + haste));
      if (Math.abs(t.x - u.x) > 2) u.facing = t.x < u.x ? -1 : 1;
      if (u.ranged) {
        this.homing(u, t, u.ad, u.projTex, u.projSpeed);
      } else {
        this.damage(u, t, u.ad);
        if (u.kind === 'hero') this.scene.slashFx(u, t);
      }
      u.lastAttackAt = this.time;
    }

    // ── 병사 ───────────────────────────────────────────
    minionPickTarget(m) {
      let best = null, bestD = Infinity, bestGroup = 9;
      const band = this.map.minionBand;
      for (const v of this.units) {
        if (!v.alive || v.team === m.team || !this.isTargetable(v)) continue;
        const d = dist(m, v);
        if (d > m.aggro + v.r) continue;
        // 숲 깊이 들어간 영웅은 쫓아가지 않음
        if (v.kind === 'hero' && (v.y < band.y0 - 60 || v.y > band.y1 + 60)) continue;
        const group = v.kind === 'minion' ? 0 : this.isStructure(v) ? 1 : 2;
        if (group < bestGroup || (group === bestGroup && d < bestD)) { best = v; bestD = d; bestGroup = group; }
      }
      return best;
    }

    updateMinion(m, dt) {
      m.moving = false;
      const t0 = m.target;
      const stillGood = t0 && t0.alive && dist(m, t0) <= m.aggro * 1.6 + t0.r && this.isTargetable(t0);
      if (!stillGood || this.time >= m.retargetAt) {
        m.target = this.minionPickTarget(m);
        m.retargetAt = this.time + 0.3;
      }
      if (m.force && this.time < m.forceUntil && m.force.alive && dist(m, m.force) < 700) m.target = m.force;
      const t = m.target;
      if (t) {
        if (edge(m, t) <= m.range) this.tryAttack(m, t);
        else this.steer(m, t.x, t.y, dt);
      } else {
        const goal = this.map.bases[other(m.team)];
        this.steer(m, goal.x, goal.y + m.laneOffset, dt);
      }
    }

    steer(m, tx, ty, dt) {
      if (this.time < m.st.rootUntil) return;
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      if (d < 1) return;
      const step = Math.min(d, this.speedOf(m) * dt);
      m.x += (dx / d) * step;
      m.y += (dy / d) * step;
      const band = this.map.minionBand;
      m.y = Math.max(band.y0, Math.min(band.y1, m.y));
      if (Math.abs(dx) > 2) m.facing = dx < 0 ? -1 : 1;
      m.moving = true;
      this.collideStructures(m);
    }

    // 병사끼리, 병사와 영웅이 너무 겹치지 않게 살짝 밀어냄
    separate() {
      const movers = this.units.filter((u) => u.alive && (u.kind === 'minion' || u.kind === 'hero'));
      for (let i = 0; i < movers.length; i++) {
        for (let j = i + 1; j < movers.length; j++) {
          const a = movers[i], b = movers[j];
          if (a.kind === 'hero' && b.kind === 'hero') continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = (a.r + b.r) * 0.85;
          if (d >= min || d < 0.01) continue;
          const push = (min - d) / 2, ux = dx / d, uy = dy / d;
          const wa = a.kind === 'hero' ? 0.2 : 1, wb = b.kind === 'hero' ? 0.2 : 1;
          if (a.kind === 'minion' || !this.nav.isBlocked(a.x - ux * push * wa, a.y - uy * push * wa)) { a.x -= ux * push * wa; a.y -= uy * push * wa; }
          if (b.kind === 'minion' || !this.nav.isBlocked(b.x + ux * push * wb, b.y + uy * push * wb)) { b.x += ux * push * wb; b.y += uy * push * wb; }
        }
      }
    }

    // ── 망루 ───────────────────────────────────────────
    updateTower(s) {
      if (this.time < s.atkReady) return;
      const inRange = (v) => v && v.alive && v.team !== s.team && dist(s, v) <= s.range;
      let t = null;
      if (s.force && this.time < s.forceUntil && inRange(s.force)) t = s.force;
      else if (inRange(s.target)) t = s.target;
      else {
        let bestM = null, bestH = null, dm = Infinity, dh = Infinity;
        for (const v of this.units) {
          if (!inRange(v)) continue;
          const d = dist(s, v);
          if (v.kind === 'minion' && d < dm) { dm = d; bestM = v; }
          if (v.kind === 'hero' && d < dh) { dh = d; bestH = v; }
        }
        t = bestM || bestH;
      }
      if (t !== s.target) s.streak = 0;
      s.target = t;
      if (!t) return;
      s.atkReady = this.time + 1 / s.as;
      const dmg = t.kind === 'hero' ? U.tower.heroDmg * (1 + 0.3 * s.streak) : t.maxHp * U.tower.minionPct;
      if (t.kind === 'hero') s.streak++;
      this.homing(s, t, dmg, `fx-orb-${s.team}`, 900);
    }

    // ── 날아가는 것들 ───────────────────────────────────
    updateProjectiles(dt) {
      for (const p of this.projectiles) {
        if (p.done) continue;
        if (p.kind === 'homing') {
          const t = p.target;
          if (!t.alive) { p.done = true; continue; }
          const ty = t.kind === 'hero' ? t.y - 24 : t.kind === 'minion' ? t.y - 12 : t.y - 10;
          const dx = t.x - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
          if (d <= step + 4) {
            this.damage(p.src, t, p.dmg);
            p.done = true;
          } else {
            p.x += (dx / d) * step; p.y += (dy / d) * step;
            p.sprite.setRotation(Math.atan2(dy, dx));
          }
        } else {
          const step = p.speed * dt;
          const ox = p.x, oy = p.y;
          p.x += p.dx * step; p.y += p.dy * step;
          p.traveled += step;
          for (const e of this.units) {
            if (!e.alive || e.team === p.owner.team || this.isStructure(e) || p.hit.has(e.id)) continue;
            const ey = e.kind === 'hero' ? e.y - 16 : e.y - 8;
            if (distToSegment(e.x, ey, ox, oy, p.x, p.y) <= p.width / 2 + e.r) {
              p.hit.add(e.id);
              p.onHit(e);
              if (!p.pierce) { p.done = true; break; }
            }
          }
          if (p.traveled >= p.range) p.done = true;
        }
        if (p.done) p.sprite.destroy();
        else p.sprite.setPosition(p.x, p.y);
      }
      this.projectiles = this.projectiles.filter((p) => !p.done);
    }

    updateAreas() {
      for (const a of this.areas) {
        const g = a.gfx;
        const k = Math.min(1, (this.time - a.start) / (a.at - a.start));
        g.clear();
        g.lineStyle(3, a.color, 0.85);
        g.strokeCircle(a.x, a.y, a.r);
        g.fillStyle(a.color, 0.12 + 0.18 * k);
        g.fillCircle(a.x, a.y, a.r * k);
        if (this.time >= a.at) {
          for (const e of this.units) {
            if (!e.alive || e.team === a.owner.team || this.isStructure(e)) continue;
            if (dist(a, e) <= a.r + e.r * 0.5) a.onHit(e);
          }
          this.scene.burst(a.x, a.y, a.r, a.color);
          g.destroy();
          a.done = true;
        }
      }
      this.areas = this.areas.filter((a) => !a.done);
    }

    // ── 그림 맞추기 (계산된 위치로 그림을 옮김) ──────────────
    render() {
      const now = this.time;
      for (const u of this.units) {
        const sp = u.sprite;
        if (!sp || !sp.active) continue;
        if (u.kind === 'tower' || u.kind === 'core') continue;
        if (!u.alive) continue;
        u.walkT = u.moving ? (u.walkT || 0) + 0.25 : 0;
        const bob = u.moving ? Math.abs(Math.sin(u.walkT)) * (u.kind === 'hero' ? 4 : 2.5) : 0;
        sp.setPosition(u.x, u.y - bob);
        sp.setDepth(10 + u.y / 2000);
        sp.setFlipX(u.facing < 0);
        sp.setRotation(u.moving ? Math.sin(u.walkT) * 0.06 : 0);
        if (u.shadow) u.shadow.setPosition(u.x, u.y + 2);
      }
      for (const u of this.units) {
        const sp = u.sprite;
        if (!sp || !sp.active) continue;
        const flash = u.alive && now < u.flashUntil;
        if (flash !== !!u._flash) {
          u._flash = flash;
          if (flash) sp.setTintFill(0xfff4d0); else sp.clearTint();
        }
      }
    }
  }

  IR.World = World;
  IR.dist = dist;
  IR.edge = edge;
})(window.IR);
