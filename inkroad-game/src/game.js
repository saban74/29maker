// 잉크로드 - 4단계 "친구와 함께"
// 이 파일은 화면과 입력을 맡습니다. (전투 규칙은 units.js, 컴퓨터 영웅은 ai.js,
// 인터넷 연결은 net.js, 화면 상태 주고받기는 sync.js, 대기실은 lobby.js)
// 경기 방식(mode)
//   solo  : 혼자 (컴퓨터 팀원·상대)
//   host  : 방장. 이 컴퓨터가 전투를 계산하고 친구들에게 상태를 보냄
//   guest : 친구. 입력을 방장에게 보내고, 받은 상태를 그림
//   - 클릭: 땅 = 걸어가기, 적 = 공격
//   - Q W E R: 마우스가 가리키는 쪽으로 기술
//   - B: 귀환, S: 멈춤, P: 상점, Space: 내 영웅 보기, Y: 카메라 고정/자유, H: 도움말
window.IR = window.IR || {};

(function (IR) {
  const M = IR.map;
  const EDGE_PAN = 900;
  const MINI_W = 320, MINI_H = 160, MINI_PAD = 16;
  const TEAM_HEX = { dawn: 0x4f8fc8, dusk: 0xc4603a, neutral: 0x8a7a5a };
  const LANE_NAME = { north: '북쪽 산길', mid: '가운데 다리길', south: '남쪽 해안길' };
  const CAT_COLOR = { 공격: '#b0402c', 방어: '#6b7a3a', 마법: '#5b4a9a', 이동: '#3d7fb8' };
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

      // 전투 세계 (영웅은 고르기 화면에서 고른 뒤 만듭니다)
      this.world = new IR.World(this, M, this.nav);
      this.ais = [];
      this.mode = 'solo';
      this.myTeam = 'dawn';
      this.foeTeam = 'dusk';
      this.levelTexts = new Map();
      this.campTexts = {};
      for (const spot of M.monsterSpots) {
        this.campTexts[spot.id] = this.mainOnly(this.add.text(spot.x, spot.y, '', {
          fontFamily: 'Gowun Batang, serif', fontSize: '22px', fontStyle: 'bold', color: '#3a2717',
          stroke: '#efe2bd', strokeThickness: 4,
        }).setOrigin(0.5).setDepth(8));
      }
      this.bindWorldEvents();

      cam.centerOn(M.bases.dawn.x + 500, M.bases.dawn.y);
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
      this.keys = this.input.keyboard.addKeys('Q,W,E,R,B,S,P,SPACE,Y,G,H');
      ['Q', 'W', 'E', 'R'].forEach((k) => this.keys[k].on('down', () => this.playerCast(k)));
      this.keys.B.on('down', () => { if (this.world.started && !this.world.over) this.cmd('recall'); });
      this.keys.S.on('down', () => { if (this.player) this.cmd('stop'); });
      this.keys.Y.on('down', () => { if (this.player) this.toggleCamera(); });
      this.keys.G.on('down', () => this.debugGfx.setVisible(!this.debugGfx.visible));
      this.keys.H.on('down', () => $('help').classList.toggle('hide'));
      this.keys.P.on('down', () => this.toggleShop());

      this.setupSelect();
      this.lobby = new IR.Lobby(this);
      this.hudAt = 0;
      this.timeScale = 1;
      $('loading').classList.add('hide');

      // 시험·확인용 (개발자 도구에서 window.__ir 로 볼 수 있음)
      const scene = this;
      window.__ir = {
        scene, world: this.world,
        get player() { return scene.player; }, get ais() { return scene.ais; },
        start: (d, hero, lane) => scene.startGame(d || 'normal', hero || 'sea', lane),
        get mode() { return scene.mode; }, get lobby() { return scene.lobby; },
        step: (sec) => { for (let i = 0; i < Math.round(sec / 0.05); i++) scene.tick(0.05); },
        set timeScale(v) { scene.timeScale = v; },
        moveTo: (x, y) => scene.world.commandMove(scene.player, x, y),
        attack: (u) => scene.world.commandAttack(scene.player, u),
        cast: (k, x, y) => scene.world.castSkill(scene.player, k, x, y),
        buy: (id) => scene.world.buyItem(scene.player, id),
      };
    }

    // 작은 지도에는 안 보이고 큰 화면에만 보이게
    mainOnly(obj) { this.mini.ignore(obj); return obj; }

    // ── 시작과 끝 ──────────────────────────────────────
    // 팀 짜기. players: [{ id, name, team, hero, lane }] (사람). 빈자리는 컴퓨터 영웅으로 채웁니다.
    // 컴퓨터 영웅은 무작위로 골라지고(pickAiHeroes), 사람이 맡지 않은 길로 갑니다.
    static buildSetup(players, difficulty) {
      const taken = new Set(players.map((p) => p.hero));
      const heroes = [];
      const byTeam = {};
      for (const team of ['dusk', 'dawn']) {
        const humans = players.filter((p) => p.team === team).slice(0, 3);
        const need = 3 - humans.length;
        const free = IR.HERO_ORDER.filter((k) => !taken.has(k));
        const pickAi = GameScene.pickAiHeroes(free, team, need, humans.map((p) => p.hero));
        pickAi.forEach((k) => taken.add(k));
        const usedLanes = humans.map((p) => p.lane);
        const freeLanes = ['north', 'mid', 'south'].filter((l) => !usedLanes.includes(l));
        const aiLane = {};
        pickAi.forEach((k) => { const want = IR.HEROES[k].lane; if (freeLanes.includes(want)) { aiLane[k] = want; freeLanes.splice(freeLanes.indexOf(want), 1); } });
        pickAi.forEach((k) => { if (!aiLane[k]) aiLane[k] = freeLanes.shift() || IR.HEROES[k].lane; });
        byTeam[team] = [
          ...humans.map((p) => ({ key: p.hero, team, lane: p.lane, owner: p.id, name: p.name })),
          ...pickAi.map((k) => ({ key: k, team, lane: aiLane[k], owner: null, name: '' })),
        ];
      }
      ['dawn', 'dusk'].forEach((team) => byTeam[team].forEach((e, i) => { e.slot = i; heroes.push(e); }));
      return { difficulty, heroes };
    }

    // 컴퓨터 영웅 고르기: 12명 중 무작위. 팀이 한쪽으로 치우치지 않게
    //   근거리·원거리가 섞이고, 수호자·길잡이는 한 팀에 한 명까지 (사람이 고른 영웅도 함께 셈)
    static pickAiHeroes(free, team, need, humanHeroes) {
      if (need <= 0) return [];
      const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const good = (keys) => {
        const H = keys.map((k) => IR.HEROES[k]);
        const count = (role) => H.filter((h) => h.role === role).length;
        const mixed = keys.length < 2 || (H.some((h) => h.ranged) && H.some((h) => !h.ranged));
        return mixed && count('수호자') <= 1 && count('길잡이') <= 1;
      };
      let pick = null;
      for (let tries = 0; tries < 60; tries++) {
        pick = shuffle(free).slice(0, need);
        if (good([...humanHeroes, ...pick])) return pick;
      }
      return pick;
    }

    // 혼자 하기
    startGame(difficulty, heroKey, lane) {
      lane = lane || IR.HEROES[heroKey].lane;
      const setup = GameScene.buildSetup([{ id: 'me', name: '', team: 'dawn', hero: heroKey, lane }], difficulty);
      this.startMatch(setup, 'me', 'solo');
    }

    // 경기 시작 (혼자·방장·친구 공통). 모든 컴퓨터가 같은 순서로 영웅을 만들어 번호가 같아집니다.
    startMatch(setup, localId, mode) {
      const w = this.world;
      this.mode = mode;
      w.setDifficulty(setup.difficulty);
      w.aiWeakAll = mode !== 'solo';
      for (const e of setup.heroes) {
        const h = w.makeHero(e.key, e.team, e.owner === localId, e.slot, e.lane, !!e.owner);
        h.owner = e.owner;
        h.ownerName = e.name;
        if (h.isPlayer) this.player = h;
        if (mode !== 'guest' && !e.owner) {
          const d = mode === 'solo' && e.team === 'dawn' ? 'normal' : setup.difficulty;
          this.ais.push(new IR.HeroAI(w, h, d));
        }
      }
      this.myTeam = this.player.team;
      this.foeTeam = IR.otherTeam(this.myTeam);
      w.heroes.forEach((h) => {
        const tx = this.mainOnly(this.add.text(0, 0, '1', {
          fontFamily: 'Gowun Batang, serif', fontSize: '13px', fontStyle: 'bold', color: '#efe2bd',
          backgroundColor: h.team === 'dawn' ? '#2c5a85' : '#8a3c20', padding: { x: 4, y: 1 },
        }).setOrigin(1, 0.5).setDepth(41));
        this.levelTexts.set(h, tx);
        if (h.human && !h.isPlayer) {
          // 친구 영웅 머리 위 이름표
          h.nameTag = this.mainOnly(this.add.text(0, 0, h.ownerName, {
            fontFamily: 'Gowun Batang, serif', fontSize: '13px', fontStyle: 'bold', color: h.team === 'dawn' ? '#1f4f7a' : '#7a2e14',
            stroke: '#efe2bd', strokeThickness: 4,
          }).setOrigin(0.5, 1).setDepth(41));
        }
      });
      if (mode === 'host') {
        this.hostSync = new IR.HostSync(w);
        const emit = w.emit.bind(w);
        w.emit = (ev, data) => { emit(ev, data); this.hostSync.pushEvent(ev, data); };
        this.startHostLoop();
      }
      if (mode === 'guest') this.guestSync = new IR.GuestSync(w, this);
      this.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.12);
      this.setupHud();
      w.started = true;
      $('start').classList.add('hide');
      const foeName = this.foeTeam === 'dusk' ? '황혼 부족' : '새벽 왕국';
      this.toast(`${foeName}의 심장석을 부수세요!`, 'big');
      this.toast(`${this.player.name} · ${LANE_NAME[this.player.lane]}`);
      if (mode === 'host') this.toast('방장은 이 창을 내리거나 다른 탭으로 옮기지 마세요 (친구들 화면이 느려집니다)');
    }

    // 방장: 화면 그리기와 상관없이 일정하게 전투를 계산하고, 1초에 15번 상태를 보냄
    startHostLoop() {
      let last = performance.now(), acc = 0, snapAcc = 0;
      this.hostTimer = setInterval(() => {
        const now = performance.now();
        const dt = Math.min(1, (now - last) / 1000);
        last = now;
        acc += dt * this.timeScale; // timeScale: 시험할 때 빨리 감기 (보통은 1)
        while (acc >= 0.05) { this.tick(0.05); acc -= 0.05; }
        snapAcc += dt;
        if (snapAcc >= 1 / 15 || this.world.over) {
          snapAcc = 0;
          this.lobby.net.broadcast(this.hostSync.snapshot());
        }
        if (this.world.over && !this.overSent) {
          this.overSent = true;
          setTimeout(() => clearInterval(this.hostTimer), 500);
        }
      }, 25);
    }

    // ── 명령 (혼자·방장은 바로 실행, 친구는 방장에게 보냄) ──────
    cmd(op, ...args) {
      if (!this.player) return null;
      if (this.mode === 'guest') {
        this.lobby.net.send({ t: 'cmd', op, a: args.map((x) => (x && x.kind ? { __u: x.id } : x)) });
        return null;
      }
      return this.runCmd(this.player, op, args);
    }

    runCmd(h, op, a) {
      const w = this.world;
      switch (op) {
        case 'move': return w.commandMove(h, a[0], a[1]);
        case 'attack': return w.commandAttack(h, a[0]);
        case 'stop': return w.commandStop(h);
        case 'cast': return w.castSkill(h, a[0], a[1], a[2]);
        case 'recall': return w.startRecall(h);
        case 'buy': return w.buyItem(h, a[0]);
        case 'sell': return w.sellItem(h, a[0]);
        default: return null;
      }
    }

    // 방장: 친구가 보낸 명령 실행
    remoteCmd(peerId, msg) {
      const h = this.world.heroes.find((x) => x.owner === peerId && x.human);
      if (!h || this.world.over) return;
      const a = (msg.a || []).map((x) => (x && x.__u ? this.world.units.find((u) => u.id === x.__u) : x));
      if (msg.op === 'attack' && !a[0]) return;
      this.runCmd(h, msg.op, a);
    }

    // 방장: 친구 연결이 끊기면 컴퓨터가 그 영웅을 맡음
    friendLeft(peerId) {
      const h = this.world.heroes.find((x) => x.owner === peerId && x.human);
      if (!h) return;
      h.human = false;
      h.ownerName += ' (컴퓨터)';
      this.ais.push(new IR.HeroAI(this.world, h, 'normal'));
      if (h.nameTag) h.nameTag.setText(h.ownerName);
      this.toast(`${h.ownerName.replace(' (컴퓨터)', '')}의 연결이 끊겨 컴퓨터가 대신합니다`, 'bad');
      this.lobby.net.broadcast({ t: 'note', text: `${h.ownerName.replace(' (컴퓨터)', '')}의 연결이 끊겨 컴퓨터가 대신합니다` });
      this.setupTeamList();
    }

    endGame(over) {
      const win = over.winner === this.myTeam;
      const mine = this.myTeam, foe = this.foeTeam;
      const p = this.player;
      const t = Math.floor(over.time);
      $('end-title').textContent = win ? '승리!' : '패배…';
      $('end-sub').textContent = over.winner === 'dawn' ? '황혼 부족의 심장석이 무너졌습니다.' : '새벽 왕국의 심장석이 무너졌습니다.';
      $('end-stats').innerHTML = [
        ['경기 시간', `${Math.floor(t / 60)}분 ${String(t % 60).padStart(2, '0')}초`],
        ['팀 처치 (우리 : 상대)', `${this.world.kills[mine]} : ${this.world.kills[foe]}`],
        ['나: 처치 / 쓰러짐 / 도움', `${p.heroKills} / ${p.deaths} / ${p.assists}`],
        ['병사 처치', `${p.cs}`],
        ['적 영웅에게 준 피해', `${Math.round(p.dmgHero).toLocaleString()}`],
        ...(p.healDone > 50 ? [['아군 회복', `${Math.round(p.healDone).toLocaleString()}`]] : []),
        ['번 금화', `${Math.round(p.goldEarned).toLocaleString()}`],
        ['부순 망루 (우리 : 상대)', `${this.world.towersDown[foe]} : ${this.world.towersDown[mine]}`],
        ['최종 레벨 · 아이템', `${p.level} · ${p.items.length}개`],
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
      w.on('wave', ({ no }) => { if (no === 1) this.toast('병사들이 세 갈래 길로 출발했습니다'); });
      w.on('levelup', ({ hero }) => {
        if (!hero.isPlayer) return;
        this.floatText(hero.x, hero.y - 100, `레벨 ${hero.level}!`, '#8a5a12', 34);
        if (hero.level === 6) this.toast(`궁극기 R 「${hero.def.skills.R.name}」이 열렸습니다!`, 'big');
      });
      w.on('herokill', ({ victim, killer }) => {
        const by = killer ? `${killer.name} → ` : '';
        if (victim.isPlayer) this.toast(`${by}내가 쓰러졌습니다…`);
        else if (killer && killer.isPlayer) this.toast(`${victim.name}을(를) 쓰러뜨렸습니다! +300금`, 'big');
        else this.toast(`${by}${victim.name} 쓰러짐`, victim.team === this.foeTeam ? 'good' : 'bad');
      });
      w.on('towerdown', ({ tower }) => {
        this.burst(tower.x, tower.y, 90, TEAM_HEX[tower.team]);
        if (IR.dist(tower, this.cameras.main.midPoint) < 1000) this.cameras.main.shake(180, 0.004);
        const name = ['바깥', '안쪽', '심장석 앞'][tower.order];
        const where = tower.order === 2 ? '' : `${LANE_NAME[tower.lane]} `;
        if (tower.team === this.foeTeam) this.toast(`적의 ${where}${name} 망루를 무너뜨렸습니다! (+150금)`, 'big');
        else this.toast(`우리 ${where}${name} 망루가 무너졌습니다`, 'bad');
        if (tower.team === this.foeTeam && tower.order === 2) this.toast('이제 적 심장석을 부술 수 있습니다!', 'big');
      });
      w.on('monster', ({ monster, state, killer }) => {
        if (!monster.big) return;
        if (state === 'spawn') this.toast(`${monster.name}이(가) 나타났습니다`);
        else if (killer) {
          const ours = killer.team === this.myTeam;
          this.toast(`${ours ? '우리 팀' : '상대 팀'}이 ${monster.name}을(를) 잡았습니다! ${monster.def.reward}`, ours ? 'big' : 'bad');
        }
      });
      w.on('recall', ({ hero, state }) => {
        if (!hero.isPlayer) return;
        if (state === 'cancel') this.toast('귀환이 끊겼습니다');
        if (state === 'done') { this.cameras.main.centerOn(hero.x, hero.y); this.toast('기지입니다 · P 키로 상점'); }
      });
      w.on('respawn', ({ hero }) => { if (hero && hero.isPlayer) this.cameras.main.centerOn(hero.x, hero.y); });
      w.on('mask', ({ hero }) => { if (hero.isPlayer) this.floatText(hero.x, hero.y - 104, hero.mask === 'attack' ? '공격 가면' : '방어 가면', '#7a3418', 26); });
      w.on('shop', ({ hero }) => { if (hero.isPlayer) this.renderShop(); });
      w.on('gameover', (over) => this.endGame(over));
    }

    // ── 입력 ───────────────────────────────────────────
    pointerWorld(p) {
      if (this.inMinimap(p)) return { x: ((p.x - this.mini.x) / MINI_W) * M.W, y: ((p.y - this.mini.y) / MINI_H) * M.H, mini: true };
      const pt = this.cameras.main.getWorldPoint(p.x, p.y);
      return { x: pt.x, y: pt.y, mini: false };
    }

    onPointer(p, isClick) {
      if (!this.world.started || this.world.over || !this.player.alive) return;
      const now = this.time.now;
      if (!isClick && now - this.lastRepath < 120) return;
      this.lastRepath = now;
      const wp = this.pointerWorld(p);
      const foe = wp.mini ? null : this.world.enemyAt(this.myTeam, wp.x, wp.y);
      if (foe) {
        if (isClick) {
          this.cmd('attack', foe);
          this.clickMarker(foe.x, foe.y, 0xb0402c);
        }
        return;
      }
      if (this.mode === 'guest') {
        // 친구: 방장에게 보내고, 표시는 내 컴퓨터에서 길을 미리 찾아 바로 보여 줌
        this.cmd('move', wp.x, wp.y);
        const path = this.nav.findPath(this.player.x, this.player.y, wp.x, wp.y);
        if (path.length) { this.player.path = path; if (isClick) { const e = path[path.length - 1]; this.clickMarker(e.x, e.y, 0x3a2717); } }
        return;
      }
      const path = this.cmd('move', wp.x, wp.y) || [];
      if (isClick && path.length) { const e = path[path.length - 1]; this.clickMarker(e.x, e.y, 0x3a2717); }
    }

    updateCursor(p) {
      if (!this.world.started) return;
      const wp = this.pointerWorld(p);
      const foe = !wp.mini && this.world.enemyAt(this.myTeam, wp.x, wp.y);
      const want = foe ? 'crosshair' : 'default';
      if (this.cursor !== want) { this.cursor = want; this.input.setDefaultCursor(want); }
    }

    playerCast(key) {
      if (!this.world.started || this.world.over) return;
      const wp = this.pointerWorld(this.input.activePointer);
      let r;
      if (this.mode === 'guest') { r = this.world.checkCast(this.player, key); if (r === 'ok') this.cmd('cast', key, wp.x, wp.y); }
      else r = this.cmd('cast', key, wp.x, wp.y);
      const msg = { locked: '6레벨에 열립니다', cooldown: '아직 다시 쓸 수 없습니다', mana: '마나가 부족합니다', rooted: '묶여서 움직일 수 없습니다', stunned: '기절했습니다', silenced: '침묵 상태라 기술을 쓸 수 없습니다', taunted: '도발당해서 기술을 쓸 수 없습니다', busy: '', dead: '' }[r];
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

    // ── 효과 ───────────────────────────────────────────
    // 전투 세계(units.js)가 부르는 효과. 방장이면 친구들에게도 보냅니다.
    fx(name, ...args) {
      if (this.hostSync) this.hostSync.pushFx([name, ...args]);
      this.playFx([name, ...args]);
    }

    playFx([name, ...a]) {
      if (name === 'text') this.floatText(...a);
      else if (name === 'burst') this.burst(...a);
      else if (name === 'slash') {
        const byId = (id) => this.world.units.find((u) => u.id === id);
        const u = byId(a[0]), t = byId(a[1]);
        if (u && t) this.slashFx(u, t);
      }
    }

    // forIds: 이 영웅들에게만 보임 (없으면 모두), redFor: 이 영웅에게는 빨간색
    floatText(x, y, text, color, size, forIds, redFor) {
      if (forIds && (!this.player || !forIds.includes(this.player.id))) return;
      if (redFor && this.player && redFor === this.player.id) color = '#b0402c';
      if (this.floatCount > 50) return;
      this.floatCount++;
      const t = this.mainOnly(this.add.text(x, y, text, {
        fontFamily: '"Nanum Pen Script", "Gowun Batang", serif', fontSize: `${size || 22}px`, color: color || '#3a2717',
        stroke: '#efe2bd', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(45));
      this.tweens.add({ targets: t, y: y - 34, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => { t.destroy(); this.floatCount--; } });
    }

    burst(x, y, r, color, ringOnly) {
      const ring = this.mainOnly(this.add.circle(x, y, r).setStrokeStyle(6, color, 0.9).setDepth(31));
      ring.setScale(0.5);
      this.tweens.add({ targets: ring, scale: 1.15, alpha: 0, duration: 450, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      if (ringOnly) return;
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
      if (this.world.started && !this.world.over) this.ais.forEach((a) => a.update(dt));
    }

    update(time, delta) {
      if (this.mode === 'solo') {
        let dt = (Math.min(delta, 50) / 1000) * this.timeScale;
        while (dt > 0) { const s = Math.min(dt, 0.05); this.tick(s); dt -= s; }
      } else if (this.mode === 'guest' && this.guestSync) {
        this.guestSync.smooth(Math.min(delta, 100) / 1000); // 친구: 받은 위치로 부드럽게
      } // 방장: 전투 계산은 startHostLoop 가 따로 함
      this.world.render();
      if (!this.player) return;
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
        if (t.kind !== 'tower' || !t.alive || t.team === this.myTeam || !p.alive) continue;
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

      const seen = (u) => !(w.isHidden(u) && u.team !== this.myTeam); // 투명한 적은 그리지 않음
      for (const h of w.heroes) {
        if (!h.alive || !seen(h)) continue;
        g.lineStyle(h.isPlayer ? 3.5 : 2.5, h.isPlayer ? 0x5fa04a : TEAM_HEX[h.team], 0.85);
        g.strokeEllipse(h.x, h.y + 2, 54, 22);
      }
      for (const u of w.units) {
        if (!u.alive || !seen(u)) continue;
        const s = u.st;
        if (now < s.silenceUntil) { // 침묵: 머리 위 보라색 점 세 개
          const top = u.kind === 'hero' ? 96 : u.r * 1.8 + 26;
          g.fillStyle(0x7a5ab8, 1);
          for (let i = -1; i <= 1; i++) g.fillCircle(u.x + i * 9, u.y - top, 3.2);
        }
        if (now < s.tauntUntil) { g.lineStyle(3, 0xb0402c, 0.9); g.strokeEllipse(u.x, u.y + 2, u.r * 3.2, u.r * 1.5); }
        if (now < s.stunUntil) {
          // 기절: 머리 위에 도는 별
          for (let i = 0; i < 3; i++) {
            const a = now * 5 + (i * Math.PI * 2) / 3, top = u.kind === 'hero' ? 72 : u.r * 1.8 + 20;
            g.fillStyle(0xf3d36a, 1); g.fillCircle(u.x + Math.cos(a) * 18, u.y - top + Math.sin(a) * 6, 4);
          }
        }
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
        t.setVisible(h.alive && seen(h));
        if (h.alive) t.setText(String(h.level)).setPosition(h.x - 36, h.y - 84);
        if (h.nameTag) { h.nameTag.setVisible(h.alive && seen(h)); h.nameTag.setPosition(h.x, h.y - 92); }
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
      for (const u of w.units) {
        if (u.kind !== 'monster' || !u.alive) continue;
        md.fillStyle(0xe8d9a8, 1); md.fillCircle(u.x, u.y, u.big ? 80 : 45);
        md.lineStyle(12, 0x3a2717); md.strokeCircle(u.x, u.y, u.big ? 80 : 45);
      }
      for (const h of w.heroes) {
        if (!h.alive || h.isPlayer || !seen(h)) continue;
        md.fillStyle(TEAM_HEX[h.team], 1); md.fillCircle(h.x, h.y, 64);
        md.lineStyle(18, 0xffffff, 1); md.strokeCircle(h.x, h.y, 64);
      }
      if (p.alive) {
        md.fillStyle(0x5fa04a, 1); md.fillCircle(p.x, p.y, 76);
        md.lineStyle(24, 0xffffff, 1); md.strokeCircle(p.x, p.y, 76);
      }

      // 숲 짐승·괴수가 다시 나타나기까지 남은 시간
      for (const spot of M.monsterSpots) {
        const at = w.monsterRespawn[spot.id], tx = this.campTexts[spot.id];
        const show = at !== null && at - now < 600;
        tx.setVisible(show);
        if (show) tx.setText(String(Math.ceil(at - now)));
      }
    }

    drawBar(u) {
      const b = this.bars, w = this.world;
      let bw, bh, by;
      if (u.kind === 'minion') { bw = 34; bh = 5; by = u.y - 40; }
      else if (u.kind === 'hero') { bw = 66; bh = 8; by = u.y - 88; }
      else if (u.kind === 'tower') { bw = 76; bh = 7; by = u.y - 100; }
      else if (u.kind === 'monster') { bw = u.big ? 100 : 46; bh = u.big ? 8 : 6; by = u.y - (u.big ? u.r * 2.2 : 52); }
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

    // ── 영웅 고르기 화면 ──────────────────────────────
    setupSelect() {
      const box = $('pick');
      this.pick = { hero: 'sea', lane: 'mid' };
      box.innerHTML = IR.HERO_ORDER.map((k) => {
        const d = IR.HEROES[k];
        return `<button class="pick" data-hero="${k}"><img src="${IR.heroPortraits[d.tex]}" alt=""><b class="pen">${d.name}</b><small>${d.role} · ${d.ranged ? '원거리' : '근거리'}</small></button>`;
      }).join('');
      const refresh = () => {
        const d = IR.HEROES[this.pick.hero];
        box.querySelectorAll('.pick').forEach((b) => {
          b.classList.toggle('on', b.dataset.hero === this.pick.hero);
          b.classList.toggle('taken', !!(this.lobby && this.lobby.isTaken(b.dataset.hero)));
        });
        document.querySelectorAll('[data-lane]').forEach((b) => b.classList.toggle('on', b.dataset.lane === this.pick.lane));
        $('pick-info').innerHTML = `<b>${d.name}</b> — ${d.intro}<br>` +
          ['Q', 'W', 'E', 'R'].map((k) => `<span class="sk"><b>${k}</b> ${d.skills[k].name}</span>`).join(' ');
      };
      this.refreshPick = refresh;
      box.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => {
        if (this.lobby && this.lobby.isTaken(b.dataset.hero)) return; // 친구가 이미 고른 영웅
        this.pick.hero = b.dataset.hero; this.pick.lane = IR.HEROES[b.dataset.hero].lane; refresh();
        if (this.lobby) this.lobby.onPick();
      }));
      document.querySelectorAll('[data-lane]').forEach((b) => b.addEventListener('click', () => {
        this.pick.lane = b.dataset.lane; refresh();
        if (this.lobby) this.lobby.onPick();
      }));
      document.querySelectorAll('[data-diff]').forEach((btn) => btn.addEventListener('click', () => this.startGame(btn.dataset.diff, this.pick.hero, this.pick.lane)));
      $('again').addEventListener('click', () => location.reload());
      refresh();
    }

    // ── 화면 글자판 (HTML) ───────────────────────────────
    setupHud() {
      const p = this.player, d = p.def;
      $('me-name').textContent = d.name;
      $('me-role').textContent = `${p.team === 'dawn' ? '새벽 왕국' : '황혼 부족'} · ${d.role} · ${LANE_NAME[p.lane]}`;
      $('me-face').src = IR.heroPortraits[d.tex];
      ['Q', 'W', 'E', 'R'].forEach((k) => {
        const s = d.skills[k];
        const el = $(`slot-${k}`);
        el.querySelector('.nm').textContent = s.name;
        el.querySelector('.tip').innerHTML = `<b>${k} · ${s.name}</b><br>${s.desc}<br><small>마나 ${s.mana} · 다시 쓰기 ${s.cd}초${s.minLevel ? ` · ${s.minLevel}레벨부터` : ''}</small>`;
      });
      this.setupTeamList();
      // 아이템 칸
      $('inv').innerHTML = Array.from({ length: 6 }, (_, i) => `<div class="item" data-i="${i}"></div>`).join('');
      $('inv').querySelectorAll('.item').forEach((el) => el.addEventListener('contextmenu', (e) => { e.preventDefault(); this.sell(+el.dataset.i); }));
      $('gold-btn').addEventListener('click', () => this.toggleShop());
      $('shop-close').addEventListener('click', () => this.toggleShop(false));
      this.renderShop();
    }

    // 오른쪽 위 팀 목록 (내 팀이 위)
    setupTeamList() {
      $('teams').innerHTML = [this.myTeam, this.foeTeam].map((team) => `<div class="team ${team}"><div class="tname">${team === 'dawn' ? '새벽 왕국' : '황혼 부족'}${team === this.myTeam ? ' (우리 팀)' : ''}</div>` +
        this.world.heroesOf(team).map((h) => `<div class="mate${h.isPlayer ? ' me' : ''}" id="mate-${h.id}"><img src="${IR.heroPortraits[h.def.tex]}" alt=""><div class="mi"><div><span class="mn">${h.name}</span>${h.ownerName ? ` <span class="who">${h.ownerName}</span>` : ''} <span class="lv"></span></div><div class="bar thin"><i></i></div><div class="ms"></div></div></div>`).join('') + '</div>').join('');
    }

    itemTip(id) {
      const it = IR.ITEMS[id];
      const stats = Object.keys(IR.STAT_NAMES).filter((k) => it[k]).map((k) => `${IR.STAT_NAMES[k]} +${IR.PCT_STATS[k] ? Math.round(it[k] * 100) + '%' : it[k]}`).join(', ');
      return `${it.name} — ${stats}${it.from ? ` (재료: ${IR.ITEMS[it.from].name})` : ''}`;
    }

    toggleShop(force) {
      if (!this.player) return;
      const el = $('shop');
      const open = force === undefined ? el.classList.contains('hide') : force;
      el.classList.toggle('hide', !open);
      if (open) this.renderShop();
    }

    renderShop() {
      const p = this.player, w = this.world;
      if (!p) return;
      const inBase = w.inBase(p);
      $('shop-where').textContent = inBase ? '기지 안 · 살 수 있어요' : '기지에서만 살 수 있어요 (B 귀환)';
      $('shop-where').classList.toggle('warn', !inBase);
      $('shop-cols').innerHTML = IR.ITEM_CATS.map((cat) => `<div class="col"><h4 style="color:${CAT_COLOR[cat]}">${cat}</h4>` +
        Object.keys(IR.ITEMS).filter((id) => IR.ITEMS[id].cat === cat).map((id) => {
          const it = IR.ITEMS[id], price = w.priceOf(p, id), owned = p.items.includes(id);
          const can = inBase && p.gold >= price && !owned;
          return `<button class="buy${it.done ? ' done' : ''}${owned ? ' owned' : ''}" data-id="${id}" ${can ? '' : 'disabled'} title="${this.itemTip(id)}"><span>${it.name}</span><b>${owned ? '보유' : price}</b></button>`;
        }).join('') + '</div>').join('');
      $('shop-cols').querySelectorAll('.buy').forEach((b) => b.addEventListener('click', () => {
        const r = w.checkBuy(p, b.dataset.id);
        if (r === 'ok') this.cmd('buy', b.dataset.id);
        const msg = { far: '기지에서만 살 수 있어요', gold: '금화가 부족해요', full: '아이템 칸이 가득 찼어요 (오른쪽 클릭으로 팔기)', boots: '신발(이동)은 하나만 가질 수 있어요' }[r];
        if (msg) this.toast(msg);
      }));
      this.shopKey = `${inBase}|${Math.floor(p.gold / 10)}|${p.items.join()}`;
    }

    sell(i) {
      const p = this.player, id = p.items[i];
      if (!id) return;
      if (this.world.inBase(p)) { this.cmd('sell', i); this.toast(`${IR.ITEMS[id].name}을(를) 팔았습니다 (+${Math.round(IR.ITEMS[id].cost * 0.6)}금)`); }
      else this.toast('기지에서만 팔 수 있어요');
    }

    updateHud() {
      const w = this.world, p = this.player, now = w.time;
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
        el.querySelector('.cd').style.height = locked ? '100%' : `${Math.min(1, left / (s.cd * (1 - (p.cdr || 0)))) * 100}%`;
        el.querySelector('.cdt').textContent = locked ? `${s.minLevel}Lv` : left > 0 ? Math.ceil(left) : '';
      });
      $('gold').textContent = Math.floor(p.gold);
      const buffs = Object.values(p.buffs).filter((b) => b.label).map((b) => `${b.label} ${Math.ceil(b.until - now)}초`);
      if (p.key === 'jar') buffs.unshift(p.mask === 'attack' ? '공격 가면' : '방어 가면');
      $('buffs').textContent = buffs.join(' · ');
      const invKey = p.items.join();
      if (invKey !== this.invKey) {
        this.invKey = invKey;
        $('inv').querySelectorAll('.item').forEach((el, i) => {
          const id = p.items[i];
          el.textContent = id ? IR.ITEMS[id].name.slice(0, 2) : '';
          el.style.background = id ? CAT_COLOR[IR.ITEMS[id].cat] : '';
          el.title = id ? `${this.itemTip(id)}\n오른쪽 클릭: 팔기 (기지 안)` : '빈 칸';
          el.classList.toggle('full', !!id);
        });
      }
      for (const h of w.heroes) {
        const row = $(`mate-${h.id}`);
        if (!row) continue;
        row.querySelector('.lv').textContent = h.level;
        row.querySelector('.bar i').style.width = h.alive ? `${(h.hp / h.maxHp) * 100}%` : '0%';
        row.classList.toggle('dead', !h.alive);
        const ai = this.ais.find((a) => a.h === h);
        row.querySelector('.ms').textContent = !h.alive ? `부활 ${Math.ceil(h.respawnAt - now)}초` :
          `${h.heroKills}/${h.deaths}/${h.assists}${ai && !h.human ? ' · ' + ai.status : h.human && !h.isPlayer ? ' · 친구' : ''}`;
      }
      if (!$('shop').classList.contains('hide')) {
        const key = `${w.inBase(p)}|${Math.floor(p.gold / 10)}|${p.items.join()}`;
        if (key !== this.shopKey) this.renderShop();
      }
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
      el.className = 'toast' + (kind ? ' ' + kind : '');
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

  IR.GameScene = GameScene;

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
