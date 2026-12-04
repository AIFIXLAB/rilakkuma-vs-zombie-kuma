// ===== Online connection: room codes between two devices =====
// Transport 'peer' (default): WebRTC data channel between the two devices, set up through the free public PeerJS
//   signalling server (0.peerjs.com) — no server of our own is needed, the site can stay static on Vercel.
//   The room code (6 digits) is the host's peer id ("rkzk-123456"); the guest connects to it.
// Transport 'local' (?net=local in the URL): BroadcastChannel between two tabs/windows of the same browser —
//   used by the automated tests and handy for trying online play on one computer.
// Messages are plain JSON objects { t: type, ... }. 'turn' messages go to RK.Lockstep, everything else to RK.Online.
(function () {
  const PREFIX = 'rkzk-';
  const PEERJS_URLS = ['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'];
  let peerJsPromise = null;
  function loadPeerJS() {
    if (window.Peer) return Promise.resolve();
    if (peerJsPromise) return peerJsPromise;
    peerJsPromise = new Promise((resolve, reject) => {
      let i = 0;
      const next = () => {
        if (i >= PEERJS_URLS.length) { peerJsPromise = null; return reject(new Error('โหลดระบบออนไลน์ไม่สำเร็จ — ตรวจสอบอินเทอร์เน็ต')); }
        const s = document.createElement('script'); s.src = PEERJS_URLS[i++]; s.async = true;
        s.onload = () => window.Peer ? resolve() : next(); s.onerror = next;
        document.head.appendChild(s);
      };
      next();
    });
    return peerJsPromise;
  }
  const peerOpts = () => ({ debug: 1, config: { iceServers: (RK.Data.config.online || {}).iceServers || [{ urls: 'stun:stun.l.google.com:19302' }] } });
  const genCode = () => String(Math.floor(100000 + Math.random() * 900000));
  const ERR = {
    'peer-unavailable': 'ไม่พบห้องนี้ — ตรวจรหัสอีกครั้ง หรือให้เจ้าของห้องเปิดห้องค้างไว้',
    network: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจสอบอินเทอร์เน็ต', 'server-error': 'เซิร์ฟเวอร์จับคู่ขัดข้อง ลองใหม่อีกครั้ง',
    'socket-error': 'การเชื่อมต่อขัดข้อง ลองใหม่อีกครั้ง', 'socket-closed': 'การเชื่อมต่อถูกปิด', 'browser-incompatible': 'เบราว์เซอร์นี้ไม่รองรับการเล่นออนไลน์ (WebRTC)',
    'webrtc': 'เชื่อมต่อตรงกับอีกเครื่องไม่ได้ (เครือข่ายอาจปิดกั้น) — ลองเปลี่ยน Wi-Fi/ใช้ 4G'
  };

  const Net = RK.Net = {
    state: 'idle',            // idle | starting | hosting | joining | connected | reconnecting | closed
    RECONNECT_MS: 120000, rtt: 0, dropAt: 0, _redialAt: 0, wasConnected: false,
    role: null, code: null, kind: null, peer: null, conn: null, bc: null, lastRx: 0, _hb: null, _tries: 0, forceLocal: false,
    transport() { return this.forceLocal || /[?&]net=local/.test(location.search) ? 'local' : 'peer'; },
    connected() { return this.state === 'connected'; },
    // events go to RK.Online.onNet(ev, data): hosting / connected / closed / error
    emit(ev, data) { if (RK.Online && RK.Online.onNet) RK.Online.onNet(ev, data); },
    receive(m) {
      if (!m || typeof m !== 'object') return;
      this.lastRx = performance.now();
      if (m.t === '__c') {   // a chunk of a big message (see send): reassemble, then handle the whole message
        const b = this._chunks[m.id] || (this._chunks[m.id] = []); b[m.i] = m.s;
        if (b.filter(x => x != null).length === m.n) { delete this._chunks[m.id]; let whole; try { whole = JSON.parse(b.join('')); } catch (e) { return console.warn('bad chunked message'); } this.receive(whole); }
        return;
      }
      if (m.t === 'ping') { if (m.ts) this._send1({ t: 'pong', ts: m.ts }); return; }
      if (m.t === 'pong') { const r = performance.now() - m.ts; if (r >= 0 && r < 5000) this.rtt = this.rtt ? this.rtt * 0.7 + r * 0.3 : r; return; }
      if (m.t === '__bye') return this._lost();
      if (m.t === 'full') { this.close(); return this.emit('error', 'ห้องนี้มีผู้เล่นครบ 2 คนแล้ว'); }
      if (m.t === 'turn') return RK.Lockstep.receive(m);
      if (RK.Online && RK.Online.onMsg) RK.Online.onMsg(m);
    },
    // Big messages (team data at match start ≈ 20 KB) are split into 8 KB chunks: some browser pairs (e.g. Safari ↔
    // Chrome) fail to deliver single WebRTC messages above ~16 KB, which froze the match at "waiting for the other device".
    CHUNK: 8000, _chunks: {}, _cid: 0,
    send(m) {
      try {
        const raw = JSON.stringify(m);
        if (raw.length > this.CHUNK) {
          const id = Date.now().toString(36) + '-' + (this._cid++), n = Math.ceil(raw.length / this.CHUNK);
          for (let i = 0; i < n; i++) this._send1({ t: '__c', id, i, n, s: raw.slice(i * this.CHUNK, (i + 1) * this.CHUNK) });
          return;
        }
        this._send1(m);
      } catch (e) { console.warn('send failed', e); }
    },
    _send1(m) {
      if (this.bc) this.bc.postMessage({ from: this.role, m });
      else if (this.conn && this.conn.open) this.conn.send(m);
    },
    // heartbeat runs on the engine's worker ticker, so it keeps going while the tab is hidden / the phone screen is off
    LOST_MS: 20000, _lastPing: 0,
    _heartbeat() { this.lastRx = performance.now(); this._lastPing = 0; },
    _beat(now) {
      if (this.state === 'reconnecting') {
        if (now - this.dropAt > this.RECONNECT_MS) return this._lost();
        if (this.role === 'guest' && now > this._redialAt) { this._redialAt = now + 3000; this._redial(); }
        return;
      }
      if (this.state !== 'connected') return;
      if (now - this._lastPing > 1000) { this._lastPing = now; this._send1({ t: 'ping', ts: now }); }
      if (now - this.lastRx > this.LOST_MS) this._drop('silent');
    },
    // the link broke (network blip, phone app switched, Wi-Fi ↔ 4G …): keep the room and the game, reconnect for up to 2 min.
    // The guest re-dials the host's room id every 3 s; the host keeps the room open and accepts the guest again.
    _drop(why) {
      if (this.state !== 'connected') return;
      console.warn('online link dropped:', why);
      this.state = 'reconnecting'; this.dropAt = performance.now(); this._redialAt = this.dropAt + 500;
      const c = this.conn; this.conn = null; try { if (c) c.close(); } catch (e) { }
      this.emit('dropped');
    },
    _redial() {
      if (this.kind === 'local') { this._send1({ t: '__hello' }); return; }
      if (!window.Peer) return;
      try { if (this.peer) this.peer.destroy(); } catch (e) { }
      const peer = this.peer = new window.Peer(peerOpts());
      peer.on('open', () => { if (this.peer !== peer || this.state !== 'reconnecting') return; this._bind(peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' })); });
      peer.on('error', () => { });   // keep trying until RECONNECT_MS
    },
    _connected() {
      const re = this.state === 'reconnecting';
      this.state = 'connected'; this.wasConnected = true; this._heartbeat(); this.emit('connected', { re });
    },
    _lost() { if (this.state === 'closed' || this.state === 'idle') return; this.state = 'closed'; this.emit('closed'); },

    // ---------------- host: create a room ----------------
    // fixed = a code the player chose (save transfer): never swapped for a random one
    async host(fixed) {
      this.close(); this.role = 'host'; this.kind = this.transport(); this.state = 'starting'; this._tries = 0; this._fixed = !!fixed;
      if (this.kind === 'local') return this._hostLocal(fixed || genCode());
      try { await loadPeerJS(); } catch (e) { this.state = 'idle'; return this.emit('error', e.message); }
      this._hostPeer(fixed || genCode());
    },
    _hostPeer(code) {
      this.code = code;
      const peer = this.peer = new window.Peer(PREFIX + code, peerOpts());
      peer.on('open', () => { if (this.peer !== peer) return; this.state = 'hosting'; this.emit('hosting', code); });
      peer.on('connection', c => {
        if (this.conn && this.conn.open && this.state === 'connected') { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 400); }); return; }
        this._bind(c);
      });
      peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) try { peer.reconnect(); } catch (e) { } });   // lost the signalling server only
      peer.on('error', e => {
        if (this.peer !== peer) return;
        if (e.type === 'unavailable-id' && this._fixed) { this.close(); return this.emit('error', 'รหัสนี้มีคนใช้อยู่ตอนนี้ — สุ่มรหัสใหม่หรือรอสักครู่'); }
        if (e.type === 'unavailable-id' && this._tries++ < 5) { peer.destroy(); return this._hostPeer(genCode()); }
        if ((this.state === 'connected' || this.state === 'reconnecting') && e.type !== 'unavailable-id') return;   // data channel still fine / host keeps waiting
        this.emit('error', ERR[e.type] || ('ผิดพลาด: ' + e.type));
      });
    },
    _hostLocal(code) {
      this.code = code; const bc = this.bc = new BroadcastChannel(PREFIX + code);
      bc.onmessage = e => {
        const d = e.data; if (!d || d.from === 'host') return;
        if (d.m && d.m.t === '__hello') { if (this.state === 'connected') return; this.send({ t: '__welcome' }); this._connected(); return; }
        if (d.m && d.m.t === '__bye') return this._lost();
        this.receive(d.m);
      };
      this.state = 'hosting'; setTimeout(() => this.emit('hosting', code), 0);
    },

    // ---------------- guest: join with a code ----------------
    async join(code) {
      this.close(); this.role = 'guest'; this.kind = this.transport(); this.state = 'joining'; this.code = code;
      const timeout = setTimeout(() => { if (this.state === 'joining') { this.close(); this.emit('error', ERR['peer-unavailable']); } }, this.kind === 'local' ? 4000 : 20000);
      if (this.kind === 'local') {
        const bc = this.bc = new BroadcastChannel(PREFIX + code);
        bc.onmessage = e => {
          const d = e.data; if (!d || d.from === 'guest') return;
          if (d.m && d.m.t === '__welcome') { if (this.state !== 'joining' && this.state !== 'reconnecting') return; clearTimeout(timeout); this._connected(); return; }
          if (d.m && d.m.t === '__bye') return this._lost();
          this.receive(d.m);
        };
        this.send({ t: '__hello' });
        return;
      }
      try { await loadPeerJS(); } catch (e) { clearTimeout(timeout); this.state = 'idle'; return this.emit('error', e.message); }
      if (this.state !== 'joining') return;
      const peer = this.peer = new window.Peer(peerOpts());
      peer.on('open', () => { if (this.peer !== peer) return; this._bind(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }), timeout); });
      peer.on('disconnected', () => { if (this.peer === peer && !peer.destroyed) try { peer.reconnect(); } catch (e) { } });
      peer.on('error', e => {
        if (this.peer !== peer) return;
        if (this.state === 'connected' || this.state === 'reconnecting') return;
        clearTimeout(timeout); this.emit('error', ERR[e.type] || ('ผิดพลาด: ' + e.type));
      });
    },
    _bind(c, timeout) {
      this.conn = c;
      c.on('open', () => { if (this.conn !== c) return; if (timeout) clearTimeout(timeout); this._connected(); });
      c.on('data', d => { if (this.conn === c) this.receive(d); });
      c.on('close', () => { if (this.conn === c) this._drop('closed'); });
      c.on('error', () => { if (this.conn === c) this._drop('error'); });
    },

    close() {
      this._chunks = {};
      if (this.state === 'connected') this.send({ t: '__bye' });
      this.wasConnected = false;
      try { if (this.conn) this.conn.close(); } catch (e) { }
      try { if (this.peer) this.peer.destroy(); } catch (e) { }
      try { if (this.bc) this.bc.close(); } catch (e) { }
      this.conn = null; this.peer = null; this.bc = null; this.state = 'idle'; this.code = null;
    }
  };
  RK.Ticker.add(now => Net._beat(now));
  window.addEventListener('pagehide', e => { if (!e.persisted && Net.state === 'connected') Net.send({ t: '__bye' }); });   // real close only, not app switching
})();
