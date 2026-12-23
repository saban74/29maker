// 잉크로드 - 인터넷 연결 (4단계)
// 방장(방을 만든 사람)의 브라우저가 "게임 서버" 역할을 합니다.
//   - 방장: 방 코드를 만들고 기다림. 친구들의 입력을 받아 전투를 계산하고, 화면 상태를 보내 줌
//   - 친구: 방 코드로 방장에게 연결. 클릭·키 입력을 보내고, 받은 상태를 그려 줌
// 브라우저끼리 직접 잇는 데는 PeerJS(WebRTC)를 씁니다. 처음 서로를 찾을 때만
// PeerJS 무료 안내 서버(0.peerjs.com)를 거치고, 그 뒤 게임 데이터는 브라우저끼리 바로 오갑니다.
// 주소 끝에 ?peer=localhost:9000 을 붙이면 다른 안내 서버를 씁니다 (시험용).
window.IR = window.IR || {};

(function (IR) {
  const PREFIX = 'inkroad-v1-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 O·0·I·1 은 뺌

  function peerOptions() {
    const q = new URLSearchParams(location.search).get('peer');
    const opts = { debug: 0 };
    if (q) {
      const [host, port] = q.split(':');
      Object.assign(opts, { host, port: +(port || 9000), path: '/', secure: false });
    }
    return opts;
  }

  function makeCode() {
    let s = '';
    for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }

  const ERRORS = {
    'peer-unavailable': '그 코드의 방을 찾을 수 없어요. 코드를 다시 확인해 주세요.',
    network: '안내 서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.',
    'server-error': '안내 서버에 연결할 수 없어요. 잠시 뒤 다시 해 주세요.',
    'browser-incompatible': '이 브라우저는 온라인 대전을 지원하지 않아요. 크롬이나 엣지를 써 주세요.',
    'socket-error': '안내 서버와 연결이 끊겼어요.',
  };

  class Net {
    constructor() {
      this.peer = null;
      this.isHost = false;
      this.conns = new Map(); // 방장: 친구 id → 연결
      this.hostConn = null;   // 친구: 방장과의 연결
      this.listeners = {};
      this.id = null;
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }

    // 방 만들기 → 방 코드를 돌려줌
    host() {
      this.isHost = true;
      const tryOnce = (left) => new Promise((resolve, reject) => {
        const code = makeCode();
        const peer = new Peer(PREFIX + code, peerOptions());
        let opened = false;
        peer.on('open', () => { opened = true; this.peer = peer; this.id = 'host'; this.code = code; resolve(code); });
        peer.on('error', (e) => {
          if (!opened && e.type === 'unavailable-id' && left > 0) { peer.destroy(); tryOnce(left - 1).then(resolve, reject); return; }
          if (!opened) reject(new Error(ERRORS[e.type] || `연결 오류 (${e.type})`));
          else this.emit('error', ERRORS[e.type] || `연결 오류 (${e.type})`);
        });
        peer.on('connection', (conn) => this.acceptGuest(conn));
        peer.on('disconnected', () => { if (opened && !peer.destroyed) peer.reconnect(); });
      });
      return tryOnce(3);
    }

    acceptGuest(conn) {
      conn.on('open', () => {
        if (this.conns.size >= 5 || this.locked) { conn.send({ t: 'full', why: this.locked ? '이미 경기가 시작됐어요.' : '방이 가득 찼어요.' }); setTimeout(() => conn.close(), 300); return; }
        this.conns.set(conn.peer, conn);
        this.emit('join', conn.peer);
      });
      conn.on('data', (msg) => this.emit('msg', conn.peer, msg));
      const gone = () => { if (this.conns.delete(conn.peer)) this.emit('leave', conn.peer); };
      conn.on('close', gone);
      conn.on('error', gone);
    }

    // 방 들어가기
    join(code) {
      this.isHost = false;
      code = String(code || '').trim().toUpperCase();
      return new Promise((resolve, reject) => {
        const peer = new Peer(peerOptions());
        let done = false;
        const fail = (msg) => { if (!done) { done = true; peer.destroy(); reject(new Error(msg)); } };
        const timer = setTimeout(() => fail('연결이 너무 오래 걸려요. 코드와 인터넷 연결을 확인해 주세요.'), 15000);
        peer.on('open', (id) => {
          this.peer = peer;
          this.id = id;
          const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
          conn.on('open', () => { clearTimeout(timer); done = true; this.hostConn = conn; this.code = code; resolve(id); });
          conn.on('data', (msg) => {
            if (msg && msg.t === 'full') { this.emit('error', msg.why); return; }
            this.emit('msg', 'host', msg);
          });
          conn.on('close', () => { if (done) this.emit('leave', 'host'); });
        });
        peer.on('error', (e) => {
          clearTimeout(timer);
          if (!done) fail(ERRORS[e.type] || `연결 오류 (${e.type})`);
          else this.emit('error', ERRORS[e.type] || `연결 오류 (${e.type})`);
        });
      });
    }

    // 친구 → 방장
    send(msg) { if (this.hostConn && this.hostConn.open) this.hostConn.send(msg); }
    // 방장 → 친구 한 명
    sendTo(id, msg) { const c = this.conns.get(id); if (c && c.open) c.send(msg); }
    // 방장 → 친구 모두
    broadcast(msg) { this.conns.forEach((c) => { if (c.open) c.send(msg); }); }

    close() { if (this.peer) this.peer.destroy(); this.peer = null; this.conns.clear(); this.hostConn = null; }
  }

  Net.makeCode = makeCode;
  IR.Net = Net;
})(window.IR);
