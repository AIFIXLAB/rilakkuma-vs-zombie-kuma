// ===== Main scenes: Title, Lobby (Main Menu), Story player, Select Town, Select Stage, Pre-battle, Settings, Profile, News, Gift box, Friends, Ranking =====
(function () {
  const UI = RK.UI, A = RK.Assets, U = RK.util, E = RK.Engine, D = RK.Data;
  const Scenes = RK.Scenes, R = Scenes.R;

  function lockOverlay(ctx, r, label) {
    ctx.save(); ctx.fillStyle = 'rgba(40,25,40,0.45)'; UI.roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 22); ctx.fill();
    A.drawFit(ctx, 'UI_ICON_LOCK', r.x + r.w - 58, r.y + 4, 52, 52);
    if (label) UI.text(ctx, label, r.x + r.w / 2, r.y + r.h - 22, { size: 18, color: '#FFE14D' });
    ctx.restore();
  }

  // ---------------- Title Screen (doc 15.1) ----------------
  Scenes.title = Scenes.make({
    init() { RK.Audio.play('bgmMenu'); },
    draw(ctx) {
      A.drawFit(ctx, 'BG_TITLE', 0, 0, E.W, E.H);
      UI.area(R(620, 637, 460, 120), () => { RK.Audio.play('buttonClick'); E.setScene(Scenes.lobby); });
      UI.area(R(296, 773, 168, 147), () => Scenes.openSettings());
      UI.area(R(517, 773, 174, 147), () => Scenes.openProfile());
      UI.area(R(747, 773, 173, 147), () => E.setScene(Scenes.news));
      UI.area(R(977, 773, 174, 147), () => E.setScene(Scenes.eventsList));
      UI.area(R(1204, 773, 173, 147), () => Scenes.openHelp());
      if (RK.Save.hasSave) UI.btn(ctx, { label: 'เล่นต่อ', icon: 'UI_ICON_PLAY', color: 'pink', forcePill: true, x: 1110, y: 660, w: 290, h: 84, size: 34 }, () => Scenes.continueGame());
      UI.btn(ctx, { label: '📲 ย้ายเซฟจากเครื่องอื่น', color: 'blue', forcePill: true, x: 1300, y: 24, w: 350, h: 70, size: 24 }, () => E.setScene(Scenes.saveXfer, { tab: 0, back: 'title' }));
      UI.text(ctx, 'v' + D.config.version, E.W - 20, E.H - 18, { size: 16, align: 'right', color: '#fff' });
    }
  });
  Scenes.continueGame = function () {
    const last = RK.Save.data.lastStage, st = last && D.stages[last];
    E.setScene(Scenes.stageSelect, { town: st ? st.town : 1 });
  };

  // ---------------- Lobby / Main Menu (doc 15.2) — every painted button opens a working screen ----------------
  Scenes.lobby = Scenes.make({
    init() { RK.Audio.play('bgmMenu'); RK.Missions.roll(); },
    draw(ctx) {
      A.drawFit(ctx, 'BG_LOBBY', 0, 0, E.W, E.H);
      const sd = RK.Save.data, p = sd.profile;
      const go = (s, a) => () => { RK.Audio.play('buttonClick'); E.setScene(s, a); };
      const spots = [
        [R(720, 133, 553, 254), () => Scenes.openStory()],
        [R(1291, 133, 366, 254), go(Scenes.modes)],
        [R(700, 403, 300, 170), () => Scenes.prebattle('ENDLESS')],
        [R(1009, 403, 204, 170), go(Scenes.missions)],
        [R(1224, 403, 213, 170), go(Scenes.collection, { upgrade: true })],
        [R(1447, 403, 210, 170), go(Scenes.collection)],
        [R(649, 600, 442, 187), go(Scenes.event, { id: RK.EventsSys.active().id })],
        [R(170, 250, 450, 168), () => { RK.Audio.play('buttonClick'); if (Scenes.lobbySign() === 0) Scenes.openCatBeach(); else Scenes.openZRush(); }],   // ★ event signs (rotate: Cat Beach / Zombie Rush) beside the house
        [R(1104, 616, 133, 157), go(Scenes.shop)],
        [R(1251, 616, 129, 157), go(Scenes.gacha)],
        [R(1391, 616, 129, 157), go(Scenes.eventsList)],
        [R(1531, 616, 126, 157), go(Scenes.pass)],
        [R(16, 143, 124, 124), go(Scenes.gift)],
        [R(16, 276, 124, 111), go(Scenes.ranking)],
        [R(16, 387, 124, 113), go(Scenes.friends)],
        [R(16, 507, 124, 106), go(Scenes.login)],
        [R(16, 627, 124, 113), go(Scenes.news)],
        [R(1447, 13, 86, 74), go(Scenes.gift, { tab: 2 })],
        [R(1573, 13, 87, 74), () => Scenes.openSettings()],
        [R(16, 16, 391, 117), () => Scenes.openProfile()]
      ];
      spots.forEach(s => UI.area(s[0], s[1]));
      // live profile (covers painted placeholder)
      ctx.fillStyle = '#FFF6E6'; UI.roundRect(ctx, 150, 24, 250, 102, 14); ctx.fill();
      A.fitImg(ctx, A.get(p.avatar), 32, 26, 100, 96);
      UI.text(ctx, p.name, 160, 46, { size: 26, align: 'left', color: '#6B3F1C', outline: false, maxW: 230 });
      UI.text(ctx, 'Lv.' + p.level, 160, 84, { size: 24, align: 'left', color: '#FF7FB0', outlineColor: '#fff' });
      Scenes.progressBar(ctx, 232, 74, 156, 20, p.exp / (p.level * 100), '#FFD93B');
      UI.text(ctx, `${p.exp} / ${p.level * 100}`, 310, 112, { size: 18, color: '#8B5A2B', outline: false });
      const pill = (x, w, icon, txt) => { ctx.fillStyle = '#FFFFFF'; UI.roundRect(ctx, x - 70, 22, w + 70, 50, 22); ctx.fill(); A.drawFit(ctx, icon, x - 64, 24, 46, 46); UI.text(ctx, txt, x + w / 2 - 10, 48, { size: 28, color: '#5A3212', outline: false }); };
      pill(560, 186, 'UI_ICON_TICKET', `${sd.cur.tickets}`); pill(890, 186, 'UI_ICON_COIN', RK.Eco.fmt(sd.cur.gold)); pill(1210, 172, 'UI_ICON_GEM', RK.Eco.fmt(sd.cur.gems));
      // live daily / weekly / login bar (painted boxes, live numbers)
      const dl = RK.Missions.list('daily'), wl = RK.Missions.list('weekly'), lg = RK.Login.state();
      const dDone = dl.filter(m => m.done).length, wDone = wl.filter(m => m.done).length;
      const patch = (x, y, w, h, txt) => { ctx.fillStyle = '#F3E3C8'; UI.roundRect(ctx, x, y, w, h, 10); ctx.fill(); UI.text(ctx, txt, x + w / 2, y + h / 2, { size: 22, color: '#6B3F1C', outline: false }); };
      Scenes.progressBar(ctx, 215, 872, 315, 26, dDone / dl.length, '#FFD93B'); patch(445, 868, 90, 34, `${dDone}/${dl.length}`);
      Scenes.progressBar(ctx, 700, 872, 360, 26, wDone / wl.length, '#FFD93B'); patch(975, 868, 100, 34, `${wDone}/${wl.length}`);
      // farming stages shortcut (gold, materials, EXP, gems) — new in v1.2
      UI.btn(ctx, { x: 168, y: 150, w: 360, h: 88, label: '💰 ด่านล่ารางวัล', color: 'yellow', forcePill: true, size: 30 }, go(Scenes.farm, {}));
      A.fitImg(ctx, A.get('UI_ICON_COIN'), 470, 128, 56, 56);
      UI.area(R(133, 824, 420, 96), go(Scenes.missions)); UI.area(R(580, 824, 500, 96), go(Scenes.missions, { tab: 1 }));
      UI.btn(ctx, { x: 1380, y: 842, w: 175, h: 64, label: lg.canClaim ? 'รับได้แล้ว!' : 'รับแล้ว ✓', color: lg.canClaim ? 'yellow' : 'gray', forcePill: true, size: 22 }, go(Scenes.login));
      // badges for claimables
      Scenes.dot(ctx, 1200, 418, RK.Missions.claimable()); Scenes.dot(ctx, 1640, 630, RK.Pass.claimable()); Scenes.dot(ctx, 130, 520, lg.canClaim ? 1 : 0);
      const ev = RK.EventsSys.active();
      // live event banner (covers the painted Halloween example text)
      ctx.fillStyle = '#5B2C7A'; UI.roundRect(ctx, 664, 614, 270, 156, 18); ctx.fill();
      ctx.fillStyle = '#7B3FA0'; UI.roundRect(ctx, 672, 622, 254, 140, 14); ctx.fill();
      UI.text(ctx, 'กิจกรรมพิเศษ!', 799, 646, { size: 22, color: '#FFB3D9' });
      UI.text(ctx, ev.nameTH, 799, 690, { size: 34, color: '#FFE14D', outlineColor: '#3a1a40', maxW: 240 });
      UI.text(ctx, 'เหลือ ' + Math.ceil((RK.EventsSys.endsAt() - Date.now()) / 86400000) + ' วัน · แตะเพื่อเล่น', 799, 738, { size: 16, outline: false, color: '#fff' });
      ctx.fillStyle = '#FFF4DE'; UI.roundRect(ctx, 936, 640, 140, 135, 20); ctx.fill();
      A.fitImg(ctx, A.get(ev.banner), 940, 640, 132, 130, true);
      // ★ event signs beside the house (do not cover any painted button): Cat Beach (v1.6) ⇄ Zombie Rush, swap every 4 s
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300), bob = Math.sin(performance.now() / 600) * 3, zx = 170, zy = 250 + bob, which = Scenes.lobbySign();
      const SIGN = [{ art: 'CB_BANNER', dark: '#14507A', pill: '#3FA9F5', line: 'แตะเพื่อเล่น · 30 ด่าน + บอสยักษ์', oc: '#0B3A5C' }, { art: 'ZR_BANNER', dark: '#3A1550', pill: '#FF6FB5', line: 'แตะเพื่อเล่น ♾ เดี่ยว / ออนไลน์', oc: '#7A1F55' }][which];
      const fade = Math.min(1, ((performance.now() / 1000) % 4) / 0.35);
      ctx.fillStyle = 'rgba(40,10,60,0.35)'; UI.roundRect(ctx, zx + 6, zy + 8, 450, 168, 20); ctx.fill();
      ctx.fillStyle = SIGN.dark; UI.roundRect(ctx, zx, zy, 450, 168, 20); ctx.fill();
      ctx.save(); ctx.globalAlpha = fade; UI.roundRect(ctx, zx + 6, zy + 6, 438, 146, 16); ctx.clip(); A.drawFit(ctx, SIGN.art, zx + 6, zy + 6, 438, 146); ctx.restore();
      ctx.fillStyle = SIGN.pill; ctx.globalAlpha = 0.8 + 0.2 * pulse; UI.roundRect(ctx, zx + 60, zy + 140, 330, 34, 17); ctx.fill(); ctx.globalAlpha = 1;
      UI.text(ctx, SIGN.line, zx + 225, zy + 157, { size: 19, color: '#fff', outlineColor: SIGN.oc });
      ctx.strokeStyle = `rgba(255,225,77,${0.5 + 0.5 * pulse})`; ctx.lineWidth = 4; UI.roundRect(ctx, zx, zy, 450, 168, 20); ctx.stroke();
      UI.box(ctx, zx + 370, zy - 14, 92, 36, '#FF3B6B', '#fff', 18); UI.text(ctx, 'NEW!', zx + 416, zy + 4, { size: 20, color: '#fff' });
      for (let k = 0; k < 2; k++) { ctx.fillStyle = k === which ? '#FFE14D' : 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(zx + 18 + k * 20, zy + 157, 7, 0, Math.PI * 2); ctx.fill(); }
    }
  });
  Scenes.lobbySign = () => Math.floor(performance.now() / 4000) % 2;   // 0 = Cat Beach, 1 = Zombie Rush
  Scenes.openStory = function () {
    if (!RK.Save.data.seenStory.c1i) { RK.Save.data.seenStory.c1i = true; RK.Save.save('story'); E.setScene(Scenes.intro); return; }
    E.setScene(Scenes.townSelect);
  };

  // ---------------- Story intro comic + dialogue player (doc PART 19) ----------------
  Scenes.intro = Scenes.make({
    draw(ctx) {
      A.drawFit(ctx, 'CUT_INTRO', 0, 0, E.W, E.H);
      if (Math.sin(this.t * 4) > 0) { ctx.strokeStyle = '#FFE14D'; ctx.lineWidth = 6; UI.roundRect(ctx, 1290, 815, 360, 100, 40); ctx.stroke(); }
      UI.area(R(1290, 810, 360, 110), () => { if (this.t > 0.4) Scenes.playStory(1, 'intro', () => E.setScene(Scenes.townSelect)); });
      UI.btn(ctx, { label: 'ข้าม', color: 'gray', forcePill: true, x: 20, y: 860, w: 220, h: 70, size: 28 }, () => E.setScene(Scenes.townSelect));
    }
  });
  Scenes.playStory = function (chapter, part, onDone) { RK.Save.data.seenStory['c' + chapter + (part === 'intro' ? 'i' : 'o')] = true; RK.Save.save('story'); E.setScene(Scenes.story, { chapter, part, onDone }); };
  Scenes.story = Scenes.make({
    init(a) { this.ch = D.story[a.chapter - 1]; this.lines = this.ch[a.part]; this.i = 0; this.chars = 0; this.auto = false; this.autoT = 0; },
    update(dt) { this.t += dt; this.chars += dt * 40; if (this.auto) { this.autoT += dt; if (this.autoT > 2.5 && this.chars >= this.cur()[1].length) { this.autoT = 0; this.next(); } } },
    cur() { return this.lines[Math.min(this.i, this.lines.length - 1)]; },
    next() { const l = this.cur()[1]; if (this.chars < l.length) { this.chars = l.length; return; } this.i++; this.chars = 0; if (this.i >= this.lines.length) this.finish(); },
    finish() { const f = this.args.onDone; if (f) f(); else E.setScene(Scenes.townSelect); },
    draw(ctx) {
      const bg = this.ch.bg; A.drawFit(ctx, D.maps[bg] ? D.maps[bg].asset : bg, 0, 0, E.W, E.H);
      ctx.fillStyle = 'rgba(30,15,10,0.35)'; ctx.fillRect(0, 0, E.W, E.H);
      UI.panel(ctx, 520, 40, 632, 90, {}); UI.text(ctx, this.ch.titleTH, 836, 85, { size: 34, color: '#FF7FB0', outlineColor: '#fff' });
      const [sp, text] = this.cur(), s = D.speakers[sp];
      const left = !['zombie', 'boss1', 'demon', 'sea', 'shroom', 'ice', 'pharaoh', 'inferno', 'king'].includes(sp);
      const img = A.get(s.asset); const bob = Math.sin(this.t * 3) * 6;
      if (img) { ctx.save(); const h = 420, w = img.width * h / img.height, x = left ? 160 : E.W - 160 - w; ctx.translate(x + w / 2, 640 + bob); if (!left) ctx.scale(1, 1); ctx.drawImage(img, -w / 2, -h, w, h); ctx.restore(); }
      UI.panel(ctx, 80, 640, 1512, 270, {});
      UI.box(ctx, left ? 120 : 1260, 610, 300, 60, left ? '#FF86B6' : '#8B5AA8', '#fff', 30); UI.text(ctx, s.name, left ? 270 : 1410, 640, { size: 28 });
      UI.para(ctx, text.slice(0, Math.floor(this.chars)), 140, 715, 1400, { size: 32, weight: 'bold' });
      UI.area(R(0, 140, E.W, 770), () => this.next());
      UI.btn(ctx, { x: 1300, y: 830, w: 130, h: 64, label: 'ถัดไป', color: 'green', forcePill: true, size: 22 }, () => this.next());
      UI.btn(ctx, { x: 1440, y: 830, w: 130, h: 64, label: this.auto ? 'Auto ✓' : 'Auto', color: this.auto ? 'pink' : 'blue', forcePill: true, size: 22 }, () => { this.auto = !this.auto; });
      UI.btn(ctx, { x: 1460, y: 40, w: 180, h: 70, label: 'ข้าม ▶▶', color: 'gray', forcePill: true, size: 24 }, () => this.finish());
    }
  });

  // ---------------- Select Town (doc 15.3) ----------------
  const TOWN_CARDS = [R(83, 157, 257, 303), R(353, 157, 254, 303), R(616, 157, 257, 303), R(884, 157, 256, 303), R(83, 487, 257, 286), R(353, 487, 254, 286), R(616, 487, 257, 286), R(884, 487, 256, 286)];
  const STAR_TXT = [[237, 437], [507, 437], [771, 437], [1037, 437], [237, 740], [507, 740], [771, 740], [1037, 740]];
  Scenes.townSelect = Scenes.make({
    init(a) { RK.Audio.play('bgmMenu'); this.sel = a.town || Math.max(...RK.Save.data.towns.unlocked); },
    tapTown(n) {
      const town = D.towns[n - 1], unlocked = RK.Save.data.towns.unlocked.includes(n);
      if (!unlocked) { UI.openModal({ title: `Town ${n} · ${town.nameTH}`, lines: [{ t: 'ยังไม่ปลดล็อก', size: 34, color: '#B05050' }, `เงื่อนไข: ผ่าน Town ${n - 1} Stage 15`, `บอสประจำเมือง: ${D.enemies[town.boss].nameTH}`], buttons: [{ label: 'ตกลง', color: 'green', forcePill: true }] }); return; }
      if (this.sel === n) return this.enterTown();
      this.sel = n;
    },
    enterTown() {
      const n = this.sel, sd = RK.Save.data;
      if (!sd.seenStory['c' + n + 'i'] && n > 1 && D.story[n - 1]) return Scenes.playStory(n, 'intro', () => E.setScene(Scenes.stageSelect, { town: n }));
      E.setScene(Scenes.stageSelect, { town: n });
    },
    draw(ctx) {
      const sd = RK.Save.data, page = this.sel > 8 ? 2 : 1, ch2 = sd.towns.unlocked.includes(9);
      // chapter 2 = the same 8 towns at night (the painted map darkened at runtime)
      A.fitImg(ctx, A.get(page === 2 ? 'BG_SELECT_TOWN_NIGHT' : 'BG_SELECT_TOWN') || A.get('BG_SELECT_TOWN'), 0, 0, E.W, E.H);
      if (page === 2) { ctx.fillStyle = 'rgba(30,20,70,0.85)'; UI.roundRect(ctx, 380, 102, 520, 48, 24); ctx.fill(); UI.text(ctx, '🌙 บทที่ 2 · คืนซอมบี้', 640, 127, { size: 28, color: '#E6E9FF', outlineColor: '#1E1446' }); }
      D.towns.filter(t => page === 2 ? t.id > 8 : t.id <= 8).forEach((t, i) => {
        const r = TOWN_CARDS[i], unlocked = sd.towns.unlocked.includes(t.id), [cx, cy] = STAR_TXT[i];
        ctx.fillStyle = 'rgba(70,40,60,0.96)'; UI.roundRect(ctx, cx - 44, cy - 19, 92, 38, 12); ctx.fill();
        UI.text(ctx, `${RK.Save.totalStars(t.id)}/45`, cx + 2, cy + 1, { size: 22, outlineColor: '#3a1a30' });
        if (!unlocked) { ctx.fillStyle = 'rgba(30,20,40,0.55)'; UI.roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 26); ctx.fill(); A.drawFit(ctx, 'UI_ICON_LOCK', r.x + r.w / 2 - 50, r.y + r.h / 2 - 80, 100, 100); }
        if (this.sel === t.id) { ctx.strokeStyle = '#FFE14D'; ctx.lineWidth = 8; UI.roundRect(ctx, r.x, r.y, r.w, r.h, 30); ctx.stroke(); }
        UI.area(r, () => { RK.Audio.play('buttonClick'); this.tapTown(t.id); });
      });
      // live town info panel (covers the painted Town 1 example)
      const T = D.towns[this.sel - 1], px = 1158, py = 18, pw = 500, ph = 715;
      UI.panel(ctx, px, py, pw, ph, { r: 30 });
      UI.text(ctx, `TOWN ${T.id}`, px + pw / 2, py + 40, { size: 24, color: '#9A6A3A', outline: false });
      UI.text(ctx, T.nameTH, px + pw / 2, py + 80, { size: 36, color: '#FF7FB0', outlineColor: '#6B3F1C' });
      A.drawFit(ctx, D.maps[T.map].asset, px + 30, py + 110, pw - 60, 230);
      UI.text(ctx, `ผ่าน ${RK.Save.clearedCount(T.id)}/15 ด่าน · ดาว ${RK.Save.totalStars(T.id)}/45`, px + pw / 2, py + 365, { size: 24, color: '#6B3F1C', outline: false });
      UI.text(ctx, 'ศัตรูหลักในเมืองนี้', px + pw / 2, py + 405, { size: 22, color: '#9A6A3A', outline: false });
      T.basic.concat(T.special).slice(0, 5).forEach((id, i) => A.fitImg(ctx, A.get(D.enemies[id].asset), px + 30 + i * 90, py + 425, 84, 92, true));
      UI.text(ctx, 'บอสประจำเมือง', px + pw / 2, py + 545, { size: 22, color: '#9A6A3A', outline: false });
      A.fitImg(ctx, A.get(D.enemies[T.boss].asset), px + 40, py + 560, 130, 140, true);
      UI.text(ctx, D.enemies[T.boss].nameTH, px + 320, py + 610, { size: 26, color: '#B05050', outline: false, maxW: 300 });
      if (T.moon) {   // chapter 2: the boss stage gives a Moon hero
        const got = RK.Save.isOwned(T.moon); UI.text(ctx, got ? 'ได้ฮีโร่จันทราแล้ว ✓' : 'ชนะบอสได้ฮีโร่:', px + 320, py + 648, { size: 17, color: '#5A4FC8', outline: false });
        A.fitImg(ctx, got ? A.get(D.characters[T.moon].asset) : A.silhouette(D.characters[T.moon].asset), px + 410, py + 612, 70, 76, true);
        UI.text(ctx, D.characters[T.moon].nameTH, px + 300, py + 676, { size: 15, color: '#5A4FC8', outline: false, maxW: 220 });
      } else UI.text(ctx, 'แตะเมืองซ้ำหรือกดเริ่มเล่น', px + 320, py + 650, { size: 18, color: '#9A6A3A', outline: false });
      UI.area(R(1213, 751, 400, 109), () => { RK.Audio.play('buttonClick'); this.enterTown(); });
      UI.btn(ctx, { label: 'กลับ', icon: 'UI_ICON_ARROW_LEFT', color: 'gray', forcePill: true, x: 10, y: 868, w: 200, h: 66, size: 26 }, () => E.setScene(Scenes.lobby));
      UI.btn(ctx, { label: 'เนื้อเรื่อง', color: 'pink', forcePill: true, x: 230, y: 868, w: 200, h: 66, size: 24 }, () => Scenes.playStory(this.sel, 'intro', () => E.setScene(Scenes.townSelect, { town: this.sel })));
      // chapter pages
      UI.btn(ctx, { label: 'บทที่ 1', color: page === 1 ? 'yellow' : 'gray', forcePill: true, x: 470, y: 868, w: 200, h: 66, size: 24 }, () => { if (page !== 1) this.sel = Math.min(8, Math.max(...sd.towns.unlocked.filter(n => n <= 8))); });
      UI.btn(ctx, { label: ch2 ? 'บทที่ 2 🌙' : '🔒 บทที่ 2', color: page === 2 ? 'purple' : ch2 ? 'blue' : 'gray', forcePill: true, x: 690, y: 868, w: 230, h: 66, size: 24 }, () => {
        if (!ch2) return UI.toast('ผ่าน Town 8 ด่าน 15 (บอสสุดท้าย) เพื่อปลดล็อกบทที่ 2 · คืนซอมบี้');
        if (page !== 2) this.sel = Math.max(...sd.towns.unlocked.filter(n => n > 8)); });
    }
  });

  // ---------------- Team & booster strip (shared by stage select and pre-battle) ----------------
  Scenes.teamStrip = function (ctx, x, y, w, scene) {
    const sd = RK.Save.data, t = sd.teams;
    UI.tabs(ctx, t.presets.map((p, i) => `ทีม ${i + 1}`), t.active, x, y, w, 52, i => { t.active = i; RK.Save.save('team'); });
    const deck = RK.Save.deck;
    UI.text(ctx, `${t.presets[t.active].name} · พลังทีม ${RK.Prog.teamPower(deck)}`, x + 10, y + 78, { size: 20, align: 'left', color: '#6B3F1C', outline: false });
    for (let i = 0; i < 8; i++) {
      const id = deck[i], cx = x + i * (w / 8), s = w / 8 - 8;
      UI.box(ctx, cx, y + 96, s, s * 1.1, '#FFF9EE', '#D9B98C', 12);
      if (id) { const st = RK.Prog.stats(id); A.fitImg(ctx, A.skin(D.characters[id].asset, st.costume), cx + 4, y + 100, s - 8, s * 1.1 - 22, true); UI.text(ctx, D.characters[id].cost, cx + s / 2, y + 96 + s * 1.1 - 12, { size: 15, color: '#FFE14D' }); }
    }
    UI.btn(ctx, { x: x + w - 200, y: y + 64, w: 200, h: 30, label: 'แก้ทีม ✎', color: 'blue', forcePill: true, size: 18 }, () => E.setScene(Scenes.team, { back: scene, backArgs: scene.args }));
  };
  Scenes.boosterStrip = function (ctx, x, y, sel) {
    const sd = RK.Save.data; let i = 0;
    for (const k in D.boosters) {
      const b = D.boosters[k], n = sd.boosters[k] || 0, on = sel.includes(k), r = R(x + i * 112, y, 104, 104);
      UI.box(ctx, r.x, r.y, r.w, r.h, on ? '#FFE9F3' : '#FFF9EE', on ? '#FF7FB0' : '#D9B98C', 14);
      A.drawFit(ctx, b.icon, r.x + 20, r.y + 8, 64, 56); UI.text(ctx, '×' + n, r.x + r.w - 18, r.y + 16, { size: 16 });
      UI.text(ctx, b.name, r.x + r.w / 2, r.y + 84, { size: 13, color: '#6B3F1C', outline: false, maxW: 98 });
      if (on) A.drawFit(ctx, 'UI_ICON_CHECK', r.x + r.w - 34, r.y + r.h - 34, 32, 32);
      UI.area(r, () => { if (on) sel.splice(sel.indexOf(k), 1); else if (n > 0) sel.push(k); else UI.toast('ไม่มีบูสเตอร์นี้ — ซื้อได้ที่ร้านโดนัท'); });
      i++;
    }
  };

  // ---------------- Select Stage (doc 15.4) ----------------
  Scenes.stageSelect = Scenes.make({
    init(a) { RK.Audio.play('bgmMenu'); this.town = a.town || 1; this.sel = a.select || this.firstOpen(); this.boost = []; },
    firstOpen() { const sd = RK.Save.data; let last = 'T' + this.town + '-S1'; for (let n = 1; n <= 15; n++) { const id = `T${this.town}-S${n}`; if (sd.unlockedStages.includes(id)) last = id; } return last; },
    nodeRect(n) { const i = n - 1, col = i % 5, row = Math.floor(i / 5); return R(64 + col * 182, 150 + row * 200, 152, 168); },
    start() {
      const deck = RK.Save.deck;
      if (!deck.some(id => D.characters[id].atk > 0)) return UI.toast('ทีมต้องมีตัวโจมตีอย่างน้อย 1 ตัว');
      E.setScene(RK.Battle, { stageId: this.sel, deck: deck.slice(), boosters: this.boost.slice() });
    },
    draw(ctx) {
      const sd = RK.Save.data, town = D.towns[this.town - 1], st = D.stages[this.sel];
      Scenes.frame(ctx, { title: `Town ${town.id} · ${town.nameTH}`, bg: D.maps[town.map].asset, back: () => E.setScene(Scenes.townSelect, { town: this.town }) });
      UI.panel(ctx, 30, 120, 950, 650, {});
      for (let n = 1; n <= 15; n++) {
        const id = `T${this.town}-S${n}`, r = this.nodeRect(n), open = sd.unlockedStages.includes(id), rec = sd.stages[id];
        const isBoss = n === 15, isMini = n === 10;
        A.drawFit(ctx, 'UI_CARD_FRAME_EMPTY', r.x, r.y, r.w, r.h);
        if (this.sel === id) { ctx.strokeStyle = '#FF7FB0'; ctx.lineWidth = 7; UI.roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 26); ctx.stroke(); }
        if (isBoss || isMini) A.fitImg(ctx, A.get(D.enemies[isBoss ? town.boss : town.mini].asset), r.x + 30, r.y + 22, r.w - 60, 70);
        UI.text(ctx, String(n), r.x + r.w / 2, r.y + (isBoss || isMini ? 104 : 66), { size: isBoss || isMini ? 34 : 54, color: open ? (isBoss ? '#FF6B6B' : isMini ? '#FFB13B' : '#FFE14D') : '#C8B8A8' });
        if (isBoss || isMini) UI.text(ctx, isBoss ? 'BOSS' : 'MINI BOSS', r.x + r.w / 2, r.y + 18, { size: 16, color: '#FF6B6B' });
        for (let s = 0; s < 3; s++) A.drawFit(ctx, rec && rec.stars[s] ? 'UI_ICON_STAR' : 'UI_ICON_STAR_BRONZE', r.x + 16 + s * 40, r.y + 118, 38, 38);
        if (!open) { ctx.fillStyle = 'rgba(60,40,30,0.45)'; UI.roundRect(ctx, r.x + 8, r.y + 8, r.w - 16, r.h - 16, 22); ctx.fill(); A.drawFit(ctx, 'UI_ICON_LOCK', r.x + r.w / 2 - 30, r.y + 40, 60, 60); }
        UI.area(r, () => { if (!open) return UI.toast(`ผ่านด่าน ${n - 1} ก่อนเพื่อปลดล็อก`); RK.Audio.play('buttonClick'); this.sel = id; });
      }
      Scenes.stageInfo(ctx, st, 1000, 110, 650, 360);
      UI.panel(ctx, 1000, 486, 650, 290, {});
      Scenes.teamStrip(ctx, 1020, 500, 610, Scenes.stageSelect);
      UI.text(ctx, 'บูสเตอร์ (แตะเพื่อใช้)', 60, 800, { size: 20, align: 'left', color: '#fff' });
      Scenes.boosterStrip(ctx, 260, 790, this.boost);
      UI.btn(ctx, { label: 'เริ่มเกม', x: 1290, y: 800, w: 340, h: 110 }, () => this.start());
    }
  });
  // stage info panel (doc 15.4: wave count, recommended power, enemy & boss preview, rewards)
  Scenes.stageInfo = function (ctx, st, x, y, w, h) {
    UI.panel(ctx, x, y, w, h, {});
    if (!st) return;
    const sd = RK.Save.data;
    UI.text(ctx, st.name, x + w / 2, y + 42, { size: 30, color: '#6B3F1C', outline: false, maxW: w - 40 });
    const pw = RK.Prog.teamPower(RK.Save.deck);
    UI.text(ctx, `Wave ${st.mode === 'endless' || st.endless ? '∞' : st.waves.length} · โดนัทเริ่ม ${st.startingDonut} · พลังแนะนำ ${st.recommendedPower || '-'}`, x + w / 2, y + 80, { size: 20, color: '#9A6A3A', outline: false });
    UI.text(ctx, `พลังทีมของคุณ ${pw}`, x + w / 2, y + 106, { size: 20, color: pw >= (st.recommendedPower || 0) ? '#3E9A2B' : '#D33', outline: false });
    const ens = st.zr ? ['ZR_TEDDY_KING'].concat(D.zrZombies) : []; (st.waves || []).forEach(wv => wv.spawns.forEach(g => { if (!ens.includes(g.enemy)) ens.push(g.enemy); }));
    ens.slice(0, Math.floor((w - 40) / 70) - 1).forEach((id, i) => { const e = D.enemies[id]; A.fitImg(ctx, A.get(e.asset), x + 24 + i * 70, y + 114, 62, 64, true); if (e.isBoss || e.miniBoss) UI.text(ctx, 'BOSS', x + 55 + i * 70, y + 122, { size: 13, color: '#FF6B6B' }); });
    Scenes.rewardRows(ctx, st, x + 16, y + 186, w - 32);
    (st.stars || []).forEach((s, i) => UI.text(ctx, `★ ${s.text}`, x + 30 + i * 205, y + h - 22, { size: 16, align: 'left', color: ((sd.stages[st.id] || { stars: [] }).stars[i]) ? '#3E9A2B' : '#9A6A3A', outline: false, maxW: 200 }));
  };
  // "what do I get?" — exact rewards from RK.Rewards (the same function win() uses): first clear vs replay
  Scenes.rewardRows = function (ctx, st, x, y, w) {
    if (st && st.zr) {   // Zombie Rush: per-wave pot + milestone chests
      const coop = st.mode === 'coop', w1 = D.zrWaveReward(1, coop), w10 = D.zrWaveReward(10, coop);
      UI.text(ctx, 'รางวัลสะสมทุกเวฟ (ยิ่งเวฟสูงยิ่งเยอะ):', x + 8, y + 6, { size: 18, align: 'left', color: '#6B3F1C', outline: false });
      let ix = x + 8; Object.keys(w1).forEach(k => { UI.item(ctx, k, w1[k], ix, y + 22, 54); ix += 60; });
      UI.text(ctx, 'เวฟ 10:', ix + 10, y + 50, { size: 17, align: 'left', color: '#2477B8', outline: false });
      ix += 80; ['zrTicket', 'gems', 'tickets', 'crystal'].forEach(k => { UI.item(ctx, k, w10[k], ix, y + 22, 54); ix += 60; });
      UI.text(ctx, (coop ? 'ทั้งสองคนได้รางวัลเต็ม · ' : '') + 'กดหยุด → จบเกมรับรางวัลได้ทุกเมื่อ · หลุด/ปิดเว็บรางวัลไม่หาย', x + 8, y + 100, { size: 16, align: 'left', color: '#9A6A3A', outline: false, maxW: w - 16 });
      return;
    }
    if (st && st.endless && st.mode === 'coop') {   // CO-OP endless: show what one cleared wave gives + milestones
      const w1 = D.coopEndlessWaveReward(1), w10 = D.coopEndlessWaveReward(10);
      UI.text(ctx, 'รางวัลสะสมทุกเวฟ (ยิ่งเวฟสูงยิ่งเยอะ):', x + 8, y + 6, { size: 18, align: 'left', color: '#6B3F1C', outline: false });
      let ix = x + 8; Object.keys(w1).forEach(k => { UI.item(ctx, k, w1[k], ix, y + 22, 54); ix += 60; });
      UI.text(ctx, 'ทุก 5 เวฟ +เพชร · ทุก 10 เวฟ:', ix + 10, y + 50, { size: 17, align: 'left', color: '#2477B8', outline: false });
      ix += 250; ['gems', 'tickets', 'crystal'].forEach(k => { UI.item(ctx, k, w10[k], ix, y + 22, 54); ix += 60; });
      UI.text(ctx, 'ทั้งสองคนได้รางวัลเท่ากัน · กดหยุด → จบเกมรับรางวัลได้ทุกเมื่อ', x + 8, y + 100, { size: 16, align: 'left', color: '#9A6A3A', outline: false });
      return;
    }
    if (!st || st.mode === 'vs' || st.mode === 'endless') {
      if (st && st.mode === 'endless') UI.text(ctx, 'รางวัล: ทอง 80/Wave + ทองจากซอมบี้ + เพชร 10 ทุก 5 Wave', x + w / 2, y + 40, { size: 20, color: '#6B3F1C', outline: false });
      return;
    }
    const P = RK.Rewards.preview(st), S = 56, farm = st.mode === 'farm';
    const row = (label, g, yy, done, note) => {
      UI.box(ctx, x, yy, w, S + 8, done ? '#EDEDED' : farm ? '#FFF4CC' : '#FFF9EE', done ? '#C8C8C8' : '#E6C48F', 14);
      UI.text(ctx, label, x + 70, yy + (note ? 22 : (S + 8) / 2), { size: 18, color: done ? '#999' : '#6B3F1C', outline: false, maxW: 128 });
      if (note) UI.text(ctx, note, x + 70, yy + 46, { size: 14, color: done ? '#999' : '#3E9A2B', outline: false, maxW: 128 });
      const keys = Object.keys(g).filter(k => k !== 'unlock' && g[k] > 0);
      let ix = x + 146;
      keys.slice(0, Math.floor((w - 150) / (S + 6))).forEach(k => { ctx.save(); if (done) ctx.globalAlpha = 0.45; UI.item(ctx, k, g[k], ix, yy + 4, S); ctx.restore(); ix += S + 6; });
      (g.unlock || []).filter(id => !RK.Save.isOwned(id)).slice(0, 2).forEach(id => { UI.box(ctx, ix, yy + 4, S, S, '#FFE9F3', '#FF7FB0', 12); A.fitImg(ctx, A.get(D.characters[id].asset), ix + 4, yy + 6, S - 8, S - 14, true); UI.text(ctx, 'ตัวใหม่', ix + S / 2, yy + S - 4, { size: 13, color: '#FF5E9A' }); ix += S + 6; });
    };
    if (farm) {
      row('ทุกครั้ง', P.repeat, y, false, P.goldMult > 1 ? `ทองซอมบี้ ×${P.goldMult}` : 'ได้เต็มทุกรอบ');
      const F = D.farms.find(f => f.id === st.farm), left = RK.Farm.left(st.farm);
      row('ครั้งแรก +', st.firstBonus || {}, y + S + 14, P.cleared, P.cleared ? '✓ รับแล้ว' : 'โบนัส');
      if (F && F.daily) UI.text(ctx, `วันนี้ได้รางวัลอีก ${left}/${F.daily} ครั้ง`, x + w - 4, y - 14, { size: 16, align: 'right', color: left ? '#2477B8' : '#D33', outline: false });
    } else {
      row('ผ่านครั้งแรก', P.first, y, P.cleared, P.cleared ? '✓ รับแล้ว' : null);
      row('เล่นซ้ำ', P.repeat, y + S + 14, false, '+ทองจากซอมบี้');
      if (P.star3) UI.text(ctx, `3 ดาวครั้งแรก +${P.star3} เพชร`, x + w - 4, y - 14, { size: 16, align: 'right', color: '#2477B8', outline: false });
    }
  };
  // Pre-battle for non-story modes
  Scenes.prebattle = function (stageId, opts) { E.setScene(Scenes.pre, Object.assign({ stageId }, opts || {})); };
  Scenes.pre = Scenes.make({
    init(a) { this.boost = []; },
    draw(ctx) {
      const st = D.stages[this.args.stageId];
      Scenes.frame(ctx, { title: st.zr ? 'Zombie Rush!' : st.mode === 'endless' ? 'โหมดไม่รู้จบ' : st.name, bg: D.maps[st.map].asset, back: this.args.back || (() => E.setScene(st.mode === 'cb' ? Scenes.catbeach : st.zr ? Scenes.zrush : st.mode === 'farm' ? Scenes.farm : st.mode === 'event' ? Scenes.event : st.mode === 'endless' ? Scenes.lobby : Scenes.modes, { id: st.event })) });
      Scenes.stageInfo(ctx, st, 40, 120, 800, 380);
      if (st.desc) UI.text(ctx, st.desc, 440, 525, { size: 22, color: '#FFFFFF', maxW: 780 });
      if (st.zr) UI.text(ctx, `สถิติสูงสุด: ผ่าน ${(RK.Save.data.zrSolo || { best: 0 }).best} เวฟ`, 440, 420, { size: 26, color: '#6B3F1C', outline: false });
      else if (st.mode === 'endless') { UI.text(ctx, `สถิติสูงสุด: WAVE ${RK.Save.data.endless.best}`, 440, 420, { size: 26, color: '#6B3F1C', outline: false }); }
      if (this.args.practice) UI.text(ctx, 'โหมดฝึก: กิจกรรมนี้ยังไม่เปิด — เล่นได้แต่ไม่ได้รางวัลกิจกรรม', 440, 440, { size: 20, color: '#D33', outline: false });
      UI.panel(ctx, 870, 120, 780, 380, {});
      Scenes.teamStrip(ctx, 890, 136, 740, Scenes.pre);
      UI.text(ctx, 'บูสเตอร์', 60, 560, { size: 22, align: 'left', color: '#fff' });
      Scenes.boosterStrip(ctx, 60, 590, this.boost);
      if (st.rules && st.rules.roles) UI.text(ctx, 'ใช้ได้เฉพาะ: ' + st.rules.roles.join(', '), 836, 740, { size: 22, color: '#fff' });
      const noMore = st.mode === 'farm' && RK.Farm.left(st.farm) <= 0;
      UI.btn(ctx, { label: noMore ? 'พรุ่งนี้มาใหม่' : 'เริ่มเกม', x: 1290, y: 780, w: 340, h: 110, disabled: noMore, why: 'ห้องนิรภัยเพชรได้รางวัลวันละ 3 ครั้ง' }, () => {
        const deck = RK.Save.deck;
        E.setScene(RK.Battle, { stageId: st.id, deck: deck.slice(), deck2: (RK.Save.data.teams.presets[(RK.Save.data.teams.active + 1) % 5].members.length ? RK.Save.data.teams.presets[(RK.Save.data.teams.active + 1) % 5].members : deck).slice(), boosters: this.boost.slice(), practice: this.args.practice });
      });
    }
  });

  // ---------------- Settings (doc 15.16) ----------------
  Scenes.openSettings = function (onClose) {
    const s = RK.Save.data.settings;
    const toggles = [['เพลงประกอบ (แต่งใหม่อัตโนมัติ)', 'musicOn'], ['แสดง HP Bar ตลอดเวลา', 'hpBarAlways'], ['แสดงตัวเลขดาเมจ', 'damageNumbers'], ['หยุดเกมอัตโนมัติเมื่อสลับแอป', 'autoPause'], ['สั่น (อุปกรณ์ที่รองรับ)', 'vibration']];
    UI.openModal({ title: 'ตั้งค่า', w: 1300, h: 760, customButtons: true,
      draw(ctx, b) {
        toggles.forEach((r, i) => { const y = b.y + 80 + i * 68; UI.text(ctx, r[0], b.x + 60, y + 28, { size: 24, align: 'left', color: '#6B3F1C', outline: false }); const tr = R(b.x + 470, y, 130, 52); A.drawFit(ctx, s[r[1]] ? 'UI_TOGGLE_ON' : 'UI_TOGGLE_OFF', tr.x, tr.y, tr.w, tr.h); UI.area(tr, () => { s[r[1]] = !s[r[1]]; RK.Save.save('settings'); RK.Music.applyVolume(); }); });
        const vol = (label, key, y) => { UI.text(ctx, label, b.x + 60, y + 26, { size: 24, align: 'left', color: '#6B3F1C', outline: false }); for (let k = 0; k < 5; k++) { const r = R(b.x + 400 + k * 46, y + 30 - k * 6, 38, 20 + k * 6); ctx.fillStyle = s[key] >= (k + 1) * 0.2 - 0.01 ? '#FF7FB0' : '#E8D7BE'; UI.roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill(); UI.area(R(r.x - 4, y, 46, 60), () => { s[key] = (k + 1) * 0.2; RK.Save.save('settings'); RK.Music.applyVolume(); }); } };
        vol('ความดังเพลง', 'music', b.y + 420); vol('ความดังเสียงเอฟเฟกต์', 'sfx', b.y + 490);
        UI.text(ctx, RK.Audio.hasFiles() ? '' : '(ยังไม่มีไฟล์เสียงเอฟเฟกต์ใน Asset)', b.x + 60, b.y + 570, { size: 18, align: 'left', color: '#9A6A3A', outline: false });
        // right column
        const cx = b.x + 680, row = (label, y) => UI.text(ctx, label, cx, y, { size: 24, align: 'left', color: '#6B3F1C', outline: false });
        row('คุณภาพกราฟิก / ความละเอียด', b.y + 100);
        ['low', 'medium', 'high'].forEach((q, i) => UI.btn(ctx, { x: cx + i * 180, y: b.y + 120, w: 170, h: 56, label: { low: 'ประหยัด', medium: 'กลาง', high: 'สูง' }[q], color: s.graphics === q ? 'pink' : 'gray', forcePill: true, size: 22 }, () => { s.graphics = q; RK.Save.save('settings'); E.resize(); }));
        row('ความเร็วเกมเริ่มต้น', b.y + 210);
        [1, 2, 3].forEach((v, i) => UI.btn(ctx, { x: cx + i * 180, y: b.y + 230, w: 170, h: 56, label: '×' + v, color: s.battleSpeed === v ? 'pink' : 'gray', forcePill: true, size: 22 }, () => { s.battleSpeed = v; RK.Save.save('settings'); }));
        // big bright mouse cursor (js/core/cursor.js) — for playing with a mouse on PC/Mac
        row('เคอร์เซอร์เมาส์ (ขนาด / สี)', b.y + 312);
        [['normal', 'ปกติ'], ['big', 'ใหญ่'], ['huge', 'ใหญ่มาก']].forEach(([v, l], i) => UI.btn(ctx, { x: cx + i * 150, y: b.y + 330, w: 140, h: 52, label: l, color: (s.cursorSize || 'big') === v ? 'pink' : 'gray', forcePill: true, size: 22 }, () => { s.cursorSize = v; RK.Save.save('settings'); }));
        Object.entries(RK.Cursor.COLORS).forEach(([k, col], i) => { const r = R(cx + 460 + i * 52, b.y + 333, 44, 44), on = (s.cursorColor || 'yellow') === k;
          ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(r.x + 22, r.y + 22, on ? 24 : 20, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(r.x + 22, r.y + 22, on ? 19 : 16, 0, Math.PI * 2); ctx.fill();
          if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); } UI.area(r, () => { s.cursorColor = k; if (!s.cursorSize || s.cursorSize === 'normal') s.cursorSize = 'big'; RK.Save.save('settings'); }); });
        row(`บัญชี: ${RK.Save.data.profile.playerId} (เก็บในเครื่องนี้) · ภาษาไทย`, b.y + 410);
        UI.btn(ctx, { x: cx, y: b.y + 430, w: 180, h: 60, label: 'บันทึกเลย', color: 'green', forcePill: true, size: 22 }, () => { if (RK.Save.save('manual')) UI.toast('บันทึกแล้ว'); });
        UI.btn(ctx, { x: cx + 190, y: b.y + 430, w: 410, h: 60, label: '📲 ย้ายเซฟ คอม ↔ iPad', color: 'blue', forcePill: true, size: 22 }, () => { UI.closeModal(); E.setScene(Scenes.saveXfer, {}); });
        UI.btn(ctx, { x: cx, y: b.y + 510, w: 280, h: 60, label: 'กลับหน้าแรก', color: 'brown', forcePill: true, size: 22 }, () => { UI.closeModal(); E.setScene(Scenes.title); });
        UI.modal._btns = [
          { label: 'รีเซ็ตข้อมูล', color: 'red', forcePill: true, x: b.x + 60, y: b.y + b.h - 110, w: 300, h: 80, size: 28, action: () => Scenes.resetData(onClose) },
          { label: 'ปิด', color: 'green', forcePill: true, x: b.x + b.w - 330, y: b.y + b.h - 110, w: 260, h: 80, size: 30, action: () => onClose && onClose() }];
      } });
  };
  Scenes.exportSave = function () {
    const code = RK.Save.exportCode();
    let copied = false;
    try { navigator.clipboard.writeText(code).then(() => UI.toast('คัดลอกรหัสเซฟแล้ว'), () => { }); copied = true; } catch (e) { }
    UI.textInput({ title: 'รหัสเซฟของคุณ', value: code, mono: true, max: 999999, lines: ['คัดลอกรหัสนี้ไปวางในอุปกรณ์อื่น (นำเข้าเซฟ)'] }, () => { });
  };
  Scenes.importSave = function () {
    UI.textInput({ title: 'นำเข้าเซฟ', placeholder: 'วางรหัสเซฟที่นี่', mono: true, max: 999999, lines: ['ข้อมูลปัจจุบันจะถูกแทนที่'] }, v => {
      if (!v) return; if (RK.Save.importCode(v)) { UI.toast('นำเข้าเซฟสำเร็จ'); E.setScene(Scenes.lobby); } else UI.toast('รหัสเซฟไม่ถูกต้อง');
    });
  };
  // ---------------- Move a save between devices (PC ↔ iPad) — v1.4.3 ----------------
  // 1) 6-digit code: the sending device opens a direct link (same PeerJS service as online play) under a code the player
  //    picks (random, or their own fixed number); the other device types it and receives the whole save. Nothing is kept
  //    on a server, so both devices must be open at the same time.  2) save file (.txt) for LINE / AirDrop / USB.
  const X = RK.SaveXfer = {
    active: false, role: null, status: '', err: false, got: null, done: false,
    start(role, code) { X.stop(); X.active = true; X.role = role; X.got = null; X.done = false; X.err = false; X.code = code;
      X.status = role === 'send' ? 'กำลังเปิดรหัส…' : 'กำลังเชื่อมต่อกับเครื่องที่ส่ง…';
      if (role === 'send') RK.Net.host('SV' + code); else RK.Net.join('SV' + code); },
    stop() { if (X.active) { X.active = false; RK.Net.close(); } X.role = null; },
    summary() { const sd = RK.Save.data; return { name: sd.profile.name, level: sd.profile.level, gold: sd.cur.gold, gems: sd.cur.gems, chars: Object.keys(sd.characters.owned).length, stages: Object.keys(sd.stages || {}).length }; },
    onNet(ev, data) {
      if (ev === 'hosting') { X.status = 'รอเครื่องปลายทางใส่รหัส… (เปิดหน้านี้ค้างไว้)'; X.err = false; }
      else if (ev === 'connected') {
        if (X.role === 'send') { RK.Save.save('xfer'); X.status = 'เชื่อมต่อแล้ว กำลังส่งเซฟ…'; RK.Net.send({ t: 'saveXfer', v: D.config.version, code: RK.Save.exportCode(), info: X.summary() }); }
        else X.status = 'เชื่อมต่อแล้ว กำลังรับเซฟ…';
      } else if (ev === 'error') { X.status = /ไม่พบห้อง/.test(data) ? 'ไม่พบรหัสนี้ — ตรวจรหัสอีกครั้ง และให้เครื่องที่ส่งกด "เริ่มส่งเซฟ" เปิดค้างไว้' : data; X.err = true; X.active = false; RK.Net.close(); }
      else if ((ev === 'closed' || ev === 'dropped') && !X.done && !X.got) { X.status = 'การเชื่อมต่อขาด — ลองใหม่อีกครั้ง'; X.err = true; }
    },
    onMsg(m) {
      if (m.t === 'saveXfer' && X.role === 'recv') { X.got = m; X.status = 'ได้รับเซฟแล้ว — ตรวจข้อมูลแล้วกดยืนยัน'; }
      if (m.t === 'saveXferOk' && X.role === 'send') { X.done = true; X.status = '✅ ส่งเซฟสำเร็จ! อีกเครื่องโหลดเซฟเรียบร้อยแล้ว'; setTimeout(() => X.stop(), 800); }
      if (m.t === 'saveXferNo' && X.role === 'send') { X.status = 'เครื่องปลายทางยกเลิกการรับเซฟ'; X.err = true; setTimeout(() => X.stop(), 800); }
    },
    apply(code, after) {
      if (!RK.Save.importCode(code)) return UI.toast('ข้อมูลเซฟเสียหาย นำเข้าไม่ได้'), false;
      RK.Save.hasSave = true; RK.Music.applyVolume && RK.Music.applyVolume(); UI.toast('โหลดเซฟสำเร็จ!', 3); after && after(); return true;
    },
    download() {
      const sd = RK.Save.data; RK.Save.save('file');
      const blob = new Blob(['RKZSAVE1\n' + RK.Save.exportCode()], { type: 'text/plain' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `rilakkuma-save-${(sd.profile.name || 'player').replace(/[^\w฀-๿-]/g, '')}-Lv${sd.profile.level}-${RK.Time.dayKey()}.txt`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); UI.toast('บันทึกไฟล์เซฟแล้ว (ดูในโฟลเดอร์ดาวน์โหลด)', 3);
    },
    openFile(onRead) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.txt,text/plain'; inp.style.cssText = 'position:fixed;left:-2000px;top:0;width:10px;height:10px;opacity:0;';   // not display:none — iPad Safari ignores click() on hidden inputs
      inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => onRead(String(r.result).replace(/^RKZSAVE1\s*/, '').trim()); r.readAsText(f); setTimeout(() => inp.remove(), 0); };
      document.body.appendChild(inp);
      // the game reacts on touch-DOWN, but browsers (iPad Safari, Chrome) only open a file picker from a finger/mouse
      // RELEASE → open it on the next pointerup / touchend of this same tap
      let fired = false; const fire = () => { if (fired) return; fired = true; window.removeEventListener('pointerup', fire, true); window.removeEventListener('touchend', fire, true); inp.click(); };
      window.addEventListener('pointerup', fire, true); window.addEventListener('touchend', fire, true);
      setTimeout(() => { if (!fired) { window.removeEventListener('pointerup', fire, true); window.removeEventListener('touchend', fire, true); fired = true; try { inp.click(); } catch (e) { } } }, 1500);
    }
  };
  // ☁ cloud save on the game's own Vercel site (api/cloudsave.js + a PRIVATE Vercel Blob store) — v1.4.4
  const C = RK.Cloud = {
    busy: false, status: '', err: false, got: null,
    key() { const st = RK.Save.data.settings; if (!st.cloudKey || st.cloudKey.length < 16) { const a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 256); st.cloudKey = Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); RK.Save.save('cloud-key'); } return st.cloudKey; },
    why(r, j) {
      if (!j) return 'เซฟออนไลน์ใช้ได้บนเว็บ Vercel ของเกมเท่านั้น (และต้องเปิด Vercel Blob ก่อน)';
      return { 'not-found': 'ไม่พบเซฟของรหัสนี้ — ตรวจตัวเลขอีกครั้ง', taken: 'รหัสนี้มีคนใช้แล้ว — สุ่มรหัสใหม่หรือตั้งเลขอื่น', 'no-store': 'เว็บยังไม่ได้เปิด Vercel Blob (Storage → Blob แบบ Private → Connect → Redeploy)',
        'bad-code': 'รหัสต้องเป็นตัวเลข 6 หลัก', 'bad-data': 'เซฟใหญ่เกินไป' }[j.error] || ('เซิร์ฟเวอร์ขัดข้อง (' + r.status + ')');
    },
    async call(method, code, body) {
      let r, j = null;
      try { r = await fetch('api/cloudsave' + (method === 'GET' ? '?code=' + code : ''), method === 'GET' ? { cache: 'no-store' } : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (e) { return { ok: false, msg: 'ต่ออินเทอร์เน็ตไม่ได้ — ลองใหม่อีกครั้ง' }; }
      if ((r.headers.get('content-type') || '').includes('json')) { try { j = await r.json(); } catch (e) { } }
      return r.ok && j ? { ok: true, j } : { ok: false, msg: C.why(r, j) };
    },
    async upload(code) {
      if (C.busy) return; C.busy = true; C.err = false; C.status = 'กำลังบันทึกขึ้นคลาวด์…'; RK.Save.save('cloud');
      const res = await C.call('POST', code, { code, key: C.key(), data: RK.Save.exportCode(), info: RK.SaveXfer.summary(), v: D.config.version });
      C.busy = false;
      if (!res.ok) { C.err = true; C.status = res.msg; return false; }
      const st = RK.Save.data.settings; st.cloudSavedAt = res.j.savedAt; st.cloudCode = code; RK.Save.save('cloud');
      C.status = `✅ บันทึกเซฟแล้ว! อีกเครื่องกด "โหลดเซฟด้วยรหัส" แล้วใส่ ${code}`; return true;
    },
    async load(code) {
      if (C.busy) return; C.busy = true; C.err = false; C.got = null; C.status = 'กำลังโหลดเซฟ ' + code + '…';
      const res = await C.call('GET', code);
      C.busy = false;
      if (!res.ok) { C.err = true; C.status = res.msg; return; }
      C.got = Object.assign({ code }, res.j); C.status = 'พบเซฟแล้ว — ตรวจข้อมูลแล้วกดยืนยัน';
    }
  };
  const fmtWhen = t => { if (!t) return 'ยังไม่เคย'; const d = new Date(t); return d.toLocaleDateString('th-TH') + ' ' + d.toLocaleTimeString('th-TH').slice(0, 5); };
  const describe = code => { try { const d = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); return { name: d.profile.name, level: d.profile.level, gold: d.cur.gold, gems: d.cur.gems, chars: Object.keys(d.characters.owned).length, stages: Object.keys(d.stages || {}).length }; } catch (e) { return null; } };
  const confirmLoad = (info, code, onYes, onNo) => UI.confirm('แทนที่เซฟในเครื่องนี้?', [`เซฟที่จะโหลด: ${info.name} · Lv.${info.level} · ตัวละคร ${info.chars} ตัว · ผ่าน ${info.stages} ด่าน`,
    `ทอง ${RK.Eco.fmt(info.gold)} · เพชร ${RK.Eco.fmt(info.gems)}`, `ข้อมูลในเครื่องนี้ตอนนี้ (Lv.${RK.Save.data.profile.level}) จะถูกแทนที่`], () => onYes(), 'โหลดเซฟนี้');
  Scenes.saveXfer = Scenes.make({
    init(a) { this.tab = a.tab || 0; const st = RK.Save.data.settings; if (!/^\d{6}$/.test(st.xferCode || '')) st.xferCode = String(Math.floor(100000 + Math.random() * 900000)); },
    exit() { X.stop(); },
    draw(ctx) {
      const sd = RK.Save.data, st = sd.settings, back = () => { X.stop(); E.setScene(this.args.back === 'title' ? Scenes.title : Scenes.lobby); };
      Scenes.frame(ctx, { title: 'ย้ายเซฟข้ามเครื่อง', back });
      UI.tabs(ctx, ['☁ เซฟออนไลน์ (รหัส)', 'ส่งตรง (เปิด 2 เครื่อง)', 'รับตรง', 'ไฟล์เซฟ / รหัสยาว'], this.tab, 60, 110, 1550, 62, i => { if (i !== this.tab) { X.stop(); C.got = null; C.status = ''; } this.tab = i; });
      UI.panel(ctx, 60, 195, 1550, 710, {});
      const statusLine = y => { if (X.status) UI.text(ctx, X.status, E.W / 2, y, { size: 28, color: X.err ? '#D33' : X.done ? '#3E9A2B' : '#2477B8', outline: false, maxW: 1450 }); };
      if (this.tab === 0) {
        UI.text(ctx, 'บันทึกเซฟขึ้นเว็บด้วยรหัส 6 หลัก → เครื่องไหนก็ได้ใส่เลขเดียวกันเพื่อโหลดเซฟ (ไม่ต้องเปิดพร้อมกัน)', E.W / 2, 245, { size: 24, color: '#6B3F1C', outline: false });
        if (!C.got) {
          const code = st.xferCode;
          UI.text(ctx, `รหัสเซฟของคุณ · บันทึกล่าสุด: ${fmtWhen(st.cloudSavedAt)}`, E.W / 2, 300, { size: 24, color: '#A54FE0', outline: false });
          code.split('').forEach((d, i) => { const x = E.W / 2 - 330 + i * 112; UI.box(ctx, x, 325, 100, 120, '#fff', '#8B5A2B', 18); UI.text(ctx, d, x + 50, 387, { size: 74, color: '#5A3212', outline: false }); });
          UI.btn(ctx, { x: 330, y: 470, w: 320, h: 70, label: '🎲 สุ่มรหัสใหม่', color: 'yellow', forcePill: true, size: 24 }, () => { st.xferCode = String(Math.floor(100000 + Math.random() * 900000)); RK.Save.save('settings'); C.status = ''; });
          UI.btn(ctx, { x: 676, y: 470, w: 320, h: 70, label: '✏️ ตั้งรหัสเอง', color: 'blue', forcePill: true, size: 24 }, () => UI.textInput({ title: 'ตั้งรหัสเซฟ (ตัวเลข 6 หลัก)', value: st.xferCode, max: 6, mono: true, lines: ['ใช้เลขเดิมได้ทุกครั้ง จำง่าย'] }, v => {
            v = String(v || '').replace(/\D/g, ''); if (v.length !== 6) return UI.toast('ต้องเป็นตัวเลข 6 หลัก'); st.xferCode = v; RK.Save.save('settings'); C.status = ''; }));
          UI.btn(ctx, { x: 1022, y: 470, w: 320, h: 70, label: '☁ บันทึกเซฟขึ้นเว็บ', color: 'green', forcePill: true, size: 24, disabled: C.busy }, () => C.upload(st.xferCode));
          UI.box(ctx, 330, 570, 1012, 4, '#E6C48F', null, 2);
          UI.btn(ctx, { x: E.W / 2 - 300, y: 600, w: 600, h: 96, label: C.busy ? 'กำลังทำงาน…' : '⬇ โหลดเซฟด้วยรหัส (เครื่องใหม่)', color: C.busy ? 'gray' : 'pink', forcePill: true, size: 30, disabled: C.busy }, () => UI.textInput({ title: 'ใส่รหัสเซฟ 6 หลัก', max: 6, mono: true, placeholder: '123456', lines: ['รหัสที่บันทึกไว้จากอีกเครื่อง'] }, v => {
            v = String(v || '').replace(/\D/g, ''); if (v.length !== 6) return UI.toast('ต้องเป็นตัวเลข 6 หลัก'); C.load(v); }));
          if (C.status) UI.text(ctx, C.status, E.W / 2, 735, { size: 25, color: C.err ? '#D33' : C.status.startsWith('✅') ? '#3E9A2B' : '#2477B8', outline: false, maxW: 1450 });
          UI.para(ctx, 'เครื่องเก่า: กด "บันทึกเซฟขึ้นเว็บ" (กดซ้ำเมื่อไรก็ได้เพื่ออัปเดต) · เครื่องใหม่: "โหลดเซฟด้วยรหัส" → ใส่เลขเดียวกัน → ยืนยัน · เครื่องที่โหลดแล้วก็บันทึกทับรหัสเดิมได้ · อย่าบอกรหัสให้คนอื่น', 140, 790, 1390, { size: 20 });
        } else {
          const g = C.got, i = g.info || describe(g.data) || {};
          UI.box(ctx, 360, 290, 950, 260, '#FFF9EE', '#D9B98C', 22);
          UI.text(ctx, `${i.name} · Lv.${i.level}`, E.W / 2, 345, { size: 40, color: '#6B3F1C', outline: false });
          UI.text(ctx, `ตัวละคร ${i.chars} ตัว · ผ่าน ${i.stages} ด่าน · ทอง ${RK.Eco.fmt(i.gold || 0)} · เพชร ${RK.Eco.fmt(i.gems || 0)}`, E.W / 2, 405, { size: 26, color: '#9A6A3A', outline: false });
          UI.text(ctx, `รหัส ${g.code} · บันทึกเมื่อ ${fmtWhen(g.savedAt)}`, E.W / 2, 450, { size: 22, color: '#A54FE0', outline: false });
          UI.text(ctx, `ข้อมูลในเครื่องนี้ตอนนี้: ${sd.profile.name} · Lv.${sd.profile.level} (จะถูกแทนที่)`, E.W / 2, 505, { size: 22, color: '#D33', outline: false });
          UI.btn(ctx, { x: 470, y: 585, w: 340, h: 90, label: 'ยกเลิก', color: 'gray', forcePill: true, size: 30 }, () => { C.got = null; C.status = ''; });
          UI.btn(ctx, { x: 860, y: 585, w: 340, h: 90, label: '✓ โหลดเซฟนี้', color: 'green', forcePill: true, size: 30 }, () => {
            const code = g.code; if (X.apply(g.data)) { const s2 = RK.Save.data.settings; s2.xferCode = code; RK.Save.save('cloud-load'); C.got = null; C.status = ''; E.setScene(Scenes.lobby); } });
        }
      } else if (this.tab === 1) {
        UI.text(ctx, 'เครื่องนี้มีเซฟที่ต้องการย้าย (เช่น คอม) → เปิดรหัส แล้วไปใส่รหัสเดียวกันที่อีกเครื่อง (เช่น iPad)', E.W / 2, 245, { size: 24, color: '#6B3F1C', outline: false });
        const s = X.summary(); UI.text(ctx, `เซฟของเครื่องนี้: ${s.name} · Lv.${s.level} · ตัวละคร ${s.chars} ตัว · ทอง ${RK.Eco.fmt(s.gold)} · เพชร ${RK.Eco.fmt(s.gems)}`, E.W / 2, 290, { size: 22, color: '#9A6A3A', outline: false });
        const code = st.xferCode, on = X.active && X.role === 'send';
        UI.text(ctx, 'รหัสย้ายเซฟของคุณ', E.W / 2, 350, { size: 26, color: '#A54FE0', outline: false });
        code.split('').forEach((d, i) => { const x = E.W / 2 - 330 + i * 112; UI.box(ctx, x, 380, 100, 130, on ? '#FFF4D6' : '#fff', on ? '#FF7FB0' : '#8B5A2B', 18); UI.text(ctx, d, x + 50, 447, { size: 80, color: '#5A3212', outline: false }); });
        if (!on) {
          UI.btn(ctx, { x: 330, y: 545, w: 320, h: 76, label: '🎲 สุ่มรหัสใหม่', color: 'yellow', forcePill: true, size: 26 }, () => { st.xferCode = String(Math.floor(100000 + Math.random() * 900000)); RK.Save.save('settings'); });
          UI.btn(ctx, { x: 676, y: 545, w: 320, h: 76, label: '✏️ ตั้งรหัสเอง', color: 'blue', forcePill: true, size: 26 }, () => UI.textInput({ title: 'ตั้งรหัสย้ายเซฟ (ตัวเลข 6 หลัก)', value: st.xferCode, max: 6, mono: true, lines: ['ใช้ตัวเลขเดิมได้ทุกครั้ง จำง่าย'] }, v => {
            v = String(v || '').replace(/\D/g, ''); if (v.length !== 6) return UI.toast('ต้องเป็นตัวเลข 6 หลัก'); st.xferCode = v; RK.Save.save('settings'); }));
          UI.btn(ctx, { x: 1022, y: 545, w: 320, h: 76, label: '▶ เริ่มส่งเซฟ', color: 'green', forcePill: true, size: 28 }, () => X.start('send', st.xferCode));
        } else UI.btn(ctx, { x: 676, y: 545, w: 320, h: 76, label: 'หยุด', color: 'gray', forcePill: true, size: 26 }, () => { X.stop(); X.status = ''; });
        statusLine(670);
        UI.para(ctx, 'วิธีใช้: 1) กด "เริ่มส่งเซฟ" ที่เครื่องนี้ แล้วเปิดหน้านี้ค้างไว้  2) ที่อีกเครื่อง เปิดเกม → ปุ่ม "ย้ายเซฟจากเครื่องอื่น" (หน้าแรก) หรือ ตั้งค่า → ย้ายเซฟ → แท็บ "รับตรง" → ใส่รหัส 6 หลักนี้  3) ยืนยันที่อีกเครื่อง เสร็จ! · ต้องต่ออินเทอร์เน็ตทั้งสองเครื่อง และเปิดพร้อมกัน (ไม่ได้เก็บเซฟไว้บนเซิร์ฟเวอร์)', 140, 730, 1390, { size: 21 });
      } else if (this.tab === 2) {
        UI.text(ctx, 'เครื่องนี้จะรับเซฟ (เช่น iPad) → ใส่รหัส 6 หลักที่ขึ้นบนเครื่องที่กด "เริ่มส่งเซฟ"', E.W / 2, 250, { size: 24, color: '#6B3F1C', outline: false });
        if (!X.got) {
          UI.btn(ctx, { x: E.W / 2 - 260, y: 320, w: 520, h: 120, label: X.active ? 'กำลังเชื่อมต่อ…' : '⌨ ใส่รหัส 6 หลัก', color: X.active ? 'gray' : 'pink', forcePill: true, size: 36, disabled: X.active }, () => UI.textInput({ title: 'ใส่รหัสย้ายเซฟ 6 หลัก', max: 6, mono: true, placeholder: '123456', lines: ['รหัสที่ขึ้นบนเครื่องที่ส่งเซฟ'] }, v => {
            v = String(v || '').replace(/\D/g, ''); if (v.length !== 6) return UI.toast('ต้องเป็นตัวเลข 6 หลัก'); X.start('recv', v); }));
          if (X.active) UI.btn(ctx, { x: E.W / 2 - 120, y: 460, w: 240, h: 66, label: 'ยกเลิก', color: 'gray', forcePill: true, size: 24 }, () => { X.stop(); X.status = ''; });
        } else {
          const i = X.got.info || {};
          UI.box(ctx, 360, 300, 950, 250, '#FFF9EE', '#D9B98C', 22);
          UI.text(ctx, `${i.name} · Lv.${i.level}`, E.W / 2, 350, { size: 40, color: '#6B3F1C', outline: false });
          UI.text(ctx, `ตัวละคร ${i.chars} ตัว · ผ่าน ${i.stages} ด่าน · ทอง ${RK.Eco.fmt(i.gold)} · เพชร ${RK.Eco.fmt(i.gems)}`, E.W / 2, 410, { size: 26, color: '#9A6A3A', outline: false });
          UI.text(ctx, `ข้อมูลในเครื่องนี้ตอนนี้: ${sd.profile.name} · Lv.${sd.profile.level} (จะถูกแทนที่)`, E.W / 2, 470, { size: 22, color: '#D33', outline: false });
          UI.btn(ctx, { x: 470, y: 580, w: 340, h: 90, label: 'ไม่รับ', color: 'gray', forcePill: true, size: 30 }, () => { RK.Net.send({ t: 'saveXferNo' }); X.got = null; X.status = 'ยกเลิกแล้ว'; setTimeout(() => X.stop(), 400); });
          UI.btn(ctx, { x: 860, y: 580, w: 340, h: 90, label: '✓ โหลดเซฟนี้', color: 'green', forcePill: true, size: 30 }, () => {
            const g = X.got; if (X.apply(g.code)) { RK.Net.send({ t: 'saveXferOk' }); X.done = true; X.got = null; setTimeout(() => { X.stop(); E.setScene(Scenes.lobby); }, 600); } });
        }
        statusLine(720);
      } else {
        UI.text(ctx, 'ไม่ต้องเปิดสองเครื่องพร้อมกัน: บันทึกเซฟเป็นไฟล์ แล้วส่งไฟล์ไปอีกเครื่อง (LINE / AirDrop / อีเมล / Google Drive)', E.W / 2, 250, { size: 23, color: '#6B3F1C', outline: false });
        UI.btn(ctx, { x: 200, y: 310, w: 600, h: 110, label: '💾 บันทึกเซฟเป็นไฟล์', color: 'green', forcePill: true, size: 32 }, () => X.download());
        UI.btn(ctx, { x: 870, y: 310, w: 600, h: 110, label: '📂 เปิดไฟล์เซฟ', color: 'blue', forcePill: true, size: 32 }, () => X.openFile(code => {
          const info = describe(code); if (!info) return UI.toast('ไฟล์นี้ไม่ใช่ไฟล์เซฟของเกม');
          confirmLoad(info, code, () => X.apply(code, () => E.setScene(Scenes.lobby))); }));
        UI.text(ctx, 'หรือใช้รหัสยาว (คัดลอก / วาง)', E.W / 2, 500, { size: 24, color: '#A54FE0', outline: false });
        UI.btn(ctx, { x: 360, y: 540, w: 440, h: 80, label: 'คัดลอกรหัสเซฟ', color: 'yellow', forcePill: true, size: 26 }, () => Scenes.exportSave());
        UI.btn(ctx, { x: 870, y: 540, w: 440, h: 80, label: 'วางรหัสเซฟ', color: 'yellow', forcePill: true, size: 26 }, () => Scenes.importSave());
        UI.para(ctx, 'iPad: แตะ "เปิดไฟล์เซฟ" → เลือกไฟล์จากแอปไฟล์ (Files) / LINE · เซฟเก่าจะถูกแทนที่หลังกดยืนยันเท่านั้น', 200, 680, 1270, { size: 21 });
      }
    }
  });
  // Reset needs two confirmations (doc 15.16)
  Scenes.resetData = function (onClose) {
    UI.confirm('รีเซ็ตข้อมูล?', ['ความคืบหน้าทั้งหมดจะถูกลบ', 'แน่ใจหรือไม่?'], () => {
      UI.confirm('ยืนยันครั้งที่ 2', [{ t: 'ลบข้อมูลทั้งหมดจริง ๆ ?', color: '#B05050' }, 'ย้อนกลับไม่ได้'], () => { RK.Save.reset(); UI.toast('รีเซ็ตข้อมูลแล้ว'); E.setScene(Scenes.title); }, 'ลบข้อมูล');
    }, 'ดำเนินการต่อ');
  };
  // ---------------- Profile (doc 15.15) ----------------
  Scenes.openProfile = function () { E.setScene(Scenes.profile); };
  Scenes.profile = Scenes.make({
    draw(ctx) {
      Scenes.frame(ctx, { title: 'โปรไฟล์' });
      const d = RK.Save.data, p = d.profile, s = d.stats;
      UI.panel(ctx, 40, 120, 560, 780, {});
      A.fitImg(ctx, A.get(p.avatar), 170, 150, 300, 300, true);
      UI.text(ctx, p.name, 320, 490, { size: 40, color: '#FF7FB0', outlineColor: '#6B3F1C', maxW: 500 });
      UI.text(ctx, `Player ID: ${p.playerId}`, 320, 540, { size: 22, color: '#9A6A3A', outline: false });
      UI.text(ctx, `Lv.${p.level}`, 320, 590, { size: 32, color: '#6B3F1C', outline: false });
      Scenes.progressBar(ctx, 120, 620, 400, 28, p.exp / (p.level * 100), '#FFD93B');
      UI.text(ctx, `EXP ${p.exp} / ${p.level * 100}`, 320, 670, { size: 20, color: '#9A6A3A', outline: false });
      UI.btn(ctx, { x: 80, y: 720, w: 230, h: 74, label: 'เปลี่ยนชื่อ', color: 'blue', forcePill: true, size: 24 }, () => UI.textInput({ title: 'ชื่อผู้เล่น', value: p.name, max: 14 }, v => { if (v && v.trim()) { p.name = v.trim().slice(0, 14); RK.Save.save('rename'); } }));
      UI.btn(ctx, { x: 330, y: 720, w: 230, h: 74, label: 'เปลี่ยนอวาตาร์', color: 'pink', forcePill: true, size: 24 }, () => {
        const owned = Object.keys(d.characters.owned).map(id => D.characters[id].isFactory ? 'FACTORY_LV1' : D.characters[id].asset);
        UI.openModal({ title: 'เลือกอวาตาร์', w: 1200, h: 620, draw(c, b) { owned.slice(0, 24).forEach((a, i) => { const r = R(b.x + 40 + (i % 8) * 140, b.y + 70 + Math.floor(i / 8) * 150, 128, 140); UI.box(c, r.x, r.y, r.w, r.h, a === p.avatar ? '#FFE9F3' : '#FFF9EE', '#D9B98C'); A.fitImg(c, A.get(a), r.x + 8, r.y + 8, r.w - 16, r.h - 16, true); UI.area(r, () => { p.avatar = a; RK.Save.save('avatar'); UI.closeModal(); }); }); }, buttons: [{ label: 'ปิด', color: 'gray', forcePill: true }] });
      });
      UI.panel(ctx, 640, 120, 1000, 780, {});
      const rows = [['ชนะ', s.wins], ['แพ้', s.losses], ['ด่านที่ผ่าน', `${s.stagesCompleted} / 120`], ['ตัวละครที่มี', `${Object.keys(d.characters.owned).length} / ${Object.keys(D.characters).length}`],
        ['กำจัดซอมบี้ทั้งหมด', s.zombiesKilled.toLocaleString()], ['เก็บโดนัททั้งหมด', s.donutsCollected.toLocaleString()], ['เวลาเล่น', `${Math.floor(s.playTime / 3600)} ชม. ${Math.floor(s.playTime % 3600 / 60)} นาที`],
        ['ดาวทั้งหมด', RK.Save.totalStars()], ['บอสที่ชนะ', d.counters.killBoss || 0], ['สถิติโหมดไม่รู้จบ', `WAVE ${d.endless.best}`], ['ชนะ VS', d.counters.vsWin || 0], ['ซอมบี้ที่สะสม (VS)', Object.keys(d.zombies.owned).length]];
      rows.forEach((r, i) => { const x = 690 + (i % 2) * 480, y = 170 + Math.floor(i / 2) * 110; UI.box(ctx, x, y, 450, 92, '#FFF9EE', '#D9B98C'); UI.text(ctx, r[0], x + 24, y + 28, { size: 20, align: 'left', color: '#9A6A3A', outline: false }); UI.text(ctx, String(r[1]), x + 24, y + 64, { size: 30, align: 'left', color: '#6B3F1C', outline: false }); });
    }
  });
  Scenes.openHelp = function () {
    UI.openModal({ title: 'วิธีเล่น', w: 1100, h: 700, lines: ['วางเครื่องผลิตโดนัท แล้ว "แตะ" โดนัทที่เด้งออกมาเพื่อเก็บ', 'ใช้โดนัทวางตัวละคร: ตัวโจมตียิงซอมบี้ในแถวเดียวกัน', 'แตะตัวละครบนสนาม → หมุนซ้าย/ขวา (ยิงซอมบี้ที่บินผ่าน) หรือขายคืนโดนัท',
      'แท็บ "กับดัก" ใต้สนาม: วางกับดักที่ซื้อจากร้านกับดัก', 'เกจสกิลทีมเต็ม → กดการ์ด "สกิล" ใช้ คุมะถล่ม / หยุดเวลา / ปิกนิกฟื้นพลัง', 'แตะเครื่องผลิตเพื่ออัปเกรด Lv1–5 · ปกป้องร้านโดนัทด้านซ้ายให้ได้!'], buttons: [{ label: 'เข้าใจแล้ว', color: 'green', forcePill: true }] });
  };

  // ---------------- News ----------------
  Scenes.news = Scenes.make({
    draw(ctx) {
      Scenes.frame(ctx, { title: 'ข่าวสาร' });
      RK.Save.data.newsRead = D.news.length;
      D.news.forEach((n, i) => {
        const y = 130 + i * 255; UI.panel(ctx, 80, y, 1510, 235, {});
        UI.text(ctx, n.title, 120, y + 44, { size: 32, align: 'left', color: '#FF7FB0', outlineColor: '#6B3F1C' }); UI.text(ctx, n.date, 1550, y + 44, { size: 20, align: 'right', color: '#9A6A3A', outline: false });
        n.body.forEach((l, k) => UI.text(ctx, '• ' + l, 130, y + 92 + k * 34, { size: 22, align: 'left', color: '#6B3F1C', outline: false }));
      });
    }
  });
  // ---------------- Gift box / Mailbox / Redeem code ----------------
  Scenes.gift = Scenes.make({
    init(a) { this.tab = a.tab || 0; },
    draw(ctx) {
      Scenes.frame(ctx, { title: 'กล่องของขวัญ' });
      const sd = RK.Save.data, today = RK.Time.dayKey();
      UI.tabs(ctx, ['ของขวัญรายวัน', 'ใส่โค้ด', 'จดหมาย'], this.tab, 300, 120, 1070, 64, i => this.tab = i, [sd.freeGiftDay !== today ? 1 : 0, 0, sd.mail.filter(m => !m.claimed).length]);
      UI.panel(ctx, 80, 210, 1510, 690, {});
      if (this.tab === 0) {
        A.drawFit(ctx, 'UI_ICON_GIFT2', 690, 260, 300, 300);
        UI.text(ctx, 'ของขวัญฟรีวันละ 1 ครั้ง: ทอง 500 + คุกกี้ 5 + เพชร 10', 836, 610, { size: 28, color: '#6B3F1C', outline: false });
        const ok = sd.freeGiftDay !== today;
        UI.btn(ctx, { x: 686, y: 680, w: 300, h: 100, label: ok ? 'รับ' : 'รับแล้ววันนี้', color: 'gray', forcePill: !ok, disabled: !ok }, () => { sd.freeGiftDay = today; RK.Save.save('gift'); UI.showRewards('ของขวัญรายวัน', RK.Eco.grant({ gold: 500, cookie: 5, gems: 10 })); });
      } else if (this.tab === 1) {
        UI.text(ctx, 'ใส่โค้ดของขวัญเพื่อรับไอเท็ม', 836, 330, { size: 32, color: '#6B3F1C', outline: false });
        UI.btn(ctx, { x: 636, y: 400, w: 400, h: 100, label: 'ใส่โค้ด', color: 'pink', forcePill: true }, () => UI.textInput({ title: 'ใส่โค้ด', placeholder: 'เช่น KUMA2026', max: 20 }, v => {
          const c = (v || '').trim().toUpperCase(), r = D.redeemCodes[c];
          if (!r) return UI.toast('โค้ดไม่ถูกต้อง'); if (sd.redeemed[c]) return UI.toast('ใช้โค้ดนี้ไปแล้ว');
          sd.redeemed[c] = true; RK.Save.save('redeem'); UI.showRewards('ใช้โค้ดสำเร็จ!', RK.Eco.grant(r));
        }));
        UI.text(ctx, 'ดูโค้ดได้ที่หน้า ข่าวสาร', 836, 560, { size: 22, color: '#9A6A3A', outline: false });
      } else {
        const list = sd.mail.slice().reverse();
        if (!list.length) UI.text(ctx, 'ไม่มีจดหมาย', 836, 500, { size: 30, color: '#9A6A3A', outline: false });
        list.slice(this.page * 5, this.page * 5 + 5).forEach((m, i) => {
          const y = 240 + i * 120; UI.box(ctx, 120, y, 1430, 105, '#FFF9EE', '#D9B98C');
          A.drawFit(ctx, 'UI_ICON_MAIL', 140, y + 12, 80, 80);
          UI.text(ctx, m.title, 250, y + 34, { size: 26, align: 'left', color: '#6B3F1C', outline: false }); UI.text(ctx, m.body, 250, y + 72, { size: 20, align: 'left', color: '#9A6A3A', outline: false });
          Object.keys(m.reward).slice(0, 4).forEach((k, j) => UI.item(ctx, k, m.reward[k], 900 + j * 90, y + 12, 80));
          UI.btn(ctx, { x: 1300, y: y + 18, w: 220, h: 70, label: m.claimed ? 'รับแล้ว' : 'รับ', disabled: m.claimed, color: 'gray', forcePill: m.claimed }, () => { m.claimed = true; RK.Save.save('mail'); UI.showRewards(m.title, RK.Eco.grant(m.reward)); });
        });
        UI.pager(ctx, this.page, Math.ceil(list.length / 5), 836, 830, p => this.page = p);
      }
    }
  });
  // ---------------- Friends (needs online backend) ----------------
  Scenes.friends = Scenes.make({
    draw(ctx) {
      Scenes.frame(ctx, { title: 'เพื่อน' });
      UI.panel(ctx, 230, 150, 1210, 720, {});
      A.drawFit(ctx, 'UI_ICON_FRIENDS', 700, 190, 270, 220);
      UI.text(ctx, 'ระบบเพื่อนออนไลน์ต้องมีเซิร์ฟเวอร์ (Backend) — ยังไม่เปิดใช้งาน', 836, 460, { size: 28, color: '#B05050', outline: false });
      UI.text(ctx, `Player ID ของคุณ: ${RK.Save.data.profile.playerId}`, 836, 510, { size: 26, color: '#6B3F1C', outline: false });
      UI.text(ctx, 'เล่นกับเพื่อนบน iPad เครื่องเดียวกันได้ตอนนี้: VS Mode 2 คน และ CO-OP 2 คน', 836, 570, { size: 24, color: '#6B3F1C', outline: false });
      UI.btn(ctx, { x: 586, y: 640, w: 500, h: 100, label: 'ไปเล่นกับเพื่อน (เครื่องเดียว)', color: 'pink', forcePill: true, size: 28 }, () => E.setScene(Scenes.modes));
    }
  });
  // ---------------- Ranking (local records) ----------------
  Scenes.ranking = Scenes.make({
    draw(ctx) {
      Scenes.frame(ctx, { title: 'อันดับ' });
      const sd = RK.Save.data;
      UI.panel(ctx, 80, 130, 900, 770, { title: 'โหมดไม่รู้จบ (ในเครื่องนี้)' });
      if (!sd.endless.scores.length) UI.text(ctx, 'ยังไม่มีสถิติ — ลองเล่นโหมดไม่รู้จบ!', 530, 400, { size: 26, color: '#9A6A3A', outline: false });
      sd.endless.scores.forEach((s, i) => { const y = 200 + i * 66; UI.box(ctx, 120, y, 820, 58, i < 3 ? '#FFF2C2' : '#FFF9EE', '#D9B98C'); UI.text(ctx, `#${i + 1}`, 160, y + 29, { size: 26, color: i < 3 ? '#E0A000' : '#6B3F1C', outline: false }); UI.text(ctx, s.name, 230, y + 29, { size: 24, align: 'left', color: '#6B3F1C', outline: false }); UI.text(ctx, `WAVE ${s.wave} · ${s.kills} kills · ${s.date}`, 920, y + 29, { size: 22, align: 'right', color: '#9A6A3A', outline: false }); });
      UI.panel(ctx, 1020, 130, 580, 770, { title: 'สถิติส่วนตัว' });
      const rows = [['ดาวทั้งหมด', RK.Save.totalStars()], ['ด่านที่ผ่าน', sd.stats.stagesCompleted], ['บอสที่ชนะ', sd.counters.killBoss || 0], ['ชนะ VS', sd.counters.vsWin || 0], ['ชนะ CO-OP', sd.counters.coopWin || 0]];
      rows.forEach((r, i) => { UI.text(ctx, r[0], 1060, 220 + i * 90, { size: 24, align: 'left', color: '#9A6A3A', outline: false }); UI.text(ctx, String(r[1]), 1560, 220 + i * 90, { size: 34, align: 'right', color: '#6B3F1C', outline: false }); });
      UI.text(ctx, 'อันดับออนไลน์ต้องมีเซิร์ฟเวอร์ (ยังไม่เปิด)', 1310, 820, { size: 20, color: '#B05050', outline: false });
    }
  });
})();
