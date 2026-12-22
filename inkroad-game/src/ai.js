// 잉크로드 - 컴퓨터 상대의 생각 (덩굴활 키리)
// 0.2초마다(쉬움은 0.4초) 아래 순서로 판단합니다. 위에서 걸리면 아래는 보지 않습니다.
//   1. 체력이 낮으면 → 기지로 돌아가기 (안전하면 귀환 B)
//   2. 상대 망루 사거리 안인데 내 병사가 망루를 맡아 주지 않으면 → 뒤로 빠지기
//   3. 상대 영웅이 가깝고 내가 유리하면 → 기술 쓰고 공격
//   4. 때릴 수 있는 병사가 있으면 → 체력이 적은 병사부터 공격
//   5. 망루가 내 병사를 쏘고 있으면 → 망루 공격
//   6. 할 일이 없으면 → 내 병사 무리 조금 뒤에 서 있기
window.IR = window.IR || {};

(function (IR) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  class HeroAI {
    constructor(world, hero, difficulty) {
      this.w = world;
      this.h = hero;
      this.fwd = hero.team === 'dawn' ? 1 : -1; // 적 기지가 있는 쪽
      this.mode = 'lane';
      this.nextThink = 0;
      this.goal = null;
      this.status = '길로 가는 중';
      this.setDifficulty(difficulty || 'normal');
    }

    setDifficulty(d) {
      this.interval = d === 'easy' ? 0.4 : 0.2;
      this.useUltimate = d !== 'easy';
      this.lead = d === 'easy' ? 0 : 0.3;
      this.courage = d === 'easy' ? 0.15 : -0.05; // 싸움을 걸기 위해 필요한 체력 차이 (쉬움은 확실히 유리할 때만)
    }

    foe() { return this.w.heroOf(this.h.team === 'dawn' ? 'dusk' : 'dawn'); }

    update() {
      const h = this.h, w = this.w;
      if (!h.alive) { this.mode = 'lane'; this.status = '쓰러짐'; return; }
      if (w.time < this.nextThink) return;
      this.nextThink = w.time + this.interval;
      this.think();
    }

    moveTo(x, y) {
      const h = this.h;
      if (!h.target && this.goal && Math.hypot(this.goal.x - x, this.goal.y - y) < 40 && h.path.length) return;
      if (!h.target && Math.hypot(h.x - x, h.y - y) < 20) return;
      this.w.commandMove(h, x, y);
      this.goal = { x, y };
    }

    attack(t) {
      if (this.h.target !== t) this.w.commandAttack(this.h, t);
      this.goal = null;
    }

    cast(key, x, y) { return this.w.castSkill(this.h, key, x, y) === 'ok'; }

    think() {
      const h = this.h, w = this.w, foe = this.foe();
      const hpPct = h.hp / h.maxHp;
      const home = w.map.spawn[h.team].hero;
      if (h.channel) { this.status = '귀환 중'; return; }

      const foeAlive = foe && foe.alive;
      const foeD = foeAlive ? dist(foe, h) : Infinity;
      const foePct = foeAlive ? foe.hp / foe.maxHp : 1;

      // 1. 돌아가기
      if (this.mode === 'retreat') {
        this.status = '기지로 돌아가는 중';
        if (dist(h, w.map.bases[h.team]) < 240) {
          if (hpPct > 0.92 && h.mp / h.maxMp > 0.5) this.mode = 'lane';
          else w.commandStop(h);
          return;
        }
        if (foeAlive && foeD < 260) this.cast('E', h.x + (h.x - foe.x), h.y + (h.y - foe.y));
        if (!(foeAlive && foeD < 1100) && dist(h, home) > 700) { if (w.startRecall(h)) return; }
        this.moveTo(home.x, home.y);
        return;
      }
      if (hpPct < 0.28 || (hpPct < 0.45 && foeAlive && foeD < 700 && foePct > hpPct + 0.3)) {
        this.mode = 'retreat';
        this.moveTo(home.x, home.y);
        return;
      }

      // 2. 망루 피하기
      const enemyTowers = w.units.filter((v) => v.kind === 'tower' && v.alive && v.team !== h.team);
      const tanked = (t) => w.units.some((m) => m.kind === 'minion' && m.alive && m.team === h.team && dist(m, t) <= t.range);
      for (const t of enemyTowers) {
        const d = dist(t, h);
        if (d < t.range + 40 && (t.target === h || !tanked(t))) {
          if (!(foeAlive && foePct < 0.15 && foeD < 300)) {
            this.status = '망루를 피하는 중';
            this.moveTo(t.x - this.fwd * (t.range + 90), 800 + (h.y - 800) * 0.5);
            return;
          }
        }
      }

      // 상대가 너무 가까우면 뒤구르기
      if (foeAlive && foeD < 170 && hpPct < 0.75) this.cast('E', h.x - this.fwd * 300, h.y + (Math.random() - 0.5) * 200);

      // 3. 싸우기
      const foeSafe = foeAlive && enemyTowers.some((t) => dist(t, foe) < t.range - 20);
      if (foeAlive && foeD < 900 && !foeSafe && (hpPct >= foePct + this.courage || foePct < 0.3)) {
        this.status = '싸우는 중';
        let px = foe.x, py = foe.y;
        if (foe.path && foe.path.length && this.lead) {
          const n = foe.path[0], dd = Math.hypot(n.x - foe.x, n.y - foe.y) || 1;
          px += ((n.x - foe.x) / dd) * foe.speed * this.lead;
          py += ((n.y - foe.y) / dd) * foe.speed * this.lead;
        }
        if (foeD < 760) this.cast('Q', px, py);
        if (this.useUltimate && foePct < 0.6 && foeD < 650) this.cast('R', px, py);
        if (foeD < 550) this.cast('W', h.x, h.y);
        this.attack(foe);
        return;
      }

      // 4. 병사 잡기
      const minions = w.units.filter((m) => m.kind === 'minion' && m.alive && m.team !== h.team && IR.edge(h, m) <= h.range + 120);
      if (minions.length) {
        minions.sort((a, b) => a.hp - b.hp);
        this.status = '병사를 잡는 중';
        this.attack(minions[0]);
        return;
      }

      // 5. 건물 부수기
      for (const s of w.units) {
        if ((s.kind !== 'tower' && s.kind !== 'core') || !s.alive || s.team === h.team || !w.isTargetable(s)) continue;
        if (IR.edge(h, s) > h.range + 150) continue;
        if (s.kind === 'core' || (s.target && s.target.kind === 'minion')) {
          this.status = s.kind === 'core' ? '심장석 공격 중' : '망루 공격 중';
          this.attack(s);
          return;
        }
      }

      // 6. 자리 잡기
      this.status = '길을 지키는 중';
      const p = this.lanePos();
      this.moveTo(p.x, p.y);
    }

    lanePos() {
      const h = this.h, w = this.w, fwd = this.fwd;
      let x;
      const mine = w.units.filter((m) => m.kind === 'minion' && m.alive && m.team === h.team);
      if (mine.length) {
        const front = mine.reduce((a, b) => (fwd * b.x > fwd * a.x ? b : a));
        x = front.x - fwd * 160;
      } else {
        const towers = w.units.filter((t) => t.kind === 'tower' && t.alive && t.team === h.team && t.lane === 'mid');
        if (towers.length) {
          const outer = towers.reduce((a, b) => (b.order < a.order ? b : a));
          x = outer.x - fwd * 120;
        } else {
          x = w.map.spawn[h.team].hero.x;
        }
      }
      // 내 병사가 맡아 주지 않는 적 망루 사거리 안으로는 들어가지 않음
      for (const t of w.units) {
        if (t.kind !== 'tower' || !t.alive || t.team === h.team || t.lane !== 'mid') continue;
        const tanked = mine.some((m) => dist(m, t) <= t.range);
        const limit = t.x - fwd * (t.range + 50);
        if (!tanked && fwd * (x - limit) > 0) x = limit;
      }
      return { x, y: 800 + 50 * Math.sin(w.time * 0.7 + (h.id % 5)) };
    }
  }

  IR.HeroAI = HeroAI;
})(window.IR);
