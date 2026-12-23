// 잉크로드 - 대기실 (4단계)
// 방 만들기 / 방 들어가기 → 팀·영웅·길 고르기 → 방장이 "경기 시작"
// 대기실 정보(누가 어느 팀에 무슨 영웅인지)는 방장이 정하고 모두에게 알려 줍니다.
//
// 주고받는 말
//   친구 → 방장 : hello(이름·영웅·길), pick(팀·영웅·길 바꾸기), cmd(경기 중 명령), ping
//   방장 → 친구 : lobby(대기실 모습), start(팀 구성), snap(경기 화면 상태), note(알림)
window.IR = window.IR || {};

(function (IR) {
  const $ = (id) => document.getElementById(id);
  const TEAM_NAME = { dawn: '새벽 왕국', dusk: '황혼 부족' };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  class Lobby {
    constructor(scene) {
      this.scene = scene;
      this.net = null;
      this.players = [];
      this.me = null;
      this.diff = 'normal';
      this.started = false;
      this.lastHeard = new Map(); // 방장: 친구별 마지막으로 소식 받은 시각
      const saved = localStorage.getItem('inkroad-name');
      $('ol-name').value = saved || `모험가${10 + Math.floor(Math.random() * 90)}`;
      $('ol-host').addEventListener('click', () => this.host());
      $('ol-join').addEventListener('click', () => this.join($('ol-code').value));
      $('ol-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') this.join($('ol-code').value); });
      $('ol-start').addEventListener('click', () => this.start());
      document.querySelectorAll('[data-odiff]').forEach((b) => b.addEventListener('click', () => {
        this.diff = b.dataset.odiff; this.broadcastLobby();
      }));
      document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => this.setMode(b.dataset.mode)));
      $('ol-leave').addEventListener('click', () => { location.href = location.pathname; });
      // 초대 주소(?room=코드)로 열었으면 '친구와 하기'로 바꾸고 코드를 채워 둠
      const room = new URLSearchParams(location.search).get('room');
      if (room) {
        this.setMode('online');
        $('ol-code').value = room.toUpperCase().slice(0, 4);
        this.status('초대받은 방 코드가 들어 있어요. 이름을 확인하고 "들어가기"를 누르세요.');
      }
    }

    // 친구에게 보낼 초대 주소 (인터넷 주소로 열었을 때만)
    inviteLink(code) {
      if (!/^https?:$/.test(location.protocol)) return '';
      const q = new URLSearchParams(location.search);
      q.delete('room');
      q.set('room', code);
      return `${location.origin}${location.pathname}?${q.toString()}`;
    }

    get inRoom() { return !!this.net && !!this.me; }
    get isHost() { return this.me === 'host'; }
    name() { return ($('ol-name').value || '모험가').trim().slice(0, 8); }

    setMode(mode) {
      if (this.inRoom) return;
      document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
      $('solo-panel').classList.toggle('hide', mode !== 'solo');
      $('online-panel').classList.toggle('hide', mode !== 'online');
    }

    status(text, bad) { $('ol-status').textContent = text; $('ol-status').classList.toggle('warn', !!bad); }

    // 다른 사람이 이미 고른 영웅인가
    isTaken(hero) { return this.inRoom && this.players.some((p) => p.hero === hero && p.id !== this.me); }

    // 내가 영웅·길을 바꿨을 때 (game.js 의 고르기 화면이 부름)
    onPick() {
      if (!this.inRoom || this.started) return;
      const { hero, lane } = this.scene.pick;
      if (this.isHost) this.applyPick('host', { hero, lane });
      else this.net.send({ t: 'pick', hero, lane });
    }

    chooseTeam(team) {
      if (!this.inRoom || this.started) return;
      if (this.isHost) this.applyPick('host', { team });
      else this.net.send({ t: 'pick', team });
    }

    // ── 방장 ───────────────────────────────────────────
    async host() {
      localStorage.setItem('inkroad-name', this.name());
      this.status('방을 만드는 중…');
      this.net = new IR.Net();
      try {
        const code = await this.net.host();
        this.me = 'host';
        const { hero, lane } = this.scene.pick;
        this.players = [{ id: 'host', name: this.name(), team: 'dawn', hero, lane }];
        this.net.on('msg', (from, m) => this.hostMsg(from, m));
        this.net.on('leave', (from) => this.guestLeft(from));
        this.net.on('error', (t) => this.status(t, true));
        this.heartbeat = setInterval(() => this.checkGuests(), 2000);
        this.showRoom(code);
      } catch (e) {
        this.net = null;
        this.status(e.message, true);
      }
    }

    hostMsg(from, m) {
      this.lastHeard.set(from, Date.now());
      if (m.t === 'hello' && !this.started) {
        const counts = { dawn: 0, dusk: 0 };
        this.players.forEach((p) => counts[p.team]++);
        const team = counts.dawn <= counts.dusk ? 'dawn' : 'dusk';
        const free = (h) => h && IR.HEROES[h] && !this.players.some((p) => p.hero === h);
        const hero = free(m.hero) ? m.hero : IR.HERO_ORDER.find(free);
        const name = String(m.name || '친구').slice(0, 8);
        this.players.push({ id: from, name, team, hero, lane: ['north', 'mid', 'south'].includes(m.lane) ? m.lane : IR.HEROES[hero].lane });
        this.scene.toast(`${name} 님이 들어왔습니다`);
        this.broadcastLobby();
      } else if (m.t === 'pick' && !this.started) {
        this.applyPick(from, m);
      } else if (m.t === 'cmd' && this.started) {
        this.scene.remoteCmd(from, m);
      }
    }

    applyPick(id, m) {
      const p = this.players.find((x) => x.id === id);
      if (!p) return;
      if (m.team && m.team !== p.team && this.players.filter((x) => x.team === m.team).length < 3) p.team = m.team;
      if (m.hero && IR.HEROES[m.hero] && !this.players.some((x) => x.hero === m.hero && x.id !== id)) p.hero = m.hero;
      if (['north', 'mid', 'south'].includes(m.lane)) p.lane = m.lane;
      this.broadcastLobby();
    }

    broadcastLobby() {
      if (!this.isHost) return;
      this.net.broadcast({ t: 'lobby', players: this.players, diff: this.diff });
      this.renderRoom();
    }

    guestLeft(id) {
      this.lastHeard.delete(id);
      if (this.started) { this.scene.friendLeft(id); return; }
      const p = this.players.find((x) => x.id === id);
      this.players = this.players.filter((x) => x.id !== id);
      if (p) this.scene.toast(`${p.name} 님이 나갔습니다`);
      this.broadcastLobby();
    }

    // 8초 동안 소식이 없는 친구는 나간 것으로 봄 (창을 그냥 닫은 경우)
    checkGuests() {
      this.net.broadcast({ t: 'ping' });
      const now = Date.now();
      for (const [id, t] of this.lastHeard) {
        if (now - t > 8000) {
          const c = this.net.conns.get(id);
          this.net.conns.delete(id);
          if (c) c.close();
          this.guestLeft(id);
        }
      }
    }

    start() {
      if (!this.isHost || this.started) return;
      this.started = true;
      this.net.locked = true;
      const setup = IR.GameScene.buildSetup(this.players, this.diff);
      this.net.broadcast({ t: 'start', setup });
      this.scene.startMatch(setup, 'host', 'host');
    }

    // ── 친구 ───────────────────────────────────────────
    async join(code) {
      code = String(code || '').trim().toUpperCase();
      if (code.length !== 4) { this.status('방 코드 4글자를 넣어 주세요.', true); return; }
      localStorage.setItem('inkroad-name', this.name());
      this.status('방에 들어가는 중…');
      this.net = new IR.Net();
      try {
        const id = await this.net.join(code);
        this.me = id;
        this.net.on('msg', (from, m) => this.guestMsg(m));
        this.net.on('leave', () => this.hostGone());
        this.net.on('error', (t) => { this.status(t, true); if (!this.players.length) { this.me = null; this.net.close(); this.net = null; } });
        this.net.send({ t: 'hello', name: this.name(), hero: this.scene.pick.hero, lane: this.scene.pick.lane });
        this.lastFromHost = Date.now();
        this.heartbeat = setInterval(() => {
          if (this.net) this.net.send({ t: 'ping' });
          if (Date.now() - this.lastFromHost > 8000) this.hostGone();
        }, 2000);
        this.showRoom(code);
      } catch (e) {
        this.net = null;
        this.status(e.message, true);
      }
    }

    guestMsg(m) {
      this.lastFromHost = Date.now();
      if (m.t === 'lobby') {
        this.players = m.players;
        this.diff = m.diff;
        const mine = this.players.find((p) => p.id === this.me);
        if (mine) { this.scene.pick.hero = mine.hero; this.scene.pick.lane = mine.lane; this.scene.refreshPick(); }
        this.renderRoom();
      } else if (m.t === 'start') {
        this.started = true;
        this.scene.startMatch(m.setup, this.me, 'guest');
      } else if (m.t === 'snap') {
        if (this.scene.guestSync) this.scene.guestSync.apply(m);
      } else if (m.t === 'note') {
        this.scene.toast(m.text, 'bad');
      }
    }

    hostGone() {
      if (this.gone) return;
      this.gone = true;
      clearInterval(this.heartbeat);
      if (this.scene.world.over) return;
      $('end-title').textContent = '연결 끊김';
      $('end-sub').textContent = '방장과의 연결이 끊겼습니다. 방장이 창을 닫았거나 인터넷이 끊겼을 수 있어요.';
      $('end-stats').innerHTML = '';
      $('again').textContent = '처음으로';
      $('start').classList.add('hide');
      $('end').classList.remove('hide');
    }

    // ── 대기실 화면 ────────────────────────────────────
    showRoom(code) {
      $('ol-connect').classList.add('hide');
      $('ol-room').classList.remove('hide');
      $('ol-codeview').textContent = code;
      const link = this.inviteLink(code);
      $('ol-invite').classList.toggle('hide', !link);
      if (link) {
        $('ol-link').value = link;
        $('ol-copy').onclick = () => {
          $('ol-link').select();
          (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
            () => { $('ol-copy').textContent = '복사됨!'; },
            () => { document.execCommand('copy'); $('ol-copy').textContent = '복사됨!'; });
        };
      }
      document.querySelectorAll('[data-mode]').forEach((b) => { b.disabled = true; });
      this.renderRoom();
    }

    renderRoom() {
      const seats = (team) => {
        const ps = this.players.filter((p) => p.team === team);
        const rows = ps.map((p) => {
          const d = IR.HEROES[p.hero];
          return `<div class="seat${p.id === this.me ? ' me' : ''}"><img src="${IR.heroPortraits[d.tex]}" alt=""><div><b>${esc(p.name)}</b>${p.id === 'host' ? ' <small>(방장)</small>' : ''}<br><small>${d.name} · ${{ north: '북쪽', mid: '가운데', south: '남쪽' }[p.lane]} 길</small></div></div>`;
        });
        for (let i = ps.length; i < 3; i++) rows.push('<div class="seat empty">빈자리 · 컴퓨터가 맡음</div>');
        const mine = this.players.find((p) => p.id === this.me);
        const btn = mine && mine.team !== team && ps.length < 3 ? `<button class="mini" data-team="${team}">이 팀으로 옮기기</button>` : '';
        return `<h4 class="${team}">${TEAM_NAME[team]}</h4>${rows.join('')}${btn}`;
      };
      $('ol-dawn').innerHTML = seats('dawn');
      $('ol-dusk').innerHTML = seats('dusk');
      document.querySelectorAll('#ol-room [data-team]').forEach((b) => b.addEventListener('click', () => this.chooseTeam(b.dataset.team)));
      $('ol-host-ctl').classList.toggle('hide', !this.isHost);
      $('ol-wait').classList.toggle('hide', this.isHost);
      document.querySelectorAll('[data-odiff]').forEach((b) => b.classList.toggle('on', b.dataset.odiff === this.diff));
      $('ol-count').textContent = `사람 ${this.players.length}명 · 컴퓨터 ${6 - this.players.length}명`;
      $('ol-diffview').textContent = this.diff === 'easy' ? '쉬움' : '보통';
      this.scene.refreshPick();
    }
  }

  IR.Lobby = Lobby;
})(window.IR);
