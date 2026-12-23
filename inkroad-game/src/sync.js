// 잉크로드 - 화면 상태 주고받기 (4단계)
// 방장: 전투 세계(World)의 지금 모습을 "사진(snapshot)"처럼 작게 묶어 1초에 15번 보냄
// 친구: 받은 사진대로 자기 화면의 세계를 맞춤 (친구 컴퓨터는 전투를 직접 계산하지 않음)
//
// 사진에 들어가는 것
//   u  : 지난번과 달라진 물체만 [번호, x, y, 체력, 최대 체력, 표시, 방향]  (보내는 양을 줄이려고)
//   rm : 사라진 병사·괴수의 번호
//   nu : 새로 생긴 병사·괴수의 정보 (처음 한 번만)
//   h  : 영웅의 레벨·마나·금화·아이템·재사용 시간 등
//   st : 묶임·기절·느려짐·보호막 같은 상태
//   p, a : 날아가는 것, 범위 기술 표시
//   fx, ev : 떠오르는 글자·효과, 알림(레벨 업, 처치 등)
window.IR = window.IR || {};

(function (IR) {
  // 자주 바뀌는 것(매번 보냄)과 가끔 바뀌는 것(4번에 1번 보냄)
  const HERO_FAST = ['level', 'xp', 'mp', 'maxMp', 'gold', 'mask', 'respawnAt'];
  const HERO_SLOW = ['heroKills', 'deaths', 'assists', 'cs', 'dmgHero', 'healDone', 'goldEarned',
    'ad', 'as', 'armor', 'sp', 'cdr', 'speed', 'range', 'lifesteal', 'hpRegen', 'mpRegen'];
  const r1 = (v) => Math.round(v * 10) / 10;

  // ── 방장 쪽 ───────────────────────────────────────
  class HostSync {
    constructor(world) {
      this.w = world;
      this.sent = new Set();
      this.last = new Map(); // 번호 → 지난번에 보낸 내용
      this.count = 0;
      this.fx = [];
      this.ev = [];
    }

    // 알림 한 개를 보낼 수 있는 모양으로 (물체는 번호로 바꿈)
    pushEvent(name, data) {
      const pack = (v) => {
        if (v && typeof v === 'object') {
          if (v.id && v.kind) return { __u: v.id };
          if (Array.isArray(v)) return v.map(pack);
          const o = {};
          for (const k in v) o[k] = pack(v[k]);
          return o;
        }
        return v;
      };
      this.ev.push([name, pack(data)]);
    }

    pushFx(args) { this.fx.push(args); }

    snapshot() {
      const w = this.w, now = w.time;
      const u = [], nu = [], st = [], h = [], rm = [];
      const slow = this.count++ % 4 === 0;
      const here = new Set();
      for (const v of w.units) {
        here.add(v.id);
        if (!this.sent.has(v.id)) {
          this.sent.add(v.id);
          if (v.kind === 'minion' || v.kind === 'monster') {
            nu.push({ id: v.id, kind: v.kind, type: v.type, team: v.team, tex: v.tex, r: v.r, lane: v.lane, spot: v.spot,
              x: Math.round(v.x), y: Math.round(v.y), maxHp: Math.round(v.maxHp), hp: Math.round(v.hp), ranged: v.ranged });
          }
        }
        const flags = (v.alive ? 1 : 0) | (v.moving ? 2 : 0) | (now < v.flashUntil ? 4 : 0) | (v.empowered ? 8 : 0);
        const e = [v.id, Math.round(v.x), Math.round(v.y), Math.ceil(v.hp), Math.round(v.maxHp), flags, v.facing < 0 ? -1 : 1];
        const key = e.join(',');
        if (this.last.get(v.id) !== key) { this.last.set(v.id, key); u.push(e); }
        const s = v.st;
        if (now < s.rootUntil || now < s.stunUntil || now < s.slowUntil || (s.shield > 0 && now < s.shieldUntil) || now < s.hasteUntil
          || now < s.silenceUntil || now < s.stealthUntil || now < s.tauntUntil) {
          st.push([v.id, r1(s.rootUntil), r1(s.stunUntil), r1(s.slowUntil), s.slow, Math.round(s.shield), r1(s.shieldUntil), r1(s.hasteUntil), s.haste,
            r1(s.silenceUntil), r1(s.stealthUntil), r1(s.tauntUntil)]);
        }
      }
      for (const id of this.last.keys()) if (!here.has(id)) { rm.push(id); this.last.delete(id); }
      for (const v of w.heroes) {
        const o = { id: v.id };
        for (const k of HERO_FAST) o[k] = typeof v[k] === 'number' ? r1(v[k]) : v[k];
        if (slow) {
          for (const k of HERO_SLOW) o[k] = typeof v[k] === 'number' ? r1(v[k]) : v[k];
          o.buffs = {};
          for (const k in v.buffs) o.buffs[k] = { until: r1(v.buffs[k].until), label: v.buffs[k].label };
        }
        o.items = v.items;
        o.cd = [r1(v.cd.Q), r1(v.cd.W), r1(v.cd.E), r1(v.cd.R)];
        o.ch = v.channel ? [r1(v.channel.start), r1(v.channel.until)] : null;
        o.tg = v.target && v.target.alive ? v.target.id : 0;
        if (v.human) o.path = v.path.map((q) => [Math.round(q.x), Math.round(q.y)]);
        h.push(o);
      }
      const p = w.projectiles.filter((q) => !q.done).map((q) => [q.id, Math.round(q.x), Math.round(q.y), r1(q.sprite.rotation), q.tex, q.scale || 1]);
      const a = w.areas.filter((q) => !q.done).map((q) => [q.id, Math.round(q.x), Math.round(q.y), q.r, q.color,
        q.zone ? (q.trap ? -2 : -1) : r1(Math.min(1, (now - q.start) / Math.max(0.01, q.at - q.start)))]);
      const snap = {
        t: 'snap', time: r1(now), kills: w.kills, towersDown: w.towersDown, mr: w.monsterRespawn, wave: w.waveNo,
        u, rm, nu, st, h, p, a, fx: this.fx, ev: this.ev,
      };
      this.fx = [];
      this.ev = [];
      return snap;
    }
  }

  // ── 친구 쪽 ───────────────────────────────────────
  class GuestSync {
    constructor(world, scene) {
      this.w = world;
      this.scene = scene;
      this.byId = new Map();
      world.units.forEach((v) => this.byId.set(v.id, v));
      this.projs = new Map();
      this.areas = new Map();
    }

    unpack(v) {
      if (v && typeof v === 'object') {
        if (v.__u) return this.byId.get(v.__u) || null;
        if (Array.isArray(v)) return v.map((x) => this.unpack(x));
        const o = {};
        for (const k in v) o[k] = this.unpack(v[k]);
        return o;
      }
      return v;
    }

    create(spec) {
      const w = this.w;
      let o;
      if (spec.kind === 'monster') {
        const d = IR.MONSTERS[spec.type];
        o = { kind: 'monster', type: spec.type, def: d, name: d.name, team: 'neutral', spot: spec.spot, tex: d.tex, big: !!d.team, facing: -1 };
      } else {
        o = { kind: 'minion', type: spec.type, team: spec.team, lane: spec.lane, tex: spec.tex, ranged: spec.ranged, facing: spec.team === 'dawn' ? 1 : -1 };
      }
      Object.assign(o, { x: spec.x, y: spec.y, r: spec.r, hp: spec.hp, maxHp: spec.maxHp });
      const v = w.makeUnit(o);
      v.id = spec.id;
      this.byId.set(v.id, v);
      return v;
    }

    apply(s) {
      const w = this.w, now = s.time;
      w.time = now;
      w.kills = s.kills;
      w.towersDown = s.towersDown;
      w.monsterRespawn = s.mr;
      w.waveNo = s.wave;
      for (const spec of s.nu) if (!this.byId.has(spec.id)) this.create(spec);
      for (const [id, x, y, hp, maxHp, flags, facing] of s.u) {
        const v = this.byId.get(id);
        if (!v) continue;
        const alive = !!(flags & 1);
        if (v.tx === undefined) { v.x = x; v.y = y; }
        v.tx = x; v.ty = y;
        v.hp = hp; v.maxHp = maxHp;
        v.moving = !!(flags & 2);
        if (flags & 4) v.flashUntil = now + 0.09;
        if ((flags & 8) && !v.empowered) { v.empowered = true; v.sprite.setScale(1.25); }
        v.facing = facing;
        if (alive !== v.alive) this.aliveChanged(v, alive);
      }
      // 사라진 병사·괴수
      for (const id of s.rm) {
        const v = this.byId.get(id);
        if (v && v.alive) this.aliveChanged(v, false);
      }
      w.units = w.units.filter((v) => v.alive || (v.kind !== 'minion' && v.kind !== 'monster'));
      // 상태
      for (const v of w.units) { const q = v.st; q.rootUntil = q.stunUntil = q.slowUntil = q.shieldUntil = q.hasteUntil = q.silenceUntil = q.stealthUntil = q.tauntUntil = 0; q.shield = 0; }
      for (const [id, root, stun, slowU, slow, shield, shieldU, hasteU, haste, silU, stealthU, tauntU] of s.st) {
        const v = this.byId.get(id);
        if (v) Object.assign(v.st, { rootUntil: root, stunUntil: stun, slowUntil: slowU, slow, shield, shieldUntil: shieldU, hasteUntil: hasteU, haste,
          silenceUntil: silU, stealthUntil: stealthU, tauntUntil: tauntU });
      }
      // 영웅
      for (const o of s.h) {
        const v = this.byId.get(o.id);
        if (!v) continue;
        for (const k of HERO_FAST) v[k] = o[k];
        if (o.buffs) { for (const k of HERO_SLOW) v[k] = o[k]; v.buffs = o.buffs; }
        v.items = o.items;
        v.cd = { Q: o.cd[0], W: o.cd[1], E: o.cd[2], R: o.cd[3] };
        v.channel = o.ch ? { start: o.ch[0], until: o.ch[1] } : null;
        v.target = o.tg ? this.byId.get(o.tg) || null : null;
        if (o.path) v.path = o.path.map(([x, y]) => ({ x, y }));
      }
      this.applyProjectiles(s.p);
      this.applyAreas(s.a);
      for (const args of s.fx) this.scene.playFx(args);
      for (const [name, data] of s.ev) this.w.emit(name, this.unpack(data));
    }

    aliveChanged(v, alive) {
      const sc = this.scene;
      v.alive = alive;
      if (v.kind === 'minion' || v.kind === 'monster') {
        if (!alive) sc.tweens.add({ targets: v.sprite, alpha: 0, duration: 450, onComplete: () => v.sprite.destroy() });
      } else if (v.kind === 'hero') {
        if (alive) { v.sprite.setAlpha(1); v.shadow.setVisible(true); v.x = v.tx; v.y = v.ty; }
        else { sc.tweens.add({ targets: v.sprite, alpha: 0, duration: 500 }); v.shadow.setVisible(false); }
      } else if (v.kind === 'tower') {
        v.sprite.setTexture(alive ? `tower-${v.team}` : 'tower-rubble');
      } else if (v.kind === 'core') {
        v.sprite.setTexture(alive ? `core-${v.team}` : 'core-rubble');
      }
    }

    applyProjectiles(list) {
      const keep = new Set();
      for (const [id, x, y, rot, tex, scale] of list) {
        keep.add(id);
        let sp = this.projs.get(id);
        if (!sp) {
          sp = this.scene.mainOnly(this.scene.add.image(x, y, tex).setDepth(30).setScale(scale || 1));
          sp.tx = x; sp.ty = y;
          this.projs.set(id, sp);
        }
        sp.tx = x; sp.ty = y;
        sp.setRotation(rot);
      }
      for (const [id, sp] of this.projs) if (!keep.has(id)) { sp.destroy(); this.projs.delete(id); }
    }

    applyAreas(list) {
      const keep = new Set();
      for (const [id, x, y, r, color, k] of list) {
        keep.add(id);
        let g = this.areas.get(id);
        if (!g) { g = this.scene.mainOnly(this.scene.add.graphics().setDepth(2)); this.areas.set(id, g); }
        g.clear();
        g.lineStyle(3, color, 0.85);
        g.strokeCircle(x, y, r);
        if (k < 0) { // 오래 남는 장판 (-1) / 덫 (-2)
          g.fillStyle(color, k === -2 ? 0.1 : 0.16);
          g.fillCircle(x, y, r);
          g.lineStyle(2, color, 0.4);
          g.strokeCircle(x, y, r * (k === -2 ? 0.5 : 0.7));
          continue;
        }
        g.fillStyle(color, 0.12 + 0.18 * k);
        g.fillCircle(x, y, r * k);
      }
      for (const [id, g] of this.areas) if (!keep.has(id)) { g.destroy(); this.areas.delete(id); }
    }

    // 매 화면마다: 받은 위치 쪽으로 부드럽게 옮김 (사진 사이를 메움)
    smooth(dt) {
      const k = Math.min(1, dt * 14);
      for (const v of this.w.units) {
        if (v.tx === undefined || !v.alive) continue;
        const dx = v.tx - v.x, dy = v.ty - v.y;
        if (dx * dx + dy * dy > 250 * 250) { v.x = v.tx; v.y = v.ty; } else { v.x += dx * k; v.y += dy * k; }
      }
      for (const sp of this.projs.values()) {
        sp.x += (sp.tx - sp.x) * Math.min(1, dt * 20);
        sp.y += (sp.ty - sp.y) * Math.min(1, dt * 20);
      }
    }
  }

  IR.HostSync = HostSync;
  IR.GuestSync = GuestSync;
})(window.IR);
