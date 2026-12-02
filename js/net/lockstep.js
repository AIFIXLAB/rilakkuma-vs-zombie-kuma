// ===== Online battle sync: deterministic lockstep =====
// Both devices run the SAME simulation (same seed, same stage, same card stats sent at start). Nothing about the
// world is sent — only player commands (place / sell / rotate / trap / donut / factory / skill / zombie deploy).
// Time is cut into turns of TURN fixed steps (6 × 1/60 s = 0.1 s). A command tapped during turn k is scheduled for
// turn k + DELAY on BOTH devices; a device only starts turn k once it has the other player's command list for k.
// Every 30 turns both sides exchange a hash of the game state so a desync is detected and shown (never hidden).
(function () {
  const UI = RK.UI;
  const TURN = 6, DELAY = 3;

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
      if (name === 'sell') return 0;
      return true;
    },
    // who may do what: CO-OP — only for your own player; VS — bear commands from the bear player, deploys from the zombie player
    mayIssue(name, a, who) {
      const b = this.b;
      if (b.mode === 'vs') { const side = who === this.me ? this.side : (this.side === 'bear' ? 'zombie' : 'bear'); return name === 'zdeploy' ? side === 'zombie' : side === 'bear'; }
      if ('pid' in a) return a.pid === (who === this.me ? this.pid : 1 - this.pid);
      if (a.uid != null) { const u = b.units.find(u => u.uid === a.uid); return !u || u.owner === (who === this.me ? this.pid : 1 - this.pid); }
      return true;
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
      }
    },
    // ---- called by Battle.update once per fixed step ----
    // called by Battle.update once per fixed step. If this device has fallen behind (it was hidden, or its frames
    // hitched), it runs extra steps — up to 5× speed — until it is back in step with the other device.
    // Short waits for a packet still in flight would otherwise be lost time, slowing BOTH devices below real time;
    // that time is kept as `debt` (max 0.5 s — a long wait must not fast-forward the game) and repaid with extra steps.
    tick(dt) {
      if (this.closed) return;
      if (!this.one(dt)) { this.debt = Math.min(0.5, (this.debt || 0) + dt); return; }
      for (let extra = 0; extra < 4 && !this.b.result && (this.behind() || this.debt > 0); extra++) {
        if (!this.one(dt)) break;
        if (this.debt > 0) this.debt = Math.max(0, this.debt - dt);
      }
    },
    behind() { let max = -1; for (const k in this.remote) if (+k > max) max = +k; return max > this.turn + DELAY + 1; },
    one(dt) {
      const b = this.b;
      if (this.closed || b.result) return false;
      if (this.step % TURN === 0) {
        const k = this.step / TURN;
        if (!(k in this.remote)) {
          // waiting for the other device. Only give up when the connection itself is dead (no packets/pings for 20 s):
          // a phone with its screen off or a slow network just makes us wait (the other side keeps sending pings)
          this.stall += dt; b.netWait = this.stall;
          if (RK.Net.state !== 'connected') this.lost('การเชื่อมต่อกับอีกเครื่องขาด');
          return false;
        }
        this.stall = 0; b.netWait = 0;
        const kk = k + DELAY, pkt = { t: 'turn', mid: this.matchId, k: kk, c: this.pending };
        this.mine[kk] = this.pending; this.pending = [];
        if (k % 30 === 0) { const h = this.hash(); this.hashes[k] = h; pkt.hk = k; pkt.h = h; this.compare(k); }
        RK.Net.send(pkt);
        // host's commands first, then the guest's — same order on both devices
        const mine = (this.mine[k] || []).map(c => [c, this.me]), theirs = this.remote[k].map(c => [c, this.them]);
        const list = this.isHost ? mine.concat(theirs) : theirs.concat(mine);
        for (const [[name, a], origin] of list) {
          this.applying = true; UI.mute = origin !== this.me;
          try { this.exec(name, a, origin); } catch (e) { console.error('net cmd', name, e); } finally { this.applying = false; UI.mute = false; }
        }
        delete this.mine[k]; delete this.remote[k];
        this.turn = k;
      }
      b.stepCore(dt); this.step++;
      return true;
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
      if (this.hashes[k] !== this.rhashes[k] && !this.desync) {
        this.desync = k; console.warn('online desync at turn', k);
        this.b.banner = { text: 'ข้อมูลไม่ตรงกัน', sub: 'สองเครื่องเห็นเกมต่างกัน — ผลอาจไม่ตรงกัน แนะนำเล่นใหม่', t: 4, final: true };
      }
      delete this.hashes[k]; delete this.rhashes[k];
    },
    take(m) { this.remote[m.k] = m.c || []; if (m.hk != null) { this.rhashes[m.hk] = m.h; this.compare(m.hk); } },
    lost(why) {
      if (this.closed) return; this.closed = true;
      const b = this.b; if (b.result) return;
      UI.mute = false;
      if (b.coopEndless && b.state === 'play') { b.cashedOut = true; b.lose(); UI.toast('อีกฝ่ายหลุด — รับรางวัลที่สะสมไว้แล้ว'); return; }
      UI.openModal({ title: 'การเชื่อมต่อขาด', w: 820, h: 420, lines: [why || 'อีกฝ่ายออกจากเกมหรืออินเทอร์เน็ตหลุด', { t: 'เกมนี้จบโดยไม่มีผลแพ้ชนะ', size: 24, color: '#9A6A3A' }],
        buttons: [{ label: 'กลับเมนูออนไลน์', color: 'green', forcePill: true, action: () => { RK.Net.close(); RK.Engine.setScene(RK.Scenes.online); } }] });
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
    backToRoom() { this.closed = true; RK.Engine.setScene(RK.Scenes.onlineRoom); }
  };

  RK.Lockstep = {
    TURN, DELAY, cur: null, early: [],
    attach(b, cfg) {
      const L = Object.create(LS);
      Object.assign(L, { b, pid: cfg.pid, side: cfg.side || null, isHost: RK.Net.role === 'host', me: 'me', them: 'them', step: 0, turn: 0, mine: {}, remote: {}, pending: [],
        hashes: {}, rhashes: {}, stall: 0, applying: false, closed: false, desync: false, matchId: cfg.matchId });
      for (let k = 0; k < DELAY; k++) { L.mine[k] = []; L.remote[k] = []; }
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
