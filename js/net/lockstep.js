// ===== Online battle sync: deterministic lockstep =====
// Both devices run the SAME simulation (same seed, same stage, same card stats sent at start). Nothing about the
// world is sent — only player commands (place / sell / rotate / trap / donut / factory / skill / zombie deploy).
// Time is cut into turns of TURN fixed steps (6 × 1/60 s = 0.1 s). A command tapped during turn k is scheduled for
// turn k + DELAY on BOTH devices; a device only starts turn k once it has the other player's command list for k.
// Every 15 turns (1.5 s) both sides exchange a hash of the game state. On a mismatch the host sends its full state
// (js/net/snapshot.js) and the guest takes it over → self-healing; the parts that differed are logged (localStorage rkz_desync).
(function () {
  const UI = RK.UI;
  const TURN = 6, DELAY = 3, CHECK = 15, HIST = 300;   // state check every 1.5 s; keep 30 s of turns for replay

  const LS = {
    // ---- a command from this device's UI: validate for instant feedback, then queue it ----
    local(name, a) {
      const b = this.b;
      if (b.result || b.state === 'ended') return null;
      if (!this.mayIssue(name, a, this.me)) return null;
      switch (name) {
        case 'place': { const p = b.players[a.pid], card = p && p.cards.find(c => c.id === a.id); if (!card) return null; const chk = b.canPlace(card, a.r, a.c, p); if (!chk.ok) { UI.toast(chk.why); return null; } break; }
        case 'trap': { const bag = b.players[a.pid].trapBag; if (!(bag[a.id] > 0)) { UI.toast('ไม่มีกับดักนี้ในกระเป๋า'); return null; } if (b.donuts < RK.Data.traps[a.id].cost) { UI.toast('โดนัทไม่พอ'); return null; } break; }
        case 'donut': { if (!a.d || a.d.collected || a.d.pending) return false; a.d.pending = true; a = { did: a.did }; break; }
        case 'skill': if (b.skill.gauge < 1) { UI.toast('เกจสกิลยังไม่เต็ม'); return false; } break;
        case 'factory': { const u = b.units.find(u => u.uid === a.uid), next = u && RK.Data.config.factoryLevels[u.level + 1]; if (!next) return false; if (b.donuts < next.upgradeCost) { UI.toast('โดนัทไม่พอสำหรับอัปเกรด'); return false; } break; }
        case 'zdeploy': { const v = b.vs, info = RK.Data.vsZombies[a.zid]; if (!info || v.brain < info.brain || (v.zcd[a.zid] || 0) > 0) { UI.toast('Brain Energy ไม่พอ / ยังไม่พร้อม'); return false; } break; }
      }
      this.pending.push([name, a]);
      if (name === 'place') this.ghosts.push({ r: a.r, c: a.c, id: a.id, pid: a.pid, until: this.turn + this.delay + 3 });
      if (name === 'sell') return 0;
      return true;
    },
    // who may do what: CO-OP — only for your own player; VS — bear commands from the bear player, deploys from the zombie player
    mayIssue(name, a, who) {
      const b = this.b;
      if (b.mode === 'vs' && name !== 'speed') { const side = who === this.me ? this.side : (this.side === 'bear' ? 'zombie' : 'bear'); return name === 'zdeploy' ? side === 'zombie' : side === 'bear'; }
      if (name === 'speed') return who === this.me ? this.isHost : !this.isHost;   // only the room owner changes ×1/×2
      if ('pid' in a) return a.pid === (who === this.me ? this.pid : 1 - this.pid);   // cards/skills: your own hand
      return true;   // CO-OP field is shared: either player may sell / rotate / upgrade ANY unit
    },
    exec(name, a, origin) {
      const b = this.b, unit = () => b.units.find(u => u.uid === a.uid && !u.dying);
      if (!this.mayIssue(name, a, origin)) return;
      switch (name) {
        case 'place': { const p = b.players[a.pid], card = p && p.cards.find(c => c.id === a.id); if (card) b.place(card, a.r, a.c, a.pid); break; }
        case 'sell': { const u = unit(); if (u) b.sell(u); break; }
        case 'rotate': { const u = unit(); if (u) b.rotate(u); break; }
        case 'trap': b.placeTrap(a.id, a.r, a.c, a.pid); break;
        case 'donut': { const d = b.donutItems.find(d => d.donutId === a.did); if (d) b.collectDonut(d); break; }
        case 'factory': { const u = unit(); if (u) b.upgradeFactory(u); break; }
        case 'skill': b.useSkill(a.key, a.row, a.pid); break;
        case 'zdeploy': b.vsDeploy(a.zid, a.row); break;
        case 'cashout': b.cashOut(); break;
        case 'speed': b.speed = a.v === 3 ? 3 : a.v === 2 ? 2 : 1; b.banner = { text: `ความเร็ว ×${b.speed}`, sub: 'เจ้าของห้องปรับความเร็ว', t: 1.2, final: false }; break;
      }
    },
    // ---- called by Battle.update once per fixed step ----
    // called by Battle.update once per fixed step. If this device has fallen behind (it was hidden, or its frames
    // hitched), it runs extra steps — up to 5× speed — until it is back in step with the other device.
    // Short waits for a packet still in flight would otherwise be lost time, slowing BOTH devices below real time;
    // that time is kept as `debt` (max 0.5 s — a long wait must not fast-forward the game) and repaid with extra steps.
    // Keeps both devices on the same turn in real time (≤ ~0.1 s apart), so a placed unit shows up on both screens at the
    // same moment and donut / gold numbers match: the device that is AHEAD holds this step, the one BEHIND runs extra
    // steps (up to 5× speed). Short waits for a packet in flight are kept as `debt` (max 0.5 s) and repaid.
    tick(dt) {
      if (this.closed) return;
      if (this.estRemote() - this.turn < -1.2 && this.rTurn >= 0) { this.held = (this.held || 0) + dt; return; }   // ahead → wait for the other device
      if (!this.one(dt)) { this.debt = Math.min(0.5, (this.debt || 0) + dt); return; }
      for (let extra = 0; extra < 4 && !this.b.result && (this.behind() || this.debt > 0); extra++) {
        if (!this.behind() && this.estRemote() - this.turn < -0.5) break;   // repaying debt must not push us ahead
        if (!this.one(dt)) break;
        if (this.debt > 0) this.debt = Math.max(0, this.debt - dt);
      }
    },
    estRemote() { if (this.rTurn < 0) return this.turn; const ow = (RK.Net.rtt || 0) / 200; return this.rTurn + Math.min((performance.now() - this.rAt) / 100, 1) + ow; },   // + one-way network time; never guess more than 1 turn past the last packet (other side may be paused)   // + one-way network time
    behind() { return this.estRemote() - this.turn > 1.2; },
    one(dt) {
      const b = this.b;
      if (this.closed || b.result) return false;
      if (this.step % TURN === 0) {
        const k = this.step / TURN;
        if (!(k in this.remote)) {
          // waiting for the other device. Only give up when the connection itself is dead (no packets/pings for 20 s):
          // a phone with its screen off or a slow network just makes us wait (the other side keeps sending pings)
          this.stall += dt; b.netWait = this.stall;
          if (RK.Net.state === 'closed' || RK.Net.state === 'idle') this.lost('การเชื่อมต่อกับอีกเครื่องขาด');
          return false;
        }
        this.stall = 0; b.netWait = 0;
        // a snapshot from the host for exactly this turn boundary: take over its state before running the turn
        if (this.pendingSnap && this.pendingSnap.turn === k) { this.adoptSnap(this.pendingSnap); this.pendingSnap = null; }
        const kk = k + this.delay, pkt = { t: 'turn', mid: this.matchId, k: kk, c: this.pending };
        this.mine[kk] = this.pending; this.pending = [];
        if (k % CHECK === 0) { const h = this.hash(); this.hashes[k] = h; this.parts[k] = this.partHash(); pkt.hk = k; pkt.h = h; pkt.hp = this.parts[k]; this.compare(k); }
        this.log[kk] = pkt; if (kk > 6000) delete this.log[kk - 6000];   // last ~10 min kept for resending after a reconnect
        RK.Net.send(pkt);
        // host: devices disagreed → send the whole state as it is at this boundary (before this turn's commands)
        if (this.isHost && this.snapAt && k >= this.snapAt) { this.snapAt = 0; this.snapTurn = k; RK.Net.send({ t: 'snap', mid: this.matchId, turn: k, data: RK.Snapshot.take(b) }); this.resyncs++; }
        // host's commands first, then the guest's — same order on both devices
        const mine = (this.mine[k] || []).map(c => [c, this.me]), theirs = this.remote[k].map(c => [c, this.them]);
        const list = this.isHost ? mine.concat(theirs) : theirs.concat(mine);
        this.hist[k] = list; delete this.hist[k - HIST];
        this.run(list);
        delete this.mine[k]; delete this.remote[k];
        this.turn = k;
        if (this.ghosts.length) this.ghosts = this.ghosts.filter(g => g.until > k && !b.grid.cells[g.r][g.c].occupied);
      }
      b.stepCore(dt); this.step++;
      return true;
    },
    run(list) {
      for (const [[name, a], origin] of list) {
        this.applying = true; UI.mute = origin !== this.me;
        try { this.exec(name, a, origin); } catch (e) { console.error('net cmd', name, e); } finally { this.applying = false; UI.mute = false; }
      }
    },
    // guest: replace the state with the host's (taken at the start of turn T), then re-run the turns already played since
    adoptSnap(S) {
      const b = this.b, curTurn = this.turn, curStep = this.step, started = curStep > S.turn * TURN;
      RK.Snapshot.apply(b, S.data);
      if (started) {
        UI.mute = true;
        try {
          for (let k = S.turn; k <= curTurn; k++) {
            if (!this.hist[k]) break;
            this.run(this.hist[k]);
            const steps = k < curTurn ? TURN : curStep - curTurn * TURN;
            for (let i = 0; i < steps; i++) b.stepCore(1 / 60);
          }
        } finally { UI.mute = false; }
      }
      this.desync = false; this.resyncs++;
      for (const k in this.hashes) if (+k >= S.turn) delete this.hashes[k];
      b.banner = { text: 'ซิงค์ข้อมูลใหม่แล้ว ✓', sub: 'สองเครื่องตรงกันแล้ว', t: 1.2, final: false };
    },
    receiveSnap(m) {
      if (this.isHost || this.closed) return;
      if (m.turn > this.turn || (m.turn === this.turn && this.step === m.turn * TURN)) this.pendingSnap = m;   // not reached yet: adopt at that boundary
      else if (this.hist[m.turn]) this.adoptSnap(m);
      else console.warn('snapshot too old', m.turn, this.turn);
    },
    // per-part hashes — when devices disagree, the log says WHICH part (units / zombies / donuts …) went different
    partHash() {
      const b = this.b, h = list => { let x = 17; for (const v of list) x = (Math.imul(x, 31) + (Math.round(v * 100) | 0)) | 0; return x; };
      return { donuts: h([b.donuts]), base: h([b.baseHp]), time: h([b.t]), rng: h([RK.RNG._s | 0]), wave: h([b.waveIdx, b.waves.length, b.queue.length]),
        units: h(b.units.flatMap(u => [u.uid, u.hp, u.facing, u.row, u.col])), zombies: h(b.zombies.flatMap(z => [z.uid, z.hp, z.x, z.row])),
        proj: h([b.projectiles.length]), traps: h(b.traps.flatMap(t => [t.uid, t.uses || 0])), cd: h(b.players.flatMap(p => Object.values(p.cd))) };
    },
    hash() {
      const b = this.b; let h = 17;
      const mix = v => { h = (Math.imul(h, 31) + (Math.round(v * 100) | 0)) | 0; };
      mix(b.donuts); mix(b.baseHp); mix(b.t); mix(RK.RNG._s | 0); mix(b.units.length); mix(b.zombies.length);
      for (const u of b.units) { mix(u.uid); mix(u.hp); mix(u.facing); }
      for (const z of b.zombies) { mix(z.uid); mix(z.hp); mix(z.x); mix(z.row); }
      if (b.vs) { mix(b.vs.brain); mix(b.vs.zBase); }
      return h;
    },
    compare(k) {
      if (!(k in this.hashes) || !(k in this.rhashes)) return;
      if (this.hashes[k] === this.rhashes[k]) { if (this.desync && k > this.desync) this.desync = false; }   // healed
      else if (this.isHost && this.snapTurn != null && k < this.snapTurn + 2 * CHECK) { /* hashes the guest computed before it adopted our snapshot */ }
      else {
        const mine = this.parts[k] || {}, theirs = this.rparts[k] || {}, diff = Object.keys(mine).filter(p => mine[p] !== theirs[p]);
        console.warn('online desync at turn', k, 'parts:', diff);
        try { const L = JSON.parse(localStorage.getItem('rkz_desync') || '[]'); L.push({ at: new Date().toISOString(), turn: k, diff, v: RK.Data.config.version, ua: navigator.userAgent.slice(0, 90) }); localStorage.setItem('rkz_desync', JSON.stringify(L.slice(-20))); } catch (e) { }
        if (!this.desync) { this.desync = k; this.lastDiff = diff; }
        if (this.isHost && !this.snapAt) this.snapAt = this.turn + 1;   // heal: send the full state at the next turn boundary
        this.b.banner = { text: 'กำลังซิงค์ข้อมูล…', sub: 'สองเครื่องไม่ตรงกัน (' + diff.join(', ') + ') — เจ้าของห้องส่งข้อมูลให้ใหม่', t: 1.5, final: false };
      }
      delete this.hashes[k]; delete this.rhashes[k]; delete this.parts[k]; delete this.rparts[k];
    },
    take(m) { if (m.k <= this.turn && this.step > 0) return; this.rgot = Math.max(this.rgot, m.k); if (m.k - this.delay > this.rTurn) { this.rTurn = m.k - this.delay; this.rAt = performance.now(); } this.remote[m.k] = m.c || []; if (m.hk != null) { this.rhashes[m.hk] = m.h; this.rparts[m.hk] = m.hp || {}; this.compare(m.hk); } },
    resend(got) { const ks = Object.keys(this.log).map(Number).filter(k => k > got).sort((a, b) => a - b); for (const k of ks) RK.Net.send(this.log[k]); },
    lost(why) {
      if (this.closed) return; this.closed = true;
      const b = this.b; if (b.result) return;
      UI.mute = false;
      if (b.coopEndless && b.state === 'play') { b.cashedOut = true; b.lostLink = true; b.lose(); UI.toast('การเชื่อมต่อขาดเกิน 2 นาที — รับรางวัลที่สะสมไว้ครบแล้ว'); return; }
      UI.openModal({ title: 'การเชื่อมต่อขาด', w: 860, h: 440, lines: [why || 'อีกฝ่ายออกจากเกมหรืออินเทอร์เน็ตหลุด', { t: 'ต่อใหม่ไม่สำเร็จภายใน 2 นาที — เกมนี้จบโดยไม่มีผลแพ้ชนะ', size: 22, color: '#9A6A3A' }],
        buttons: [{ label: 'ออก', color: 'blue', forcePill: true, action: () => { RK.Net.close(); RK.Engine.setScene(RK.Scenes.online); } },
          { label: 'กลับห้องเดิม', color: 'green', forcePill: true, action: () => RK.Online.backToRoom() }] });
    },
    openMenu() {
      UI.openModal({ title: 'เมนู (ออนไลน์)', w: 760, h: this.b.coopEndless ? 600 : 500, lines: ['เกมออนไลน์ไม่หยุดเวลา — อีกฝ่ายยังเล่นอยู่'], customButtons: true,
        draw: (ctx, bx) => {
          const items = [['เล่นต่อ', 'green', null], ['ตั้งค่า', 'blue', () => RK.Scenes.openSettings(() => this.openMenu())], ['ออกจากห้อง', 'red', () => this.leave()]];
          if (this.b.coopEndless && this.b.state === 'play') items.splice(1, 0, ['จบเกม + รับรางวัล', 'yellow', () => UI.confirm('จบเกมและรับรางวัล?', [`ผ่านแล้ว ${this.b.potWaves} เวฟ — ทั้งสองคนได้รางวัลที่สะสมไว้`], () => this.local('cashout', {}))]);
          UI.modal._btns = items.map((it, i) => ({ label: it[0], color: it[1], action: it[2], forcePill: true, x: bx.x + (bx.w - 400) / 2, y: bx.y + 150 + i * 96, w: 400, h: 80, size: 30 }));
        } });
    },
    leave() { this.closed = true; RK.Net.send({ t: 'leave' }); RK.Net.close(); RK.Engine.setScene(RK.Scenes.online); },
    backToRoom() { this.closed = true; RK.Online.backToRoom(); }
  };

  RK.Lockstep = {
    TURN, DELAY, cur: null, early: [],
    attach(b, cfg) {
      const L = Object.create(LS);
      Object.assign(L, { b, pid: cfg.pid, side: cfg.side || null, isHost: RK.Net.role === 'host', me: 'me', them: 'them', step: 0, turn: 0, mine: {}, remote: {}, pending: [],
        hashes: {}, rhashes: {}, parts: {}, rparts: {}, hist: {}, snapAt: 0, pendingSnap: null, resyncs: 0, stall: 0, applying: false, closed: false, desync: false, matchId: cfg.matchId, log: {}, rgot: (cfg.delay || DELAY) - 1, delay: cfg.delay || DELAY, rTurn: -1, rAt: 0, ghosts: [] });
      for (let k = 0; k < L.delay; k++) { L.mine[k] = []; L.remote[k] = []; }
      this.cur = L;
      const early = this.early.filter(m => m.mid === cfg.matchId); this.early = [];
      early.forEach(m => L.take(m));
      return L;
    },
    receive(m) {
      const L = this.cur;
      if (L && !L.closed && m.mid === L.matchId) L.take(m);
      else if (!L || L.matchId !== m.mid) this.early.push(m);   // arrived before this device entered the battle
    }
  };
})();
