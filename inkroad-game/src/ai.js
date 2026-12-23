// 잉크로드 - 컴퓨터 영웅의 생각 (아군·적군 공통)
// 정해진 간격마다 "지금 무엇을 할까"를 한 번 정하고, 플레이어와 똑같은 명령을 내립니다.
//
// 생각 순서 (위에서부터 먼저 맞는 것을 함)
//   1. 죽었으면 쉼 / 기지에 있으면 아이템 사기, 체력 채우기
//   2. 체력이 낮으면 기지로 도망 (안전하면 귀환)
//   3. 적 망루 사거리 안이고 위험하면 뒤로 빠짐
//   4. 이길 만하면 적 영웅과 싸움 (기술 사용)
//   5. 큰 괴수 사냥 (팀이 충분히 강하고 근처에 적이 없을 때)
//   6. 병사 막타 / 적 망루 공격 / 길이 비면 숲 짐승 사냥
//   7. 할 일이 없으면 자기 길의 알맞은 자리에 섬
window.IR = window.IR || {};

(function (IR) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pct = (u) => u.hp / u.maxHp;

  class HeroAI {
    constructor(world, hero, difficulty) {
      this.w = world;
      this.h = hero;
      this.nextThink = 0;
      this.buildIdx = 0;
      this.status = '준비';
      this.lastDest = null;
      this.track = {}; // 적 영웅 위치 기록 (기술 미리 맞히기용)
      this.setDifficulty(difficulty || 'normal');
    }

    setDifficulty(d) {
      this.difficulty = d;
      this.interval = d === 'easy' ? 0.45 : 0.25;
      this.lead = d === 'easy' ? 0.3 : 1;     // 움직이는 적을 미리 겨누는 정도
      this.courage = d === 'easy' ? 0.15 : -0.05; // 싸움을 거는 기준 (클수록 겁 많음)
      this.skillChance = d === 'easy' ? 0.55 : 1;
    }

    // ── 도우미 ─────────────────────────────────────────
    moveTo(x, y, why) {
      const h = this.h;
      this.status = why;
      if (h.target) h.target = null;
      if (this.lastDest && Math.hypot(this.lastDest.x - x, this.lastDest.y - y) < 50 && h.path.length) return;
      if (Math.hypot(h.x - x, h.y - y) < 25) { h.path = []; return; }
      this.w.commandMove(h, x, y);
      this.lastDest = { x, y };
    }

    attack(t, why) {
      this.status = why;
      this.lastDest = null;
      if (this.h.target !== t) this.w.commandAttack(this.h, t);
    }

    myTowers() { return this.w.units.filter((v) => v.kind === 'tower' && v.alive && v.team === this.h.team); }
    enemyTowers() { return this.w.units.filter((v) => v.kind === 'tower' && v.alive && v.team !== this.h.team); }

    // 이 자리가 적 망루에게 맞을 위험이 있는가
    towerDanger(x, y) {
      const h = this.h;
      for (const t of this.enemyTowers()) {
        if (Math.hypot(t.x - x, t.y - y) > t.range + 40) continue;
        if (t.target === h) return t;
        const tanks = this.w.units.filter((v) => v.kind === 'minion' && v.alive && v.team === h.team && dist(v, t) < t.range - 30).length;
        if (tanks < 2) return t;
      }
      return null;
    }

    predict(e, time) {
      const tr = this.track[e.id];
      if (!tr) return { x: e.x, y: e.y };
      return { x: e.x + tr.vx * time * this.lead, y: e.y + tr.vy * time * this.lead };
    }

    updateTracks(dt) {
      for (const e of this.w.heroes) {
        if (e.team === this.h.team) continue;
        const tr = this.track[e.id];
        if (tr && dt > 0) {
          tr.vx = (e.x - tr.x) / dt; tr.vy = (e.y - tr.y) / dt;
          if (Math.hypot(tr.vx, tr.vy) > 900) { tr.vx = 0; tr.vy = 0; }
          tr.x = e.x; tr.y = e.y;
        } else this.track[e.id] = { x: e.x, y: e.y, vx: 0, vy: 0 };
      }
    }

    // ── 기술 쓰기 ──────────────────────────────────────
    ready(key) {
      const h = this.h, s = h.def.skills[key];
      return h.level >= (s.minLevel || 1) && this.w.time >= h.cd[key] && h.mp >= s.mana && !h.dashState;
    }

    cast(key, x, y) { return this.w.castSkill(this.h, key, x, y) === 'ok'; }

    useSkills(foe, enemiesNear) {
      const h = this.h, w = this.w;
      for (const key of ['R', 'Q', 'W', 'E']) {
        const s = h.def.skills[key];
        if (!this.ready(key) || Math.random() > this.skillChance) continue;
        if (key === 'R' && !(pct(foe) < 0.6 || enemiesNear.length >= 2) && s.ai !== 'heal' && s.ai !== 'self') continue;
        const d = dist(h, foe);
        switch (s.ai) {
          case 'enemy':
            if (d <= s.aiRange) {
              const p = this.predict(foe, d / 1100 + 0.25);
              if (this.cast(key, p.x, p.y)) return true;
            }
            break;
          case 'engage':
            if (d <= s.aiRange && d > 90 && !this.towerDanger(foe.x, foe.y)) {
              if (this.cast(key, foe.x, foe.y)) return true;
            }
            break;
          case 'aoeSelf':
            if (enemiesNear.some((e) => dist(h, e) <= s.aiRange)) { if (this.cast(key, h.x, h.y)) return true; }
            break;
          case 'self':
            if (d <= Math.max(h.range + 200, 450) && (key !== 'R' || pct(foe) < 0.7 || enemiesNear.length >= 2)) {
              if (this.cast(key, h.x, h.y)) return true;
            }
            break;
          case 'execute': // 마무리: 적 체력이 낮을 때
            if (d <= s.aiRange && pct(foe) < 0.45) { if (this.cast(key, foe.x, foe.y)) return true; }
            break;
          case 'stealth': // 숨어서 다가가기
            if (d <= 750 && d > h.range + 60 && pct(foe) < 0.8) { if (this.cast(key, h.x, h.y)) return true; }
            break;
          case 'allyShield': { // 다친 아군(나 포함)에게 보호막
            const a = w.mostHurtAlly(h, s.aiRange);
            if (pct(a) < 0.75 && w.enemyHeroesNear(a, 700).length) { if (this.cast(key, a.x, a.y)) return true; }
            break;
          }
          case 'heal': {
            const hurt = w.alliesNear(h, s.aiRange).filter((a) => pct(a) < (key === 'R' ? 0.45 : 0.7));
            if (hurt.length) { const a = hurt[0]; if (this.cast(key, a.x, a.y)) return true; }
            break;
          }
          default: break;
        }
      }
      return false;
    }

    // 자르: 체력이 낮으면 방어 가면, 아니면 공격 가면
    handleMask() {
      const h = this.h;
      if (h.key !== 'jar' || !this.ready('W')) return;
      const want = pct(h) < 0.4 ? 'defense' : 'attack';
      if (h.mask !== want) this.cast('W', h.x, h.y);
    }

    // ── 상점 ───────────────────────────────────────────
    shop() {
      const h = this.h, build = IR.BUILDS[h.key] || [];
      let guard = 0;
      while (this.buildIdx < build.length && guard++ < 10) {
        const id = build[this.buildIdx];
        if (h.items.includes(id)) { this.buildIdx++; continue; }
        const r = this.w.buyItem(h, id);
        if (r === 'ok' || r === 'boots' || r === 'full') { this.buildIdx++; continue; }
        break; // 돈이 모자람
      }
    }

    nextItemPrice() {
      const build = IR.BUILDS[this.h.key] || [];
      const id = build[this.buildIdx];
      return id ? this.w.priceOf(this.h, id) : Infinity;
    }

    // ── 길 위의 자리 ───────────────────────────────────
    laneSpot() {
      const h = this.h, w = this.w, map = w.map;
      const lane = h.lane, L = map.laneByKey[lane].length;
      const dir = h.team === 'dawn' ? 1 : -1;
      const ahead = (s) => s * dir; // 앞쪽일수록 큰 값
      // 가장 앞선 내 병사
      let front = null;
      for (const v of w.units) {
        if (v.kind !== 'minion' || !v.alive || v.team !== h.team || v.lane !== lane) continue;
        const s = map.laneProject(lane, v.x, v.y).s;
        if (front === null || ahead(s) > ahead(front)) front = s;
      }
      // 내 망루 중 가장 앞의 것
      let mine = dir > 0 ? 300 : L - 300;
      for (const t of this.myTowers()) if (t.lane === lane && ahead(t.s) > ahead(mine)) mine = t.s;
      let s = front === null ? mine - dir * 80 : front - dir * (h.ranged ? 230 : 140);
      if (front !== null && ahead(s) < ahead(mine) - 400) s = mine - dir * 80;
      // 적 망루 앞에서 멈추기 (내 병사가 망루 안에 없다면)
      for (const t of this.enemyTowers()) {
        if (t.lane !== lane && !(t.order === 2)) continue;
        const ts = t.order === 2 ? map.laneProject(lane, t.x, t.y).s : t.s;
        const stop = ts - dir * (t.range + 50);
        if (ahead(s) > ahead(stop)) {
          const p0 = map.lanePoint(lane, s);
          if (this.towerDanger(p0.x, p0.y)) s = stop;
        }
      }
      return map.lanePoint(lane, s);
    }

    // ── 생각하기 ───────────────────────────────────────
    think() {
      const h = this.h, w = this.w;
      if (!h.alive) { this.status = '부활 기다리는 중'; this.lastDest = null; return; }
      if (h.channel) { this.status = '귀환 중'; return; }
      if (h.dashState) return;
      const base = w.map.bases[h.team];
      const atBase = dist(h, base) < 300;
      this.handleMask();

      if (atBase) {
        this.shop();
        if (pct(h) < 0.9 || h.mp / h.maxMp < 0.6) { this.moveTo(base.x + (h.team === 'dawn' ? 110 : -110), base.y + (h.slot - 1) * 50, '기지에서 회복'); return; }
      }

      const enemies = w.enemyHeroesNear(h, 900);
      const allies = w.alliesNear(h, 900);
      const close = enemies.filter((e) => dist(h, e) < 500);

      // 2. 도망
      const lowLine = 0.3 + (this.difficulty === 'easy' ? 0.05 : 0);
      const outnumbered = close.length >= allies.length + 1 && pct(h) < 0.55;
      if (pct(h) < lowLine || outnumbered || (this.retreating && pct(h) < 0.7)) {
        this.retreating = true;
        if (!enemies.length && !w.units.some((v) => v.alive && v.team !== h.team && v.kind === 'minion' && dist(v, h) < 500)) {
          if (w.startRecall(h)) { this.status = '귀환 시작'; return; }
        }
        if (close.length && this.ready('E') && h.def.skills.E.ai === 'escape') {
          const dx = base.x - h.x, dy = base.y - h.y, d = Math.hypot(dx, dy) || 1;
          this.cast('E', h.x + (dx / d) * 300, h.y + (dy / d) * 300);
        }
        if (close.length && h.def.skills.W.ai === 'self' && this.ready('W')) this.cast('W', h.x, h.y);
        for (const k of ['W', 'E']) {
          const sk = h.def.skills[k];
          if (close.length && (sk.ai === 'stealth' || sk.ai === 'allyShield') && this.ready(k)) this.cast(k, h.x, h.y);
        }
        if (h.def.skills.W.ai === 'heal' && this.ready('W')) this.cast('W', h.x, h.y);
        this.moveTo(base.x, base.y, '도망');
        return;
      }
      this.retreating = false;

      // 돈이 많이 모였고 주변이 조용하면 귀환해서 쇼핑
      if (!atBase && h.gold >= this.nextItemPrice() + 400 && !enemies.length && pct(h) < 0.8 && dist(h, base) > 1200) {
        if (w.startRecall(h)) { this.status = '쇼핑하러 귀환'; return; }
      }

      // 3. 적 망루 위험
      const danger = this.towerDanger(h.x, h.y);
      if (danger && (danger.target === h || !close.length)) {
        const dx = h.x - danger.x, dy = h.y - danger.y, d = Math.hypot(dx, dy) || 1;
        this.moveTo(danger.x + (dx / d) * (danger.range + 120), danger.y + (dy / d) * (danger.range + 120), '망루 피하기');
        return;
      }

      // 4. 싸움
      const foes = enemies.filter((e) => dist(h, e) < 750 && !this.towerDanger(e.x, e.y));
      if (foes.length) {
        const myPower = allies.reduce((a, b) => a + pct(b) * (0.6 + b.level * 0.08), 0);
        const theirPower = enemies.reduce((a, b) => a + pct(b) * (0.6 + b.level * 0.08), 0);
        const foe = foes.slice().sort((a, b) => pct(a) - pct(b))[0];
        const winning = myPower >= theirPower * (1 + this.courage) || pct(foe) < 0.25;
        if (winning) {
          this.useSkills(foe, enemies);
          if (!h.dashState) this.attack(foe, `${foe.name} 공격`);
          return;
        }
        // 지고 있으면: 거리를 두며 기술만 던짐
        if (dist(h, foe) < 650) this.useSkills(foe, enemies);
      }

      // 5. 큰 괴수 사냥
      if (this.objective()) return;

      // 6. 병사 / 망루 / 숲 짐승
      if (this.laneWork()) return;
      if (this.jungle()) return;

      // 7. 자리 잡기
      const p = this.laneSpot();
      this.moveTo(p.x, p.y, '길 지키기');
    }

    objective() {
      const h = this.h, w = this.w;
      const team = w.heroesOf(h.team);
      const alive = team.filter((a) => a.alive);
      if (alive.length < 2 || !alive.includes(h)) return false;
      const avg = team.reduce((a, b) => a + b.level, 0) / team.length;
      for (const m of w.units) {
        if (m.kind !== 'monster' || !m.alive || !m.big) continue;
        const need = m.type === 'turtle' ? 6 : 10;
        if (avg < need || pct(h) < 0.6) continue;
        if (w.heroes.some((e) => e.alive && e.team !== h.team && dist(e, m) < 1300)) continue;
        // 이미 싸우는 중이거나, 팀원 대부분이 근처에 모이면 공격
        const gathered = alive.filter((a) => dist(a, m) < 700).length;
        if (gathered >= Math.min(2, alive.length) || m.target) { this.attack(m, `${m.name} 사냥`); return true; }
        this.moveTo(m.x + (h.team === 'dawn' ? -140 : 140), m.y, `${m.name}에게 모이기`);
        return true;
      }
      return false;
    }

    laneWork() {
      const h = this.h, w = this.w;
      const spot = this.laneSpot();
      const reach = h.ranged ? 650 : 520;
      // 막타: 체력이 낮은 적 병사 먼저
      let best = null, bestScore = Infinity;
      for (const v of w.units) {
        if (v.kind !== 'minion' || !v.alive || v.team === h.team) continue;
        const d = dist(h, v);
        if (d > reach || dist(v, spot) > 600) continue;
        if (this.towerDanger(v.x, v.y)) continue;
        const score = v.hp + d * 0.3;
        if (score < bestScore) { bestScore = score; best = v; }
      }
      // 범위 기술로 병사 정리 (마나가 넉넉할 때)
      if (best && h.mp / h.maxMp > 0.55) {
        for (const key of ['Q', 'E']) {
          const s = h.def.skills[key];
          if (!s.farm || !this.ready(key)) continue;
          const crowd = w.units.filter((v) => v.kind === 'minion' && v.alive && v.team !== h.team && dist(v, best) < 160);
          if (crowd.length >= 3 && (s.ai === 'aoeSelf' ? dist(h, best) < s.aiRange : dist(h, best) < s.aiRange)) { this.cast(key, best.x, best.y); break; }
        }
      }
      if (best) { this.attack(best, '병사 처치'); return true; }
      // 적 건물: 내 병사가 맞아 주고 있을 때만
      for (const t of w.units) {
        if (!(t.kind === 'tower' || t.kind === 'core') || !t.alive || t.team === h.team || !w.isVulnerable(t)) continue;
        if (dist(h, t) > 800) continue;
        const tankOK = t.kind === 'core' || (t.target && t.target.kind === 'minion');
        if (tankOK) { this.attack(t, t.kind === 'core' ? '심장석 공격' : '망루 공격'); return true; }
      }
      return false;
    }

    // 길에 할 일이 없을 때: 우리 쪽 숲의 가까운 짐승 사냥
    jungle() {
      const h = this.h, w = this.w;
      if (pct(h) < 0.55) return false;
      const spot = this.laneSpot();
      const enemyMinions = w.units.some((v) => v.kind === 'minion' && v.alive && v.team !== h.team && dist(v, spot) < 900);
      if (enemyMinions) return false;
      let best = null, bd = Infinity;
      for (const m of w.units) {
        if (m.kind !== 'monster' || !m.alive || m.big) continue;
        const d = dist(h, m);
        if (d < 1100 && d < bd) { bd = d; best = m; }
      }
      if (!best) return false;
      if (w.heroes.some((e) => e.alive && e.team !== h.team && dist(e, best) < 700)) return false;
      this.attack(best, '숲 짐승 사냥');
      return true;
    }

    update(dt) {
      if (this.w.time < this.nextThink) return;
      const elapsed = this.w.time - (this.lastThink || this.w.time);
      this.lastThink = this.w.time;
      this.nextThink = this.w.time + this.interval;
      this.updateTracks(elapsed);
      this.think();
    }
  }

  IR.HeroAI = HeroAI;
})(window.IR);
