// ===== Online play: create a room (random 6-digit code) / join with a code, room lobby, match start =====
// Two players on two different devices. Host chooses the mode (CO-OP stage, or VS and which side), the guest joins
// with the code, the host presses start. Each player brings their OWN team with their own upgrades.
(function () {
  const UI = RK.UI, A = RK.Assets, E = RK.Engine, D = RK.Data;
  const Scenes = RK.Scenes, R = Scenes.R;
  const VERSION = () => D.config.version;

  const O = RK.Online = {
    partner: null, error: null, status: '', cfg: { mode: 'coopEndless', stageId: 'CO-1', hostSide: 'bear' }, pendingRoom: null,
    myInfo() {
      const sd = RK.Save.data, deck = RK.Save.deck.filter(id => RK.Save.isOwned(id) && D.characters[id]);
      const ids = ['FACTORY'].concat(deck.filter(i => i !== 'FACTORY')).slice(0, D.maxDeck + 1);
      return { v: VERSION(), name: sd.profile.name, level: sd.profile.level, avatar: sd.profile.avatar, power: RK.Prog.teamPower(deck),
        cards: ids.map(id => { const c = JSON.parse(JSON.stringify(RK.Prog.stats(id))); delete c.description; delete c.branches; delete c.passive; delete c.name; if (c.skill) delete c.skill.desc; return c; }),
        zdeck: Object.keys(sd.zombies.owned).filter(id => D.vsZombies[id]).slice(0, 8), traps: Object.assign({}, sd.traps) };
    },
    inBattle() { return E.scene === RK.Battle && RK.Battle.net && !RK.Battle.net.closed; },
    onNet(ev, data) {
      if (RK.SaveXfer && RK.SaveXfer.active) return RK.SaveXfer.onNet(ev, data);   // the link is moving a save, not a game room
      if (ev === 'hosting') { O.status = 'รอเพื่อนเข้าห้อง…'; O.error = null; O.lastCode = data; }
      if (ev === 'connected') {
        O.error = null;
        if (RK.Net.role === 'guest') { O.status = data && data.re ? 'ต่อกลับเข้าห้องแล้ว ✓' : 'เชื่อมต่อแล้ว กำลังเข้าห้อง…'; RK.Net.send({ t: 'hello', p: O.myInfo(), inBattle: O.inBattle() }); }
        else O.status = data && data.re ? 'เพื่อนต่อกลับเข้าห้องแล้ว ✓' : 'เพื่อนกำลังเข้าห้อง…';
        // back after a drop in the middle of a match: ask for every turn we missed, the game continues where it was
        if (O.inBattle()) { const L = RK.Battle.net; RK.Net.send({ t: 'resume', mid: L.matchId, got: L.rgot }); RK.Battle.banner = { text: 'ต่อกลับได้แล้ว!', sub: 'เล่นต่อจากเดิม', t: 1.6, final: false }; }
      }
      if (ev === 'dropped') { O.status = RK.Net.role === 'guest' ? 'สัญญาณหลุด — กำลังต่อกลับเข้าห้อง…' : 'เพื่อนหลุด — รอเพื่อนต่อกลับ (สูงสุด 2 นาที)…'; }
      if (ev === 'closed') {
        O.partner = null;
        if (O.inBattle() && RK.Battle.coopEndless) { RK.Battle.net.lost('ต่อใหม่ไม่สำเร็จ'); if (RK.Net.role === 'host' && (RK.Net.peer || RK.Net.bc)) RK.Net.state = 'hosting'; return; }
        if (O.inBattle()) RK.Battle.net.lost('อีกฝ่ายออกจากเกมหรืออินเทอร์เน็ตหลุด');
        if (RK.Net.role === 'host' && (RK.Net.peer || RK.Net.bc)) { RK.Net.state = 'hosting'; RK.Net.conn = null; O.status = 'เพื่อนออกจากห้อง — รอผู้เล่นใหม่…'; }
        else { O.error = 'การเชื่อมต่อกับเจ้าของห้องขาด'; RK.Net.close(); if (E.scene === Scenes.onlineRoom) E.setScene(Scenes.online, { view: 'menu' }); }
      }
      if (ev === 'error') { O.error = data; O.status = ''; if (E.scene === Scenes.onlineRoom && RK.Net.state !== 'connected' && RK.Net.state !== 'hosting') E.setScene(Scenes.online, { view: RK.Net.role === 'guest' ? 'join' : 'menu' }); }
    },
    onMsg(m) {
      if (RK.SaveXfer && RK.SaveXfer.active) return RK.SaveXfer.onMsg(m);
      switch (m.t) {
        case 'snap': { const L = RK.Lockstep.cur; if (L && L.matchId === m.mid) L.receiveSnap(m); break; }
        case 'resume': { const L = RK.Lockstep.cur; if (L && L.matchId === m.mid && !L.closed) L.resend(m.got); break; }
        case 'hello': case 'player':
          if (RK.Net.role !== 'host') return;
          if (m.p.v !== VERSION()) { RK.Net.send({ t: 'reject', why: `เวอร์ชันเกมไม่ตรงกัน (ห้อง ${VERSION()} / คุณ ${m.p.v}) — รีเฟรชหน้าเว็บทั้งสองเครื่อง` }); return; }
          O.partner = Object.assign(m.p, { inRoom: !m.inBattle }); O.status = '';
          RK.Net.send({ t: 'welcome', p: O.myInfo(), cfg: O.cfg });
          break;
        case 'welcome':
          if (RK.Net.role !== 'guest') return;
          if (m.p.v !== VERSION()) { O.error = `เวอร์ชันเกมไม่ตรงกัน (ห้อง ${m.p.v} / คุณ ${VERSION()}) — รีเฟรชหน้าเว็บทั้งสองเครื่อง`; RK.Net.close(); return; }
          O.partner = Object.assign(m.p, { inRoom: true }); O.cfg = m.cfg; O.status = '';
          if (E.scene !== Scenes.onlineRoom && !O.inBattle()) E.setScene(Scenes.onlineRoom);
          break;
        case 'cfg': if (RK.Net.role === 'guest') O.cfg = m.cfg; break;
        case 'reject': O.error = m.why; RK.Net.close(); E.setScene(Scenes.online, { view: 'menu' }); break;
        case 'start': if (RK.Net.role === 'guest') O.enterBattle(m); break;
        case 'leave':
          if (O.inBattle()) RK.Battle.net.lost('อีกฝ่ายออกจากห้องแล้ว');
          O.partner = null;
          if (RK.Net.role === 'guest') { O.error = 'เจ้าของห้องปิดห้องแล้ว'; RK.Net.close(); if (!O.inBattle() && E.scene !== RK.Battle) E.setScene(Scenes.online, { view: 'menu' }); }
          else { RK.Net.state = 'hosting'; RK.Net.conn = null; O.status = 'เพื่อนออกจากห้อง — รอผู้เล่นใหม่…'; }
          break;
      }
    },
    lastCode: null,
    // "กลับห้องเดิม": host keeps / reopens its room, guest re-joins the same code
    backToRoom() {
      UI.closeModal();
      if (RK.Net.role === 'host') {
        if (RK.Net.peer || RK.Net.bc) { if (RK.Net.state === 'closed') RK.Net.state = 'hosting'; }
        else { RK.Net.host(); }
        return E.setScene(Scenes.onlineRoom);
      }
      if (RK.Net.connected()) return E.setScene(Scenes.onlineRoom);
      const code = RK.Net.code || O.lastCode; if (!code) return E.setScene(Scenes.online, { view: 'join' });
      O.partner = null; O.error = null; O.status = 'กำลังต่อกลับเข้าห้อง ' + code + '…'; RK.Net.join(code); E.setScene(Scenes.onlineRoom);
    },
    setCfg(c) { Object.assign(O.cfg, c); if (RK.Net.role === 'host' && RK.Net.connected()) RK.Net.send({ t: 'cfg', cfg: O.cfg }); },
    canStart() { return RK.Net.role === 'host' && RK.Net.connected() && O.partner && O.partner.inRoom; },
    // host: build the match (both teams, seed) and send it; both devices then enter the same battle
    start() {
      if (!O.canStart()) return;
      const me = O.myInfo(), you = O.partner, c = O.cfg;
      // command delay (turns of 0.1 s): just enough to cover half the round trip + jitter → 0.2 s on a good connection
      const rtt = RK.Net.rtt || 150, delay = Math.max(2, Math.min(5, Math.ceil((rtt / 2 + 40) / 100) + 1));
      const m = { t: 'start', delay, matchId: 'M' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), seed: Math.floor(Math.random() * 2 ** 31), mode: c.mode === 'vs' ? 'vs' : 'coop', stageId: c.mode === 'vs' ? 'VS' : c.mode === 'coopEndless' ? 'CO-ENDLESS' : c.mode === 'zrCoop' ? 'ZR-COOP' : c.stageId, hostSide: c.hostSide };
      if (m.mode === 'coop') { m.cards = [me.cards, you.cards]; m.trapBags = [me.traps, you.traps]; m.names = [me.name, you.name]; }
      else { const bear = c.hostSide === 'bear' ? me : you, zomb = c.hostSide === 'bear' ? you : me; m.cards = [bear.cards]; m.trapBags = [bear.traps]; m.zdeck = zomb.zdeck; m.names = [bear.name, zomb.name]; }
      RK.Net.send(m);
      O.enterBattle(JSON.parse(JSON.stringify(m)));   // same JSON round-trip the guest gets → bit-identical numbers
    },
    enterBattle(m) {
      const host = RK.Net.role === 'host', online = { seed: m.seed, matchId: m.matchId, delay: m.delay || 3 };
      const args = { stageId: m.stageId, online, cards: m.cards, trapBags: m.trapBags, names: m.names };
      if (m.mode === 'vs') {
        const side = host ? m.hostSide : (m.hostSide === 'bear' ? 'zombie' : 'bear');
        online.side = side; online.pid = side === 'bear' ? 0 : -1;
        args.vs = { bear: side === 'bear' ? 'human' : 'net', zombie: side === 'zombie' ? 'human' : 'net', zdeck: m.zdeck };
      } else online.pid = host ? 0 : 1;
      if (O.partner) O.partner.inRoom = false;
      UI.closeModal(); E.setScene(RK.Battle, args);
    }
  };
  // a shared link (…/?room=123456) opens the join screen with the code filled in
  try { const m = /[?&]room=(\d{6})/.exec(location.search); if (m) O.pendingRoom = m[1]; } catch (e) { }

  // ---------------- main online screen: create / join ----------------
  Scenes.online = Scenes.make({
    init(a) { this.view = a.view || (a.join ? 'join' : 'menu'); this.code = a.join || this.code || ''; if (a.join) setTimeout(() => this.tryJoin(), 50); },
    tryJoin() {
      if (this.code.length !== 6) return UI.toast('ใส่รหัสห้อง 6 หลัก');
      O.error = null; O.status = 'กำลังเชื่อมต่อห้อง ' + this.code + '…'; O.partner = null; O.lastCode = this.code; RK.Net.join(this.code);
    },
    draw(ctx) {
      const sd = RK.Save.data;
      Scenes.frame(ctx, { title: 'ออนไลน์', back: () => { if (this.view === 'menu') { RK.Net.close(); E.setScene(Scenes.modes, { tab: 4 }); } else { RK.Net.close(); O.status = ''; this.view = 'menu'; } } });
      UI.panel(ctx, 40, 120, 700, 800, {});
      UI.text(ctx, 'เล่นกับเพื่อนคนละเครื่อง', 390, 170, { size: 32, color: '#FF7FB0', outlineColor: '#6B3F1C' });
      const steps = ['1. คนหนึ่งกด "สร้างห้อง" จะได้รหัสห้อง 6 หลัก', '2. ส่งรหัส (หรือปุ่มแชร์ลิงก์) ให้เพื่อน', '3. เพื่อนเปิดเกมนี้ในเครื่องตัวเอง → โหมดการเล่น → ออนไลน์ → "เข้าร่วมด้วยรหัส"', '4. เจ้าของห้องเลือกโหมด แล้วกด "เริ่มเกม"',
        'แต่ละคนใช้ทีมและเลเวลตัวละครของตัวเอง · ได้รางวัลเข้าเซฟของตัวเอง', 'ต้องต่ออินเทอร์เน็ตทั้งสองเครื่อง (ใช้ได้ทั้ง Wi-Fi และ 4G/5G)'];
      steps.forEach((s, i) => UI.para(ctx, s, 80, 230 + i * 100, 620, { size: 22, color: i < 4 ? '#6B3F1C' : '#9A6A3A' }));
      UI.panel(ctx, 770, 120, 870, 800, {});
      if (O.error) UI.para(ctx, '⚠ ' + O.error, 810, 820, 790, { size: 22, color: '#D33' });
      else if (O.status) UI.text(ctx, O.status, 1205, 850, { size: 24, color: '#2477B8', outline: false, maxW: 790 });
      if (this.view === 'menu') {
        UI.btn(ctx, { x: 905, y: 220, w: 600, h: 130, label: 'สร้างห้อง', color: 'green', forcePill: true, size: 40 }, () => { O.error = null; this.view = 'create'; });
        UI.btn(ctx, { x: 905, y: 400, w: 600, h: 130, label: 'เข้าร่วมด้วยรหัส', color: 'blue', forcePill: true, size: 40 }, () => { O.error = null; this.view = 'join'; });
        if (O.lastCode && RK.Net.state === 'idle') UI.btn(ctx, { x: 1035, y: 545, w: 340, h: 64, label: `กลับห้องเดิม ${O.lastCode}`, color: 'yellow', forcePill: true, size: 22 }, () => { this.code = O.lastCode; this.view = 'join'; this.tryJoin(); E.setScene(Scenes.onlineRoom); });
        UI.text(ctx, `ชื่อของคุณ: ${sd.profile.name} · Lv.${sd.profile.level}`, 1205, 630, { size: 24, color: '#6B3F1C', outline: false });
        UI.text(ctx, `พลังทีมปัจจุบัน ${RK.Prog.teamPower(RK.Save.deck)}`, 1205, 668, { size: 22, color: '#9A6A3A', outline: false });
        UI.btn(ctx, { x: 1030, y: 700, w: 350, h: 70, label: 'จัดทีมก่อนเล่น', color: 'yellow', forcePill: true, size: 24 }, () => E.setScene(Scenes.team, {}));
      } else if (this.view === 'create') {
        UI.text(ctx, 'เลือกโหมดของห้อง (เปลี่ยนในห้องได้)', 1205, 170, { size: 28, color: '#6B3F1C', outline: false });
        const c = O.cfg, opts = [['zrCoop', 'bear', '★ อีเว้นท์ Zombie Rush! ♾ (รางวัล ×1.3)'], ['coopEndless', 'bear', 'CO-OP ไม่รู้จบ ♾ (10 แถว · รางวัลทุกเวฟ)'], ['coop', 'bear', 'CO-OP ด่านปกติ'], ['vs', 'bear', 'VS: ฉันเป็นฝั่งหมี'], ['vs', 'zombie', 'VS: ฉันเป็นฝั่งซอมบี้']];
        opts.forEach(([m, side, label], i) => UI.btn(ctx, { x: 810, y: 192 + i * 80, w: 790, h: 70, label, color: c.mode === m && (m !== 'vs' || c.hostSide === side) ? 'pink' : 'gray', forcePill: true, size: 28 }, () => O.setCfg({ mode: m, hostSide: side })));
        if (c.mode === 'coop') Scenes.onlineStagePicker(ctx, 1205, 625);
        if (c.mode === 'coopEndless' || c.mode === 'zrCoop') UI.text(ctx, `สถิติทีมสูงสุดของคุณ: ${(RK.Save.data[c.mode === 'zrCoop' ? 'zrCoop' : 'coopEndless'] || { best: 0 }).best} เวฟ`, 1205, 625, { size: 24, color: '#FF7FB0', outline: false });
        UI.btn(ctx, { x: 955, y: 690, w: 500, h: 110, label: 'สร้างห้อง ▶', color: 'green', forcePill: true, size: 36 }, () => { O.partner = null; O.error = null; O.status = 'กำลังสร้างห้อง…'; RK.Net.host(); E.setScene(Scenes.onlineRoom); });
      } else {
        UI.text(ctx, 'ใส่รหัสห้อง 6 หลัก', 1205, 170, { size: 30, color: '#6B3F1C', outline: false });
        for (let i = 0; i < 6; i++) { UI.box(ctx, 880 + i * 112, 205, 96, 110, '#FFFFFF', i === this.code.length ? '#FF7FB0' : '#D9B98C', 16); if (this.code[i]) UI.text(ctx, this.code[i], 928 + i * 112, 262, { size: 56, color: '#6B3F1C', outline: false }); }
        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ลบ', '0', 'เข้าห้อง'];
        keys.forEach((k, i) => {
          const x = 900 + (i % 3) * 210, y = 340 + Math.floor(i / 3) * 112, go = k === 'เข้าห้อง';
          UI.btn(ctx, { x, y, w: 190, h: 96, label: k, color: go ? 'green' : k === 'ลบ' ? 'yellow' : 'blue', forcePill: true, size: go ? 28 : 40, disabled: go && (this.code.length !== 6 || RK.Net.state === 'joining') }, () => {
            if (go) return this.tryJoin();
            if (k === 'ลบ') this.code = this.code.slice(0, -1); else if (this.code.length < 6) this.code += k;
            O.error = null;
          });
        });
      }
    }
  });
  // CO-OP stage picker (host): only stages the host has unlocked
  Scenes.onlineStagePicker = function (ctx, cx, y, small) {
    const sd = RK.Save.data, list = D.coopStages.filter((id, i) => i === 0 || sd.towns.unlocked.includes(i + 1));
    let i = Math.max(0, list.indexOf(O.cfg.stageId)); if (list.indexOf(O.cfg.stageId) < 0) O.cfg.stageId = list[0];
    const st = D.stages[O.cfg.stageId];
    UI.btn(ctx, { x: cx - 390, y: y - 40, w: 80, h: 80, label: '◀', color: 'blue', forcePill: true, disabled: i <= 0 }, () => O.setCfg({ stageId: list[i - 1] }));
    UI.btn(ctx, { x: cx + 310, y: y - 40, w: 80, h: 80, label: '▶', color: 'blue', forcePill: true, disabled: i >= list.length - 1 }, () => O.setCfg({ stageId: list[i + 1] }));
    UI.text(ctx, st.name, cx, y - 8, { size: 28, color: '#6B3F1C', outline: false, maxW: 600 });
    UI.text(ctx, `พลังแนะนำ ${st.recommendedPower} · ${st.waves.length} Wave`, cx, y + 28, { size: 20, color: '#9A6A3A', outline: false });
  };

  // ---------------- room lobby ----------------
  function playerCard(ctx, x, y, w, p, label, color) {
    UI.box(ctx, x, y, w, 300, '#FFF9EE', color, 20);
    UI.text(ctx, label, x + w / 2, y + 30, { size: 22, color, outline: false });
    if (!p) { UI.text(ctx, 'รอผู้เล่น…', x + w / 2, y + 150, { size: 34, color: '#B9A58A', outline: false }); return; }
    UI.text(ctx, `${p.name}  ·  Lv.${p.level}`, x + w / 2, y + 70, { size: 28, color: '#6B3F1C', outline: false, maxW: w - 30 });
    UI.text(ctx, `พลังทีม ${p.power}`, x + w / 2, y + 108, { size: 20, color: '#9A6A3A', outline: false });
    const cards = (p.cards || []).slice(0, 9), cw = Math.min(80, (w - 30) / Math.max(1, cards.length));
    cards.forEach((c, i) => A.fitImg(ctx, A.skin(c.isFactory ? 'FACTORY_LV1' : c.asset, c.costume), x + 15 + i * cw, y + 140, cw - 4, cw - 4, true));
    if (p.inRoom === false) UI.text(ctx, '(ยังอยู่ที่หน้าผลการแข่ง)', x + w / 2, y + 260, { size: 20, color: '#B05050', outline: false });
    else UI.text(ctx, '✓ อยู่ในห้อง', x + w / 2, y + 260, { size: 22, color: '#3E9A2B', outline: false });
  }
  Scenes.onlineRoom = Scenes.make({
    init() { if (RK.Net.role === 'guest' && RK.Net.connected()) RK.Net.send({ t: 'player', p: O.myInfo() }); },
    leave() { if (RK.Net.connected()) RK.Net.send({ t: 'leave' }); RK.Net.close(); O.partner = null; O.status = ''; E.setScene(Scenes.online, { view: 'menu' }); },
    draw(ctx) {
      const host = RK.Net.role === 'host', c = O.cfg, sd = RK.Save.data, me = { name: sd.profile.name, level: sd.profile.level, power: RK.Prog.teamPower(RK.Save.deck), cards: RK.Save.deck.map(id => RK.Prog.stats(id)) };
      Scenes.frame(ctx, { title: 'ห้องออนไลน์', back: () => this.leave() });
      // room code
      UI.panel(ctx, 40, 120, 520, 800, {});
      UI.text(ctx, 'รหัสห้อง', 300, 175, { size: 28, color: '#9A6A3A', outline: false });
      const code = RK.Net.code || '······';
      UI.box(ctx, 80, 205, 440, 130, '#FFFFFF', '#FF7FB0', 24); UI.text(ctx, RK.Net.state === 'starting' ? '…' : code.split('').join(' '), 300, 272, { size: 66, color: '#6B3F1C', outline: false });
      if (host && RK.Net.code) {
        UI.btn(ctx, { x: 90, y: 360, w: 420, h: 80, label: 'แชร์ / คัดลอกลิงก์ห้อง', color: 'yellow', forcePill: true, size: 24 }, () => {
          const url = location.origin + location.pathname + '?room=' + RK.Net.code, text = `มาเล่น RILAKKUMA vs ZOMBIE KUMA กัน! รหัสห้อง ${RK.Net.code}`;
          if (navigator.share) navigator.share({ title: 'RILAKKUMA vs ZOMBIE KUMA', text, url }).catch(() => { });
          else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => UI.toast('คัดลอกลิงก์แล้ว'), () => UI.toast('รหัสห้อง ' + RK.Net.code));
          else UI.toast('รหัสห้อง ' + RK.Net.code);
        });
        UI.para(ctx, 'ให้เพื่อนเปิดเกมนี้ → โหมดการเล่น → ออนไลน์ → เข้าร่วมด้วยรหัส แล้วพิมพ์รหัสนี้ (หรือเปิดลิงก์ที่แชร์)', 80, 470, 440, { size: 20, color: '#9A6A3A' });
      } else if (!host) UI.para(ctx, 'คุณเป็นผู้เล่นที่เข้าร่วม · รอเจ้าของห้องกดเริ่มเกม', 80, 380, 440, { size: 22, color: '#9A6A3A' });
      const st = { idle: 'ไม่ได้เชื่อมต่อ', starting: 'กำลังสร้างห้อง…', hosting: 'ห้องเปิดอยู่ · รอเพื่อน', joining: 'กำลังเชื่อมต่อ…', connected: 'เชื่อมต่อแล้ว ✓', reconnecting: 'หลุด — กำลังต่อใหม่…', closed: 'การเชื่อมต่อขาด' }[RK.Net.state] || RK.Net.state;
      UI.text(ctx, st, 300, 640, { size: 26, color: RK.Net.connected() ? '#3E9A2B' : '#2477B8', outline: false });
      if (O.status) UI.text(ctx, O.status, 300, 685, { size: 20, color: '#9A6A3A', outline: false, maxW: 470 });
      if (O.error) UI.para(ctx, '⚠ ' + O.error, 70, 720, 460, { size: 20, color: '#D33' });
      UI.btn(ctx, { x: 120, y: 810, w: 360, h: 80, label: 'ออกจากห้อง', color: 'red', forcePill: true, size: 26 }, () => this.leave());
      // players
      UI.panel(ctx, 580, 120, 1060, 800, {});
      const meLabel = host ? 'คุณ (เจ้าของห้อง)' : 'คุณ', youLabel = host ? 'เพื่อน' : 'เจ้าของห้อง';
      let sideMe = '', sideYou = '';
      if (c.mode === 'vs') { const mySide = host ? c.hostSide : (c.hostSide === 'bear' ? 'zombie' : 'bear'); sideMe = mySide === 'bear' ? ' · ฝั่งหมี' : ' · ฝั่งซอมบี้'; sideYou = mySide === 'bear' ? ' · ฝั่งซอมบี้' : ' · ฝั่งหมี'; }
      else { sideMe = host ? ' · P1' : ' · P2'; sideYou = host ? ' · P2' : ' · P1'; }
      playerCard(ctx, 610, 150, 490, me, meLabel + sideMe, '#2477B8');
      playerCard(ctx, 1120, 150, 490, O.partner, youLabel + sideYou, '#E0559A');
      // mode
      UI.text(ctx, c.mode === 'vs' ? 'โหมด: VS หมี ปะทะ ซอมบี้ (4 นาที)' : c.mode === 'coopEndless' ? 'โหมด: CO-OP ไม่รู้จบ ♾ — ยิ่งรอดนาน รางวัลยิ่งเยอะ' : c.mode === 'zrCoop' ? 'โหมด: ★ Zombie Rush! ♾ — อีเว้นท์ล่าซอมบี้ รางวัล ×1.3' : 'โหมด: CO-OP ช่วยกันป้องกันฐานเดียว', 1110, 500, { size: 28, color: '#6B3F1C', outline: false });
      if (host) {
        const opts = [['zrCoop', 'bear', '★ Zombie Rush'], ['coopEndless', 'bear', 'CO-OP ไม่รู้จบ ♾'], ['coop', 'bear', 'CO-OP ด่าน'], ['vs', 'bear', 'VS (ฉัน=หมี)'], ['vs', 'zombie', 'VS (ฉัน=ซอมบี้)']];
        opts.forEach(([m, side, label], i) => UI.btn(ctx, { x: 610 + i * 202, y: 535, w: 194, h: 72, label, color: c.mode === m && (m !== 'vs' || c.hostSide === side) ? 'pink' : 'gray', forcePill: true, size: 18 }, () => O.setCfg({ mode: m, hostSide: side })));
        if (c.mode === 'coopEndless') UI.para(ctx, 'สนาม 10 แถว ซอมบี้มาไม่หยุด · ทุกเวฟที่ผ่านได้ทอง/EXP/วัสดุ · ทุก 5 เวฟได้เพชร · ทุก 10 เวฟได้ตั๋ว+คริสตัล · ทั้งสองคนได้รางวัล · กดเมนู → จบเกม+รับรางวัล ได้ทุกเมื่อ', 640, 645, 940, { size: 21, color: '#6B3F1C' });
        if (c.mode === 'zrCoop') UI.para(ctx, 'สนามสุสาน 5×12 ซอมบี้สัตว์ 15 แบบ + บอสทุก 10 เวฟ · ทุกเวฟได้ทอง/EXP/ตั๋ว Zombie Rush · ทุก 5 เวฟได้เพชร · ทั้งสองคนได้รางวัลเต็ม ×1.3 · หลุดแล้วต่อกลับได้ รางวัลไม่หาย', 620, 625, 980, { size: 21 });
        if (c.mode === 'coop') Scenes.onlineStagePicker(ctx, 1110, 680);
        else if (c.mode === 'vs') UI.text(ctx, 'ฝั่งซอมบี้ใช้การ์ดซอมบี้ของผู้เล่นฝั่งนั้น (ได้จากตู้ซอมบี้)', 1110, 680, { size: 22, color: '#9A6A3A', outline: false });
        UI.btn(ctx, { x: 860, y: 770, w: 500, h: 110, label: 'เริ่มเกม ▶', color: 'green', forcePill: true, size: 38, disabled: !O.canStart(), why: !O.partner ? 'รอเพื่อนเข้าห้องก่อน' : 'รอเพื่อนกลับเข้าห้อง' }, () => O.start());
      } else {
        if (c.mode === 'coopEndless') UI.text(ctx, 'สนาม 10 แถว · รางวัลเพิ่มทุกเวฟ · ทั้งสองคนได้รางวัล', 1110, 600, { size: 26, color: '#6B3F1C', outline: false });
        if (c.mode === 'zrCoop') UI.text(ctx, '★ อีเว้นท์ Zombie Rush! · รางวัล ×1.3 · ทั้งสองคนได้รางวัลเต็ม', 1110, 600, { size: 26, color: '#A54FE0', outline: false });
        if (c.mode === 'coop') { const s = D.stages[c.stageId]; UI.text(ctx, s ? s.name : c.stageId, 1110, 600, { size: 30, color: '#6B3F1C', outline: false }); }
        UI.text(ctx, 'รอเจ้าของห้องกด "เริ่มเกม"…', 1110, 760, { size: 30, color: '#2477B8', outline: false });
        UI.text(ctx, 'อยากเปลี่ยนทีม: ออกจากห้อง → จัดทีม → เข้าห้องใหม่', 1110, 830, { size: 20, color: '#9A6A3A', outline: false });
      }
    }
  });

  // first lobby visit with ?room=123456 in the link → straight to the join screen
  const lobbyEnter = Scenes.lobby.enter;
  Scenes.lobby.enter = function (a) {
    lobbyEnter.call(this, a);
    const sd = RK.Save.data, pp = sd.pendingPot;
    if (pp) { delete sd.pendingPot; const got = RK.Eco.grant(pp.reward); RK.Save.save('pending-pot'); setTimeout(() => UI.showRewards(`รางวัลที่ค้างไว้: ${pp.label || 'CO-OP ไม่รู้จบ'} (${pp.waves} เวฟ)`, got), 300); } if (O.pendingRoom) { const code = O.pendingRoom; O.pendingRoom = null; setTimeout(() => E.setScene(Scenes.online, { join: code }), 0); } };
})();
