// 잉크로드 - 전투 세계 (World)
// 영웅·병사·망루·심장석·중립 괴수가 움직이고, 때리고, 쓰러지는 규칙이 모두 여기 있습니다.
//
// 큰 흐름 (매 순간 update 가 불림)
//   1. 병사 무리 출발 (길 3개), 괴수 다시 나타나기
//   2. 영웅: 능력치 계산(레벨+아이템+효과) → 따라가기·공격·회복·부활
//   3. 병사: 가까운 적을 골라 공격, 없으면 자기 길을 따라 적 기지로 행군
//   4. 망루: 사거리 안의 적을 쏨 (병사 먼저, 내 편 영웅을 때린 적 영웅은 바로)
//   5. 괴수: 때린 영웅을 쫓다가 집에서 너무 멀어지면 돌아가 체력 회복
//   6. 날아가는 것(화살·물결·포탄)과 범위 기술 처리
//
// 건물 규칙: 바깥 망루 → 안쪽 망루 순서. 어느 길이든 안쪽 망루가 하나 무너지면
//            "심장석 앞 망루"를 부술 수 있고, 그 망루가 무너지면 심장석을 부술 수 있습니다.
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
    constructor(scene, map, nav) {
      this.scene = scene;
      this.map = map;
      this.nav = nav;
      this.difficulty = 'normal';
      this.aiMult = 1;
      this.time = 0;
      this.units = [];
      this.heroes = [];
      this.projectiles = [];
      this.areas = [];
      this.started = false;
      this.over = null;
      this.nextWave = U.FIRST_WAVE;
      this.waveNo = 0;
      this.spawnQueue = [];
      this.kills = { dawn: 0, dusk: 0 };
      this.towersDown = { dawn: 0, dusk: 0 };
      this.golemBuff = { dawn: 0, dusk: 0 };
      this.listeners = {};
      this.nextId = 1;
      this.monsterRespawn = {};
      this.aiWeakAll = false; // 온라인: 난이도가 모든 컴퓨터 영웅에게 적용
      this.projId = 1;
      for (const spot of map.monsterSpots) this.monsterRespawn[spot.id] = IR.MONSTERS[spot.kind].first;
      this.buildStructures();
    }

    // ── 알림 (화면 글자 등에 씀) ─────────────────────────
    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, data) { (this.listeners[ev] || []).forEach((f) => f(data)); }

    setDifficulty(d) {
      this.difficulty = d;
      this.aiMult = d === 'easy' ? 0.7 : 1; // 쉬움: 상대 팀 컴퓨터 영웅의 피해 70%
    }

    // ── 만들기 ─────────────────────────────────────────
    makeUnit(o) {
      const u = Object.assign({
        id: this.nextId++, alive: true, x: 0, y: 0, r: 20, hp: 1, maxHp: 1, ad: 0, as: 1, range: 50, speed: 0, armor: 0,
        atkReady: 0, target: null, path: [], facing: 1, moving: false,
        st: { rootUntil: 0, stunUntil: 0, slowUntil: 0, slow: 0, shield: 0, shieldUntil: 0, hasteUntil: 0, haste: 0,
          silenceUntil: 0, stealthUntil: 0, tauntUntil: 0, tauntBy: null },
        knock: null,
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
          kind: 'tower', team: t.team, lane: t.lane, order: t.order, s: t.s, tex: `tower-${t.team}`,
          x: t.x, y: t.y, r: U.tower.r, hp: U.tower.hp, maxHp: U.tower.hp, range: U.tower.range, as: U.tower.as, streak: 0,
        });
      }
      for (const team of ['dawn', 'dusk']) {
        const b = this.map.bases[team];
        this.makeUnit({ kind: 'core', team, tex: `core-${team}`, x: b.x, y: b.y, r: U.core.r, hp: U.core.hp, maxHp: U.core.hp });
      }
    }

    // isPlayer: 이 컴퓨터 앞에 앉은 사람의 영웅, human: 사람이 조종하는 영웅(온라인 친구 포함)
    makeHero(key, team, isPlayer, slot, lane, human) {
      const d = IR.HEROES[key];
      const sp = this.map.spawn[team].heroes[slot];
      const h = this.makeUnit({
        kind: 'hero', key, def: d, name: d.name, team, isPlayer, human: human === undefined ? isPlayer : human, slot, lane: lane || d.lane, tex: d.tex, x: sp.x, y: sp.y, r: 22,
        level: 1, xp: 0, maxHp: d.hp, hp: d.hp, maxMp: d.mp, mp: d.mp, ranged: d.ranged, projTex: d.projTex, projSpeed: d.projSpeed || 1000,
        cd: { Q: 0, W: 0, E: 0, R: 0 }, respawnAt: 0, channel: null, dashState: null,
        deaths: 0, heroKills: 0, assists: 0, cs: 0, stepDist: 0, dmgHero: 0, dmgTaken: 0, healDone: 0, goldEarned: 0, facing: team === 'dawn' ? 1 : -1,
        gold: U.START_GOLD, items: [], buffs: {}, mask: 'attack', attackers: {},
      });
      h.shadow = this.scene.add.ellipse(h.x, h.y + 2, 40, 16, 0x2b2a1a, 0.28).setDepth(9);
      this.scene.mainOnly(h.shadow);
      this.recalc(h);
      h.hp = h.maxHp; h.mp = h.maxMp;
      this.heroes.push(h);
      return h;
    }

    spawnMinion(team, type, laneKey) {
      const s = U[type];
      const lane = this.map.laneByKey[laneKey];
      const dir = team === 'dawn' ? 1 : -1;
      const p = this.map.lanePoint(laneKey, dir > 0 ? this.map.MINION_SPAWN_S : lane.length - this.map.MINION_SPAWN_S);
      const power = this.time < this.golemBuff[team];
      let hp = s.hp * (1 + 0.03 * (this.waveNo - 1)), ad = s.ad * (1 + 0.02 * (this.waveNo - 1));
      if (power) { hp *= 1.6; ad *= 1.5; }
      const m = this.makeUnit({
        kind: 'minion', type, team, lane: laneKey, dir, tex: `minion-${type}-${team}`,
        x: p.x + (Math.random() - 0.5) * 30, y: p.y + (Math.random() - 0.5) * 30, r: s.r,
        maxHp: hp, hp, ad, as: s.as, range: s.range, speed: s.speed,
        ranged: type === 'ranged', projTex: 'fx-ink', projSpeed: 700, xp: s.xp, gold: s.gold, aggro: s.aggro,
        laneOffset: (Math.random() - 0.5) * 60, retargetAt: 0, facing: dir, empowered: power,
      });
      if (power) m.sprite.setScale(1.25);
      return m;
    }

    spawnMonster(spot) {
      const d = IR.MONSTERS[spot.kind];
      const m = this.makeUnit({
        kind: 'monster', type: spot.kind, def: d, name: d.name, team: 'neutral', spot: spot.id, tex: d.tex,
        x: spot.x, y: spot.y, home: { x: spot.x, y: spot.y }, r: d.r, hp: d.hp, maxHp: d.hp, ad: d.ad, as: d.as,
        range: d.range, speed: d.speed, armor: 10, big: !!d.team, returning: false, facing: -1,
      });
      this.emit('monster', { monster: m, state: 'spawn' });
      return m;
    }

    // ── 능력치 계산 (레벨 + 아이템 + 효과) ──────────────────
    recalc(h) {
      const d = h.def, L = h.level - 1;
      const it = {};
      for (const id of h.items) {
        const item = IR.ITEMS[id];
        for (const k in item) if (typeof item[k] === 'number' && k !== 'cost') it[k] = (it[k] || 0) + item[k];
      }
      const b = { adPct: 0, as: 0, armor: 0, ms: 0, lifesteal: 0, regen: 0, sp: 0 };
      for (const key in h.buffs) {
        const bf = h.buffs[key];
        if (this.time > bf.until) { delete h.buffs[key]; continue; }
        for (const k in bf.stats) b[k] = (b[k] || 0) + bf.stats[k];
      }
      if (h.key === 'jar') { // 자르의 가면
        if (h.mask === 'attack') { b.adPct += 0.25; b.as += 0.2; } else { b.armor += 40; b.regen += 8; }
      }
      h.ad = (d.ad + d.adL * L + (it.ad || 0)) * (1 + b.adPct);
      h.as = d.as * (1 + (it.as || 0) + b.as);
      h.range = d.range;
      const maxHp = d.hp + d.hpL * L + (it.hp || 0);
      if (maxHp !== h.maxHp) { if (maxHp > h.maxHp) h.hp += maxHp - h.maxHp; h.maxHp = maxHp; h.hp = Math.min(h.hp, maxHp); }
      const maxMp = d.mp + d.mpL * L + (it.mp || 0);
      if (maxMp !== h.maxMp) { if (maxMp > h.maxMp) h.mp += maxMp - h.maxMp; h.maxMp = maxMp; h.mp = Math.min(h.mp, maxMp); }
      h.armor = d.armor + 2 * L + (it.armor || 0) + b.armor;
      h.sp = (it.sp || 0) + b.sp;
      h.cdr = Math.min(0.4, it.cdr || 0);
      h.speed = d.speed + (it.ms || 0) + b.ms;
      h.lifesteal = (it.lifesteal || 0) + b.lifesteal;
      h.hpRegen = d.hpRegen + 0.3 * L + (it.regen || 0) + b.regen;
      h.mpRegen = d.mpRegen + 0.3 * L + (it.mpRegen || 0);
    }

    addBuff(u, key, dur, stats, label) {
      if (u.kind !== 'hero') return;
      u.buffs[key] = { until: this.time + dur, stats, label };
    }

    // ── 상점 ───────────────────────────────────────────
    inBase(h) { return !h.alive || dist(h, this.map.bases[h.team]) < 300; }

    // 이 아이템을 살 때 실제로 내는 값 (재료 아이템이 있으면 그만큼 싸짐)
    priceOf(h, id) {
      const it = IR.ITEMS[id];
      return it.from && h.items.includes(it.from) ? it.cost - IR.ITEMS[it.from].cost : it.cost;
    }

    // 살 수 있는지만 확인 (아무것도 바꾸지 않음). 결과: 'ok' | 'far'(기지 밖) | 'gold' | 'full' | 'boots'
    checkBuy(h, id) {
      const it = IR.ITEMS[id];
      if (!it) return 'none';
      if (!this.inBase(h)) return 'far';
      const hasFrom = it.from && h.items.includes(it.from);
      if (it.cat === '이동' && h.items.some((x) => IR.ITEMS[x].cat === '이동' && x !== it.from)) return 'boots';
      if (!hasFrom && h.items.length >= 6) return 'full';
      if (h.gold < this.priceOf(h, id)) return 'gold';
      return 'ok';
    }

    buyItem(h, id) {
      const r = this.checkBuy(h, id);
      if (r !== 'ok') return r;
      const it = IR.ITEMS[id];
      const hasFrom = it.from && h.items.includes(it.from);
      const price = this.priceOf(h, id);
      h.gold -= price;
      if (hasFrom) h.items.splice(h.items.indexOf(it.from), 1, id);
      else h.items.push(id);
      this.recalc(h);
      this.emit('shop', { hero: h, id, action: 'buy' });
      return 'ok';
    }

    sellItem(h, index) {
      if (!this.inBase(h) || index < 0 || index >= h.items.length) return 'far';
      const id = h.items[index], it = IR.ITEMS[id];
      const total = it.cost + (it.from ? 0 : 0);
      h.gold += Math.round(total * 0.6);
      h.items.splice(index, 1);
      this.recalc(h);
      this.emit('shop', { hero: h, id, action: 'sell' });
      return 'ok';
    }

    // ── 찾기 ───────────────────────────────────────────
    isStructure(u) { return u.kind === 'tower' || u.kind === 'core'; }

    // 서로 싸우는 사이인가? 중립 괴수는 영웅하고만 싸웁니다.
    hostile(a, b) {
      if (a.team === b.team) return false;
      if (a.team === 'neutral' || b.team === 'neutral') return a.kind === 'hero' || b.kind === 'hero';
      return true;
    }

    // 이 건물을 지금 부술 수 있는가
    isVulnerable(s) {
      const alive = (f) => this.units.some((v) => v.kind === 'tower' && v.alive && v.team === s.team && f(v));
      if (s.kind === 'tower') {
        if (s.order === 2) { // 심장석 앞 망루: 어느 길이든 안쪽 망루가 하나 무너졌을 때
          return ['north', 'mid', 'south'].some((ln) => !alive((v) => v.lane === ln && v.order === 1));
        }
        return !alive((v) => v.lane === s.lane && v.order < s.order);
      }
      if (s.kind === 'core') return !alive((v) => v.order === 2);
      return true;
    }

    isTargetable(t) { return t.alive && !this.isHidden(t) && (!this.isStructure(t) || this.isVulnerable(t)); }

    // 투명해진 영웅 (상대 팀에게 안 보이고, 노릴 수 없음)
    isHidden(u) { return u.kind === 'hero' && this.time < u.st.stealthUntil; }
    isTaunted(u) { return this.time < u.st.tauntUntil && u.st.tauntBy && u.st.tauntBy.alive; }

    // 가리킨 곳에서 가장 가까운 적 (r 안, 투명한 적 빼고). heroOnly: 영웅만
    nearestEnemy(u, x, y, r, heroOnly) {
      let best = null, bd = r;
      for (const e of this.units) {
        if (!e.alive || !this.hostile(u, e) || this.isStructure(e) || this.isHidden(e)) continue;
        if (heroOnly && e.kind !== 'hero') continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= bd) { bd = d; best = e; }
      }
      return best;
    }

    // 가장 많이 다친 가까운 아군 영웅 (나 포함)
    mostHurtAlly(u, r) {
      let best = u, bp = u.hp / u.maxHp;
      for (const a of this.alliesNear(u, r)) { const p = a.hp / a.maxHp; if (p < bp) { bp = p; best = a; } }
      return best;
    }

    heroesOf(team) { return this.heroes.filter((h) => h.team === team); }

    alliesNear(u, r) { return this.heroes.filter((h) => h.alive && h.team === u.team && dist(h, u) <= r); }

    enemyHeroesNear(u, r) { return this.heroes.filter((h) => h.alive && h.team !== u.team && !this.isHidden(h) && dist(h, u) <= r); }

    // 클릭한 곳에 있는 적 (영웅을 먼저)
    enemyAt(team, x, y) {
      let best = null, bestScore = Infinity;
      for (const v of this.units) {
        if (!v.alive || v.team === team || this.isHidden(v)) continue;
        const pad = v.kind === 'hero' ? 28 : v.kind === 'minion' ? 16 : v.kind === 'monster' ? 22 : 10;
        const lift = v.kind === 'hero' ? 24 : v.kind === 'minion' ? 12 : v.kind === 'monster' ? v.r * 0.6 : 10;
        const d = Math.min(Math.hypot(x - v.x, y - v.y), Math.hypot(x - v.x, y - (v.y - lift)));
        if (d > v.r + pad) continue;
        const score = d - (v.kind === 'hero' ? 30 : 0);
        if (score < bestScore) { bestScore = score; best = v; }
      }
      return best;
    }

    inRiver(x, y) { return Math.abs(x - this.map.river.x(y)) < this.map.river.halfWidth; }

    // ── 명령 (플레이어와 컴퓨터가 똑같이 씀) ───────────────
    commandMove(h, x, y) {
      if (!h.alive || this.isTaunted(h)) return [];
      h.target = null;
      this.cancelRecall(h);
      h.path = this.nav.findPath(h.x, h.y, x, y);
      return h.path;
    }

    commandAttack(h, t) {
      if (!h.alive || !t || !t.alive || !this.hostile(h, t) || this.isHidden(t) || this.isTaunted(h)) return;
      h.target = t;
      this.cancelRecall(h);
      h.repathAt = 0;
    }

    commandStop(h) { if (this.isTaunted(h)) return; h.path = []; h.target = null; }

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

    // 기술 쓰기. 결과: 'ok' | 'locked' | 'cooldown' | 'mana' | 'rooted' | 'stunned' | 'dead'
    // 쓸 수 있는지만 확인 (아무것도 바꾸지 않음)
    checkCast(h, key) {
      const s = h.def.skills[key];
      if (!s) return 'none';
      if (!h.alive) return 'dead';
      if (h.level < (s.minLevel || 1)) return 'locked';
      if (this.time < h.cd[key]) return 'cooldown';
      if (h.mp < s.mana) return 'mana';
      if (this.time < h.st.stunUntil) return 'stunned';
      if (h.knock) return 'busy';
      if (this.time < h.st.silenceUntil) return 'silenced';
      if (this.isTaunted(h)) return 'taunted';
      if (s.isDash && this.time < h.st.rootUntil) return 'rooted';
      if (h.dashState) return 'busy';
      return 'ok';
    }

    castSkill(h, key, tx, ty) {
      const ok = this.checkCast(h, key);
      if (ok !== 'ok') return ok;
      const s = h.def.skills[key];
      h.mp -= s.mana;
      h.cd[key] = this.time + s.cd * (1 - (h.cdr || 0));
      this.cancelRecall(h);
      if (Math.abs(tx - h.x) > 2) h.facing = tx < h.x ? -1 : 1;
      s.cast(this, h, tx, ty);
      this.emit('cast', { hero: h, key });
      return 'ok';
    }

    // ── 기술 도구 ──────────────────────────────────────
    skillshot(o) {
      const p = Object.assign({ id: this.projId++, kind: 'line', traveled: 0, hit: new Set() }, o);
      p.scale = o.scale || 1;
      p.sprite = this.scene.add.image(p.x, p.y, o.tex).setDepth(30).setRotation(Math.atan2(o.dy, o.dx)).setScale(p.scale);
      this.scene.mainOnly(p.sprite);
      this.projectiles.push(p);
    }

    homing(src, target, dmg, tex, speed) {
      const y0 = src.kind === 'tower' ? src.y - 52 : src.kind === 'hero' ? src.y - 26 : src.y - 14;
      const p = { id: this.projId++, kind: 'homing', src, target, dmg, x: src.x, y: y0, speed, tex };
      p.sprite = this.scene.add.image(p.x, p.y, tex).setDepth(30);
      this.scene.mainOnly(p.sprite);
      this.projectiles.push(p);
    }

    area(o) {
      const a = Object.assign({ id: this.projId++, start: this.time, at: this.time + o.delay }, o);
      a.gfx = this.scene.add.graphics().setDepth(2);
      this.scene.mainOnly(a.gfx);
      this.areas.push(a);
    }

    dash(u, tx, ty, o) {
      const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy) || 1;
      const len = Math.min(d, o.maxDist);
      u.dashState = { tx: u.x + (dx / d) * len, ty: u.y + (dy / d) * len, speed: o.speed, onPass: o.onPass, hit: new Set() };
      u.path = [];
    }

    ring(x, y, r, color) { this.scene.fx('burst', x, y, r, color, true); }

    // 오래 남는 장판: dur 초 동안 every 초마다 안의 적에게 onTick(적), 아군 영웅에게 onAlly(아군)
    //   pick: 'nearest' → 가장 가까운 적 한 명만 (매·포탑처럼)
    //   trap: true → 적이 처음 밟는 순간 onTrigger(밟은 적들) 하고 사라짐 (armAt 이후)
    zone(o) {
      const a = Object.assign({ id: this.projId++, zone: true, start: this.time, at: this.time, until: this.time + o.dur,
        nextTick: this.time + (o.firstTick !== undefined ? o.firstTick : 0), armAt: this.time + (o.arm || 0) }, o);
      a.gfx = this.scene.add.graphics().setDepth(2);
      this.scene.mainOnly(a.gfx);
      this.areas.push(a);
      return a;
    }

    // 밀치기·끌어당기기: t 를 (x, y) 에서 멀리(dist>0) 또는 가까이(dist<0) 옮김. 망루·큰 괴수는 안 밀림
    push(t, x, y, d, speed) {
      if (!t.alive || this.isStructure(t) || t.big) return;
      const dx = t.x - x, dy = t.y - y, len = Math.hypot(dx, dy) || 1;
      let go = d;
      if (d < 0) go = -Math.max(0, len - Math.abs(d)); // 끌어당기기: (x, y) 에서 |d| 떨어진 곳까지
      this.cancelRecall(t);
      t.dashState = null;
      t.knock = { tx: t.x + (dx / len) * go, ty: t.y + (dy / len) * go, speed: speed || 1400 };
    }

    // 방향으로 밀기 (돌진하면서 앞으로 밀어낼 때)
    pushDir(t, dx, dy, d, speed) {
      if (!t.alive || this.isStructure(t) || t.big) return;
      const len = Math.hypot(dx, dy) || 1;
      this.cancelRecall(t);
      t.dashState = null;
      t.knock = { tx: t.x + (dx / len) * d, ty: t.y + (dy / len) * d, speed: speed || 1400 };
    }

    updateKnock(u, dt) {
      const k = u.knock;
      const dx = k.tx - u.x, dy = k.ty - u.y, d = Math.hypot(dx, dy), step = k.speed * dt;
      let nx, ny, done = false;
      if (d <= step) { nx = k.tx; ny = k.ty; done = true; } else { nx = u.x + (dx / d) * step; ny = u.y + (dy / d) * step; }
      if (u.kind !== 'minion' && this.nav.isBlocked(nx, ny)) done = true;
      else { u.x = nx; u.y = ny; }
      if (done) { u.knock = null; this.collideSolids(u); u.repathAt = 0; if (u.kind === 'hero') u.path = []; }
    }

    applyStatus(t, o) {
      const s = t.st, now = this.time;
      const tough = t.big ? 0.4 : 1; // 큰 괴수는 군중 제어가 짧게 걸림
      if (o.root) { s.rootUntil = Math.max(s.rootUntil, now + o.root * tough); this.cancelRecall(t); }
      if (o.stun) { s.stunUntil = Math.max(s.stunUntil, now + o.stun * tough); this.cancelRecall(t); if (t.dashState) t.dashState = null; }
      if (o.slow) { s.slow = o.slow; s.slowUntil = now + o.slowDur; }
      if (o.shield) { s.shield = o.shield; s.shieldUntil = now + o.shieldDur; }
      if (o.haste) { s.haste = o.haste; s.hasteUntil = now + o.hasteDur; }
      if (o.silence) s.silenceUntil = Math.max(s.silenceUntil, now + o.silence * tough);
      if (o.stealth) { s.stealthUntil = now + o.stealth; this.emit('stealth', { hero: t }); }
      if (o.taunt && o.by) {
        s.tauntUntil = now + o.taunt * tough; s.tauntBy = o.by; this.cancelRecall(t);
        if (t.kind === 'hero') { t.target = o.by; t.repathAt = 0; }
        else if (t.kind === 'minion') { t.force = o.by; t.forceUntil = s.tauntUntil; }
        else if (t.kind === 'monster') t.target = o.by;
      }
    }

    // 떠오르는 글자: 관련된 사람 영웅(units 중 human)에게만 보입니다. redFor 영웅에게는 빨간색.
    say(x, y, text, color, size, units, redFor) {
      const ids = units.filter((u) => u && u.human).map((u) => u.id);
      if (ids.length) this.scene.fx('text', x, y, text, color, size, ids, redFor ? redFor.id : 0);
    }

    heal(src, dst, amount) {
      if (!dst.alive) return;
      const before = dst.hp;
      dst.hp = Math.min(dst.maxHp, dst.hp + amount);
      const got = dst.hp - before;
      if (src && src.kind === 'hero') src.healDone += got;
      if (got >= 1) this.say(dst.x, dst.y - 92, `+${Math.round(got)}`, '#3f8a2e', 22, [dst, src]);
    }

    // ── 피해와 쓰러짐 ──────────────────────────────────
    damage(src, dst, amount, opts) {
      if (!dst.alive || this.over) return 0;
      if (src && !this.hostile(src, dst)) return 0;
      if (this.isStructure(dst) && !this.isVulnerable(dst)) {
        if (!dst.protMsgAt || this.time - dst.protMsgAt > 1.2) {
          dst.protMsgAt = this.time;
          if (src) this.say(dst.x, dst.y - 70, '보호됨 · 앞 망루부터', '#6b5b45', 22, [src]);
        }
        return 0;
      }
      let a = amount;
      const skill = opts && opts.skill;
      if (src && src.kind === 'hero') {
        if (skill) a *= 1 + (src.sp || 0);
        if (!src.human && (this.aiWeakAll || src.team === 'dusk')) a *= this.aiMult;
      }
      a *= 100 / (100 + Math.max(0, dst.armor || 0));
      const s = dst.st;
      if (s.shield > 0 && this.time < s.shieldUntil) {
        const absorbed = Math.min(s.shield, a);
        s.shield -= absorbed;
        a -= absorbed;
      }
      dst.hp -= a;
      if (dst.kind === 'hero') {
        dst.dmgTaken += a;
        if (src && src.kind === 'hero') src.dmgHero += a; // 기록: 영웅에게 준 피해
      }
      dst.flashUntil = this.time + 0.09;
      dst.lastHitAt = this.time;
      if (dst.kind === 'hero') this.cancelRecall(dst);
      if (src && src.kind === 'hero') {
        if (src.st.stealthUntil > this.time) src.st.stealthUntil = 0; // 공격하면 투명이 풀림
        if (dst.kind === 'hero') dst.attackers[src.id] = this.time;
        if (dst.kind === 'monster' && (!dst.target || !dst.target.alive)) dst.target = src;
        if (!skill && src.lifesteal > 0) this.heal(src, src, a * src.lifesteal);
      }
      if ((src && src.human) || dst.human) {
        this.say(dst.x + (Math.random() - 0.5) * 20, dst.y - (dst.kind === 'hero' ? 80 : 46), String(Math.round(a)), skill ? '#2f6fa8' : '#3a2717', skill ? 26 : 21, [src, dst], dst);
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
        this.recalc(h);
        this.emit('levelup', { hero: h });
      }
    }

    giveGold(h, n, x, y) {
      h.gold += n;
      h.goldEarned += n;
      if (n >= 10) this.say(x == null ? h.x : x, (y == null ? h.y : y) - 60, `+${Math.round(n)}금`, '#a07a12', 20, [h]);
    }

    kill(dst, src) {
      dst.alive = false;
      dst.hp = 0;
      dst.target = null;
      const enemyTeam = other(dst.team);
      if (dst.kind === 'minion') {
        // 가까이 있던 적 영웅들이 경험치를 나눔 (여럿이면 조금 덜 받음)
        const near = this.heroes.filter((h) => h.alive && h.team === enemyTeam && dist(h, dst) < 1000);
        const each = near.length ? (dst.xp * (1 + 0.3 * (near.length - 1))) / near.length : 0;
        near.forEach((h) => this.gainXp(h, each));
        if (src && src.kind === 'hero') { src.cs++; this.giveGold(src, dst.gold, dst.x, dst.y); }
        this.scene.tweens.add({ targets: dst.sprite, alpha: 0, y: dst.sprite.y - 8, duration: 450, onComplete: () => dst.sprite.destroy() });
      } else if (dst.kind === 'hero') {
        this.heroDied(dst, src);
      } else if (dst.kind === 'tower') {
        dst.sprite.setTexture('tower-rubble');
        this.towersDown[dst.team]++;
        this.heroesOf(enemyTeam).forEach((h) => {
          this.giveGold(h, U.tower.gold);
          if (h.alive && dist(h, dst) < 1200) this.gainXp(h, 120);
        });
        this.emit('towerdown', { tower: dst, killer: src });
      } else if (dst.kind === 'core') {
        dst.sprite.setTexture('core-rubble');
        this.over = { winner: enemyTeam, time: this.time, core: dst };
        this.emit('gameover', this.over);
      } else if (dst.kind === 'monster') {
        this.monsterDied(dst, src);
      }
    }

    heroDied(dst, src) {
      const enemyTeam = other(dst.team);
      dst.deaths++;
      dst.respawnAt = this.time + 5 + 2 * dst.level;
      dst.path = []; dst.channel = null; dst.dashState = null;
      this.kills[enemyTeam]++;
      // 마지막으로 때린 적 영웅이 처치, 10초 안에 때렸거나 가까이 있던 적 영웅은 도움
      let killer = src && src.kind === 'hero' ? src : null;
      if (!killer) {
        let last = 0;
        for (const h of this.heroes) {
          const t = dst.attackers[h.id];
          if (h.team === enemyTeam && t && this.time - t < 10 && t > last) { last = t; killer = h; }
        }
      }
      const helpers = this.heroes.filter((h) => h.team === enemyTeam && h !== killer && h.alive &&
        ((dst.attackers[h.id] && this.time - dst.attackers[h.id] < 10) || dist(h, dst) < 900));
      if (killer) { killer.heroKills++; this.giveGold(killer, 300, dst.x, dst.y); this.gainXp(killer, 100 + 25 * dst.level); }
      helpers.forEach((h) => { h.assists++; this.giveGold(h, 100); this.gainXp(h, 50 + 15 * dst.level); });
      if (!killer && !helpers.length) this.heroesOf(enemyTeam).forEach((h) => this.gainXp(h, 60));
      dst.attackers = {};
      this.scene.tweens.add({ targets: dst.sprite, alpha: 0, duration: 500 });
      dst.shadow.setVisible(false);
      this.emit('herokill', { victim: dst, killer, helpers });
    }

    monsterDied(m, src) {
      const d = m.def;
      this.monsterRespawn[m.spot] = this.time + d.respawn;
      this.scene.tweens.add({ targets: m.sprite, alpha: 0, duration: 600, onComplete: () => m.sprite.destroy() });
      const hero = src && src.kind === 'hero' ? src : null;
      if (!hero) { this.emit('monster', { monster: m, state: 'dead' }); return; }
      if (d.team) {
        // 큰 괴수: 잡은 팀 전원에게 보상
        this.heroesOf(hero.team).forEach((h) => { this.giveGold(h, d.gold); this.gainXp(h, d.xp); });
        if (m.type === 'turtle') {
          this.heroesOf(hero.team).forEach((h) => this.addBuff(h, 'turtle', 90, { adPct: 0.2, sp: 0.2, regen: 6 }, '거북의 힘'));
        } else {
          this.golemBuff[hero.team] = this.time + 120;
          this.units.forEach((v) => {
            if (v.kind === 'minion' && v.alive && v.team === hero.team && !v.empowered) {
              v.empowered = true; v.maxHp *= 1.6; v.hp *= 1.6; v.ad *= 1.5; v.sprite.setScale(1.25);
            }
          });
        }
      } else {
        this.giveGold(hero, d.gold, m.x, m.y);
        this.gainXp(hero, d.xp);
      }
      this.emit('monster', { monster: m, state: 'dead', killer: hero });
    }

    respawn(h) {
      const sp = this.map.spawn[h.team].heroes[h.slot];
      h.alive = true;
      h.hp = h.maxHp; h.mp = h.maxMp;
      h.x = sp.x; h.y = sp.y;
      h.path = []; h.target = null;
      h.st.rootUntil = 0; h.st.stunUntil = 0; h.st.slowUntil = 0; h.st.shield = 0;
      h.st.silenceUntil = 0; h.st.stealthUntil = 0; h.st.tauntUntil = 0; h.knock = null;
      h.sprite.setAlpha(1);
      h.shadow.setVisible(true);
      this.emit('respawn', { hero: h });
    }

    // ── 매 순간 ────────────────────────────────────────
    update(dt) {
      if (!this.started || this.over) return;
      this.time += dt;
      this.spawnWaves();
      this.spawnMonsters();
      for (const u of this.units) {
        if (u.kind === 'hero') this.updateHero(u, dt);
        else if (!u.alive) continue;
        else if (u.knock) this.updateKnock(u, dt);
        else if (u.kind === 'minion') this.updateMinion(u, dt);
        else if (u.kind === 'tower') this.updateTower(u);
        else if (u.kind === 'monster') this.updateMonster(u, dt);
        if (this.over) return;
      }
      this.separate();
      this.updateProjectiles(dt);
      this.updateAreas();
      this.units = this.units.filter((u) => u.alive || (u.kind !== 'minion' && u.kind !== 'monster'));
    }

    spawnWaves() {
      if (this.time >= this.nextWave) {
        this.waveNo++;
        this.nextWave += U.WAVE_EVERY;
        ['dawn', 'dusk'].forEach((team) => {
          ['north', 'mid', 'south'].forEach((lane) => {
            ['melee', 'melee', 'melee', 'ranged', 'ranged'].forEach((type, i) => {
              this.spawnQueue.push({ at: this.time + i * 0.7, team, type, lane });
            });
          });
        });
        this.emit('wave', { no: this.waveNo });
      }
      this.spawnQueue.sort((a, b) => a.at - b.at);
      while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
        const q = this.spawnQueue.shift();
        this.spawnMinion(q.team, q.type, q.lane);
      }
    }

    spawnMonsters() {
      for (const spot of this.map.monsterSpots) {
        const at = this.monsterRespawn[spot.id];
        if (at !== null && this.time >= at) {
          this.monsterRespawn[spot.id] = null;
          this.spawnMonster(spot);
        }
      }
    }

    speedOf(u) {
      const s = u.st, now = this.time;
      let v = u.speed;
      if (now < s.slowUntil) v *= 1 - s.slow;
      if (now < s.hasteUntil) v *= 1 + s.haste;
      if (this.inRiver(u.x, u.y)) v *= 0.7;
      return v;
    }

    canAct(u) { return this.time >= u.st.stunUntil; }

    updateHero(h, dt) {
      if (!h.alive) {
        if (this.time >= h.respawnAt) this.respawn(h);
        h.gold += U.GOLD_PER_SEC * dt;
        return;
      }
      this.recalc(h);
      h.gold += U.GOLD_PER_SEC * dt;
      const base = this.map.bases[h.team];
      const regen = dist(h, base) < 260 ? 0.12 : 0; // 내 기지 광장에서는 빨리 회복
      h.hp = Math.min(h.maxHp, h.hp + (h.hpRegen + h.maxHp * regen) * dt);
      h.mp = Math.min(h.maxMp, h.mp + (h.mpRegen + h.maxMp * regen) * dt);
      if (this.time > h.st.shieldUntil) h.st.shield = 0;
      h.moving = false;

      if (h.knock) { this.updateKnock(h, dt); return; }
      if (h.dashState) { this.updateDash(h, dt); return; }
      if (!this.canAct(h)) return;
      if (this.isTaunted(h)) { h.channel = null; h.target = h.st.tauntBy; }
      if (h.channel) {
        if (this.time >= h.channel.until) {
          const sp = this.map.spawn[h.team].heroes[h.slot];
          h.x = sp.x; h.y = sp.y;
          h.channel = null;
          this.emit('recall', { hero: h, state: 'done' });
        }
        return;
      }

      let t = h.target;
      if (t && (!t.alive || !this.hostile(h, t) || this.isHidden(t))) { h.target = null; t = null; }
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
      this.collideSolids(u);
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
          if (!e.alive || !this.hostile(u, e) || this.isStructure(e) || ds.hit.has(e.id)) continue;
          if (dist(u, e) <= u.r + e.r + 14) { ds.hit.add(e.id); ds.onPass(e); }
        }
      }
      if (done) { u.dashState = null; this.collideSolids(u); u.repathAt = 0; }
    }

    // 살아 있는 망루·심장석·큰 괴수와 겹치면 밖으로 밀어냄
    collideSolids(u) {
      for (const s of this.units) {
        if (!s.alive || s === u || !(this.isStructure(s) || s.big)) continue;
        const dx = u.x - s.x, dy = u.y - s.y, d = Math.hypot(dx, dy), min = s.r + u.r;
        if (d < min) {
          const k = d > 0.01 ? min / d : 1;
          const nx = s.x + (d > 0.01 ? dx * k : min), ny = s.y + (d > 0.01 ? dy * k : 0);
          if (u.kind === 'minion' || !this.nav.isBlocked(nx, ny)) { u.x = nx; u.y = ny; }
        }
      }
    }

    tryAttack(u, t) {
      if (this.time < u.atkReady || !this.canAct(u)) return;
      u.atkReady = this.time + 1 / u.as;
      if (Math.abs(t.x - u.x) > 2) u.facing = t.x < u.x ? -1 : 1;
      if (u.ranged) {
        this.homing(u, t, u.ad, u.projTex, u.projSpeed);
      } else {
        this.damage(u, t, u.ad);
        if (u.kind === 'hero' || u.kind === 'monster') this.scene.fx('slash', u.id, t.id);
      }
      u.lastAttackAt = this.time;
    }

    // ── 병사 ───────────────────────────────────────────
    minionPickTarget(m) {
      let best = null, bestD = Infinity, bestGroup = 9;
      for (const v of this.units) {
        if (!v.alive || !this.hostile(m, v) || !this.isTargetable(v)) continue;
        const d = dist(m, v);
        if (d > m.aggro + v.r) continue;
        // 길에서 멀리 떨어진 영웅은 쫓아가지 않음
        if (v.kind === 'hero' && this.map.laneProject(m.lane, v.x, v.y).d > 230) continue;
        const group = v.kind === 'minion' ? 0 : this.isStructure(v) ? 1 : 2;
        if (group < bestGroup || (group === bestGroup && d < bestD)) { best = v; bestD = d; bestGroup = group; }
      }
      return best;
    }

    updateMinion(m, dt) {
      m.moving = false;
      if (!this.canAct(m)) return;
      const t0 = m.target;
      const stillGood = t0 && t0.alive && dist(m, t0) <= m.aggro * 1.6 + t0.r && this.isTargetable(t0);
      if (!stillGood || this.time >= m.retargetAt) {
        m.target = this.minionPickTarget(m);
        m.retargetAt = this.time + 0.3;
      }
      if (m.force && this.time < m.forceUntil && m.force.alive && !this.isHidden(m.force) && dist(m, m.force) < 700) m.target = m.force;
      const t = m.target;
      if (t) {
        if (edge(m, t) <= m.range) this.tryAttack(m, t);
        else this.steer(m, t.x, t.y, dt);
      } else {
        // 길을 따라 앞으로
        const lane = this.map.laneByKey[m.lane];
        const here = this.map.laneProject(m.lane, m.x, m.y);
        const s = here.s + m.dir * 90;
        if ((m.dir > 0 && s >= lane.length - 60) || (m.dir < 0 && s <= 60)) {
          const core = this.map.bases[other(m.team)];
          this.steer(m, core.x, core.y, dt);
        } else {
          const p = this.map.lanePoint(m.lane, s);
          this.steer(m, p.x + m.laneOffset * 0.3, p.y + m.laneOffset * 0.3, dt);
        }
      }
    }

    steer(m, tx, ty, dt) {
      if (this.time < m.st.rootUntil) return;
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      if (d < 1) return;
      const step = Math.min(d, this.speedOf(m) * dt);
      m.x += (dx / d) * step;
      m.y += (dy / d) * step;
      // 자기 길에서 너무 멀어지지 않게
      const p = this.map.laneProject(m.lane, m.x, m.y);
      if (p.d > 110) { m.x = p.x + ((m.x - p.x) * 110) / p.d; m.y = p.y + ((m.y - p.y) * 110) / p.d; }
      if (Math.abs(dx) > 2) m.facing = dx < 0 ? -1 : 1;
      m.moving = true;
      this.collideSolids(m);
    }

    // 병사·영웅·숲 짐승이 너무 겹치지 않게 살짝 밀어냄
    separate() {
      const movers = this.units.filter((u) => u.alive && (u.kind === 'minion' || u.kind === 'hero' || (u.kind === 'monster' && !u.big)));
      for (let i = 0; i < movers.length; i++) {
        for (let j = i + 1; j < movers.length; j++) {
          const a = movers[i], b = movers[j];
          if (a.kind === 'hero' && b.kind === 'hero') continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          if (Math.abs(dx) > 60 || Math.abs(dy) > 60) continue;
          const d = Math.hypot(dx, dy), min = (a.r + b.r) * 0.85;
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
      const inRange = (v) => v && v.alive && v.team !== s.team && v.team !== 'neutral' && (v.kind === 'hero' || v.kind === 'minion') && !this.isHidden(v) && dist(s, v) <= s.range;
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

    // ── 중립 괴수 ──────────────────────────────────────
    updateMonster(m, dt) {
      m.moving = false;
      const d = m.def;
      const home = m.home;
      if (m.returning) {
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
        if (this.moveFree(m, home.x, home.y, dt * 1.6) < 8) { m.returning = false; m.hp = m.maxHp; }
        return;
      }
      if (!this.canAct(m)) return;
      let t = m.target;
      if (t && (!t.alive || this.isHidden(t) || dist(t, home) > d.leash + 220)) { m.target = t = null; }
      if (!t) {
        if (dist(m, home) > 10) m.returning = true;
        else if (this.time - (m.lastHitAt || 0) > 3) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.1 * dt);
        return;
      }
      if (dist(m, home) > d.leash) { m.target = null; m.returning = true; return; }
      if (edge(m, t) <= m.range) this.tryAttack(m, t);
      else this.moveFree(m, t.x, t.y, dt);
    }

    // 벽을 살피며 곧장 이동 (괴수용). 남은 거리를 돌려줌
    moveFree(m, tx, ty, dt) {
      if (this.time < m.st.rootUntil) return Math.hypot(tx - m.x, ty - m.y);
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      if (d < 1) return 0;
      const step = Math.min(d, this.speedOf(m) * dt);
      const nx = m.x + (dx / d) * step, ny = m.y + (dy / d) * step;
      if (!this.nav.isBlocked(nx, ny) || m.big) { m.x = nx; m.y = ny; }
      else if (!this.nav.isBlocked(nx, m.y)) m.x = nx;
      else if (!this.nav.isBlocked(m.x, ny)) m.y = ny;
      if (Math.abs(dx) > 2) m.facing = dx < 0 ? -1 : 1;
      m.moving = true;
      return d - step;
    }

    // ── 날아가는 것들 ───────────────────────────────────
    updateProjectiles(dt) {
      for (const p of this.projectiles) {
        if (p.done) continue;
        if (p.kind === 'homing') {
          const t = p.target;
          if (!t.alive) { p.done = true; continue; }
          const ty = t.kind === 'hero' ? t.y - 24 : t.kind === 'minion' ? t.y - 12 : t.kind === 'monster' ? t.y - t.r * 0.5 : t.y - 10;
          const dx = t.x - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), step = p.speed * dt;
          if (d <= step + 4) {
            const dealt = this.damage(p.src, t, p.dmg);
            if (p.src.kind === 'hero' && p.src.lifesteal > 0 && dealt > 0 && p.src.alive) { /* 흡혈은 damage 안에서 처리 */ }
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
            if (!e.alive || !this.hostile(p.owner, e) || this.isStructure(e) || p.hit.has(e.id)) continue;
            const ey = e.kind === 'hero' ? e.y - 16 : e.kind === 'monster' ? e.y - e.r * 0.4 : e.y - 8;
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
        if (a.zone) { this.updateZone(a); continue; }
        const g = a.gfx;
        const k = Math.min(1, (this.time - a.start) / Math.max(0.01, a.at - a.start));
        g.clear();
        g.lineStyle(3, a.color, 0.85);
        g.strokeCircle(a.x, a.y, a.r);
        g.fillStyle(a.color, 0.12 + 0.18 * k);
        g.fillCircle(a.x, a.y, a.r * k);
        if (this.time >= a.at) {
          for (const e of this.units) {
            if (!e.alive) continue;
            if (this.hostile(a.owner, e) && !this.isStructure(e)) { if (dist(a, e) <= a.r + e.r * 0.5) a.onHit(e); }
            else if (a.onAlly && e.kind === 'hero' && e.team === a.owner.team && dist(a, e) <= a.r + e.r) a.onAlly(e);
          }
          this.scene.fx('burst', a.x, a.y, a.r, a.color);
          g.destroy();
          a.done = true;
        }
      }
      this.areas = this.areas.filter((a) => !a.done);
    }

    updateZone(a) {
      const g = a.gfx, now = this.time;
      if (a.follow) { if (!a.follow.alive) a.until = now; else { a.x = a.follow.x; a.y = a.follow.y; } }
      const left = Math.max(0, (a.until - now) / Math.max(0.01, a.dur));
      g.clear();
      g.lineStyle(3, a.color, now < a.armAt ? 0.35 : 0.8);
      g.strokeCircle(a.x, a.y, a.r);
      g.fillStyle(a.color, a.trap ? 0.1 : 0.1 + 0.12 * left);
      g.fillCircle(a.x, a.y, a.r);
      const pulse = 0.55 + 0.45 * Math.sin(now * 6);
      g.lineStyle(2, a.color, 0.5 * pulse);
      g.strokeCircle(a.x, a.y, a.r * (a.trap ? 0.5 : 0.7));
      if (now >= a.nextTick && now >= a.armAt) {
        a.nextTick = now + (a.every || 0.5);
        const inside = this.units.filter((e) => e.alive && this.hostile(a.owner, e) && !this.isStructure(e) && dist(a, e) <= a.r + e.r * 0.5);
        if (a.trap) {
          const heroesIn = inside.filter((e) => e.kind === 'hero' || e.kind === 'monster');
          if (heroesIn.length || inside.length >= 2) { a.onTrigger(inside); a.until = now; }
        } else if (a.pick === 'nearest') {
          const vis = inside.filter((e) => !this.isHidden(e));
          vis.sort((p, q) => (q.kind === 'hero') - (p.kind === 'hero') || dist(a, p) - dist(a, q));
          if (vis[0]) { a.onTick(vis[0]); this.scene.fx('burst', vis[0].x, vis[0].y - 20, 40, a.color, true); }
        } else {
          if (a.onTick) inside.forEach((e) => a.onTick(e));
          if (a.onAlly) for (const h of this.heroes) if (h.alive && h.team === a.owner.team && dist(a, h) <= a.r + h.r) a.onAlly(h);
        }
      }
      if (now >= a.until) { g.destroy(); a.done = true; }
    }

    // ── 그림 맞추기 (계산된 위치로 그림을 옮김) ──────────────
    render() {
      const now = this.time;
      for (const u of this.units) {
        const sp = u.sprite;
        if (!sp || !sp.active || !u.alive || this.isStructure(u)) continue;
        u.walkT = u.moving ? (u.walkT || 0) + 0.25 : 0;
        const bob = u.moving ? Math.abs(Math.sin(u.walkT)) * (u.kind === 'hero' ? 4 : 2.5) : 0;
        sp.setPosition(u.x, u.y - bob);
        sp.setDepth(10 + u.y / 2000);
        sp.setFlipX(u.kind === 'monster' ? u.facing > 0 : u.facing < 0);
        sp.setRotation(u.moving ? Math.sin(u.walkT) * 0.06 : now < u.st.stunUntil ? Math.sin(now * 20) * 0.08 : 0);
        if (u.shadow) u.shadow.setPosition(u.x, u.y + 2);
      }
      for (const u of this.units) {
        const sp = u.sprite;
        if (!sp || !sp.active) continue;
        if (u.kind === 'hero' && u.alive) { // 투명: 우리 팀에게는 흐리게, 상대 팀에게는 안 보임
          const hid = this.isHidden(u);
          const want = hid ? (u.team === this.scene.myTeam ? 0.4 : 0) : 1;
          if (u._alpha !== want) { u._alpha = want; sp.setAlpha(want); if (u.shadow) u.shadow.setVisible(want > 0); }
        } else if (u.kind === 'hero') u._alpha = undefined;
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
  IR.otherTeam = other;
})(window.IR);
