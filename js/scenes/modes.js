// ===== Battle modes hub (lobby "โหมดท้าทาย"): VS (17), CO-OP (18), Endless, Challenges, Online (room codes, js/scenes/online.js) + Events (15.14) =====
(function () {
  const UI = RK.UI, A = RK.Assets, E = RK.Engine, D = RK.Data;
  const Scenes = RK.Scenes, R = Scenes.R;

  Scenes.modes = Scenes.make({
    init(a) { this.tab = a.tab || 0; },
    draw(ctx) {
      Scenes.frame(ctx, { title: 'โหมดการเล่น' });
      UI.tabs(ctx, ['VS Mode', 'CO-OP', 'ด่านท้าทาย', 'ไม่รู้จบ', 'ออนไลน์', 'ล่ารางวัล 💰', 'มินิเกม 🔨'], this.tab, 120, 112, 1500, 62, i => { if (i === 5) return E.setScene(Scenes.farm, {}); this.tab = i; this.page = 0; });
      const sd = RK.Save.data;
      if (this.tab === 0) {
        UI.panel(ctx, 40, 200, 1600, 700, {});
        A.drawFit(ctx, 'BG_VS', 70, 230, 760, 430);
        UI.para(ctx, 'ผู้เล่น 1 คุมกองทัพหมี (ฝั่งขวา) ผู้เล่น 2 คุมกองทัพซอมบี้ (ฝั่งซ้าย) เดินสวนทางกัน · Brain Energy เพิ่มตามเวลาและเมื่อกำจัดตัวละครฝั่งหมี · เวลา 4 นาที ฐานใครเหลือ % มากกว่าชนะ · เรียกบอสได้ครั้งเดียวหลัง 1:30', 80, 690, 740, { size: 20 });
        const btn = (y, label, col, vs) => UI.btn(ctx, { x: 900, y, w: 680, h: 110, label, color: col, forcePill: true, size: 32 }, () => E.setScene(Scenes.vsSetup, { vs }));
        btn(240, '2 ผู้เล่น (เครื่องเดียว)', 'pink', { bear: 'human', zombie: 'human' });
        btn(380, 'ฉันเล่นฝั่งหมี vs CPU', 'blue', { bear: 'human', zombie: 'cpu' });
        btn(520, 'ฉันเล่นฝั่งซอมบี้ vs CPU', 'purple', { bear: 'cpu', zombie: 'human' });
        UI.text(ctx, `ชนะ VS ${sd.counters.vsWin || 0} ครั้ง · การ์ดซอมบี้ ${Object.keys(sd.zombies.owned).length} ใบ`, 1240, 700, { size: 24, color: '#6B3F1C', outline: false });
        UI.btn(ctx, { x: 1000, y: 750, w: 480, h: 90, label: 'ตู้ซอมบี้ (การ์ด VS)', color: 'yellow', forcePill: true, size: 26 }, () => E.setScene(Scenes.gacha, { tab: 2 }));
      } else if (this.tab === 1) {
        UI.text(ctx, 'สองคนช่วยกันป้องกันฐานเดียว · สนาม 10 แถว · โดนัทใช้ร่วมกัน · ใช้สกิลพร้อมกันใน 3 วิ = COMBO ×1.6', 836, 205, { size: 22, color: '#fff' });
        D.coopStages.forEach((id, i) => {
          const st = D.stages[id], T = D.towns[i], open = sd.towns.unlocked.includes(i + 1) || i === 0, rec = sd.stages[id], r = R(40 + (i % 4) * 402, 240 + Math.floor(i / 4) * 320, 388, 300);
          UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', '#D9B98C', 20);
          A.drawFit(ctx, D.maps[T.map].asset, r.x + 14, r.y + 14, r.w - 28, 150);
          UI.text(ctx, st.name, r.x + r.w / 2, r.y + 190, { size: 24, color: '#6B3F1C', outline: false, maxW: r.w - 20 });
          for (let s = 0; s < 3; s++) A.drawFit(ctx, rec && rec.stars[s] ? 'UI_ICON_STAR' : 'UI_ICON_STAR_BRONZE', r.x + 130 + s * 44, r.y + 212, 40, 40);
          UI.btn(ctx, { x: r.x + 60, y: r.y + 228 + 10, w: r.w - 120, h: 56, label: open ? 'เล่น' : `ปลดล็อก Town ${i + 1}`, color: open ? 'green' : 'gray', forcePill: true, disabled: !open, size: 22 }, () => Scenes.prebattle(id));
        });
        UI.btn(ctx, { x: 1190, y: 862, w: 440, h: 70, label: 'CO-OP ไม่รู้จบ ♾ (เครื่องเดียว)', color: 'yellow', forcePill: true, size: 22 }, () => Scenes.prebattle('CO-ENDLESS'));
        UI.text(ctx, 'P2 ใช้ทีมชุดถัดไป (ทีม ' + ((sd.teams.active + 1) % 5 + 1) + ') ถ้ามีสมาชิก ไม่งั้นใช้ทีมเดียวกัน', 600, 900, { size: 20, color: '#fff' });
      } else if (this.tab === 2) {
        D.challenges.forEach((id, i) => {
          const st = D.stages[id], rec = sd.stages[id], r = R(40 + (i % 5) * 322, 210 + Math.floor(i / 5) * 345, 308, 330);
          UI.box(ctx, r.x, r.y, r.w, r.h, rec && rec.cleared ? '#F2FBE6' : '#FFF9EE', '#D9B98C', 20);
          UI.text(ctx, `#${i + 1}`, r.x + 30, r.y + 30, { size: 26, color: '#FF7FB0' });
          UI.text(ctx, st.name, r.x + r.w / 2, r.y + 72, { size: 26, color: '#6B3F1C', outline: false, maxW: r.w - 20 });
          UI.para(ctx, st.desc, r.x + 16, r.y + 110, r.w - 32, { size: 18 });
          UI.text(ctx, `พลังแนะนำ ${st.recommendedPower}`, r.x + r.w / 2, r.y + 220, { size: 18, color: '#9A6A3A', outline: false });
          for (let s = 0; s < 3; s++) A.drawFit(ctx, rec && rec.stars[s] ? 'UI_ICON_STAR' : 'UI_ICON_STAR_BRONZE', r.x + 90 + s * 44, r.y + 236, 40, 40);
          UI.btn(ctx, { x: r.x + 40, y: r.y + 270, w: r.w - 80, h: 52, label: 'ท้าทาย', color: 'pink', forcePill: true, size: 22 }, () => Scenes.prebattle(id));
        });
      } else if (this.tab === 3) {
        UI.panel(ctx, 240, 220, 1190, 640, {});
        A.drawFit(ctx, 'MAP_EV_HARVEST', 290, 250, 560, 320);
        UI.para(ctx, 'ซอมบี้มาไม่หยุด ยิ่งรอดนานยิ่งยาก · มินิบอสทุก 5 Wave · บอสทุก 10 Wave · ศัตรูมาจากทุกเมืองที่ปลดล็อก · รางวัลตาม Wave ที่ไปถึง', 880, 270, 520, { size: 22 });
        UI.text(ctx, `สถิติสูงสุด: WAVE ${sd.endless.best}`, 835, 640, { size: 36, color: '#FF7FB0', outlineColor: '#6B3F1C' });
        UI.btn(ctx, { x: 635, y: 700, w: 400, h: 110, label: 'เริ่มเกม' }, () => Scenes.prebattle('ENDLESS', { back: () => E.setScene(Scenes.modes, { tab: 3 }) }));
        UI.btn(ctx, { x: 1080, y: 720, w: 300, h: 80, label: 'อันดับ', color: 'yellow', forcePill: true }, () => E.setScene(Scenes.ranking));
      } else if (this.tab === 6) {   // mini games
        const W = RK.Whack.state();
        UI.panel(ctx, 240, 220, 1190, 640, {});
        UI.text(ctx, '🔨 ตีซอมบี้โผล่หลุม', 835, 280, { size: 44, color: '#FF7FB0', outlineColor: '#6B3F1C' });
        ['ZOM_NORMAL', 'ZR_PIG', 'ATK_DONUT_KUMA', 'ZOM_BUCKET', 'ZR_CHICK'].forEach((id, i) => A.fitImg(ctx, A.get((D.enemies[id] || D.characters[id]).asset), 330 + i * 210, 320, 180, 190, true));
        UI.para(ctx, 'ซอมบี้โผล่จากหลุม 9 หลุม แตะให้ทันใน 60 วินาที · ตีติดกันคะแนนคูณสูงสุด ×4 · ซอมบี้ทองเพิ่มเวลา · ห้ามตีเพื่อนหมี! · ได้ทอง คุกกี้ น้ำผึ้ง เพชร ตามคะแนน', 300, 540, 1070, { size: 24 });
        UI.text(ctx, `สถิติสูงสุด ${W.best} คะแนน · รอบมีรางวัลวันนี้เหลือ ${Math.max(0, 5 - W.plays)}/5`, 835, 680, { size: 26, color: '#6B3F1C', outline: false });
        UI.btn(ctx, { x: 635, y: 720, w: 400, h: 110, label: '▶ เล่นเลย', color: 'green', forcePill: true, size: 36 }, () => E.setScene(Scenes.whack, {}));
      } else {
        UI.panel(ctx, 240, 220, 1190, 640, {});
        UI.text(ctx, 'ออนไลน์: เล่นกับเพื่อนคนละเครื่อง', 835, 290, { size: 40, color: '#FF7FB0', outlineColor: '#6B3F1C' });
        ['สร้างห้อง → ได้รหัสห้อง 6 หลักแบบสุ่ม', 'เพื่อนใส่รหัส (หรือเปิดลิงก์ที่แชร์) จากเครื่องของตัวเอง', 'เล่นได้ทั้ง CO-OP (ช่วยกัน) และ VS (หมี ปะทะ ซอมบี้)', 'แต่ละคนใช้ทีม + เลเวลของตัวเอง · ต้องต่ออินเทอร์เน็ต'].forEach((s, i) =>
          UI.text(ctx, '• ' + s, 380, 380 + i * 54, { size: 26, align: 'left', color: '#6B3F1C', outline: false }));
        UI.btn(ctx, { x: 395, y: 700, w: 420, h: 110, label: 'สร้างห้อง', color: 'green', forcePill: true, size: 34 }, () => E.setScene(Scenes.online, { view: 'create' }));
        UI.btn(ctx, { x: 855, y: 700, w: 420, h: 110, label: 'เข้าร่วมด้วยรหัส', color: 'blue', forcePill: true, size: 34 }, () => E.setScene(Scenes.online, { view: 'join' }));
      }
    }
  });

  // ---------------- VS setup ----------------
  Scenes.vsSetup = Scenes.make({
    init(a) { const sd = RK.Save.data; this.zdeck = this.zdeck || Object.keys(sd.zombies.owned).filter(id => D.vsZombies[id]).slice(0, 8); },
    draw(ctx) {
      const sd = RK.Save.data, vs = this.args.vs;
      Scenes.frame(ctx, { title: 'เตรียม VS', back: () => E.setScene(Scenes.modes) });
      UI.panel(ctx, 40, 120, 790, 380, { });
      UI.text(ctx, vs.bear === 'cpu' ? 'ฝั่งหมี: CPU (ใช้ทีมของคุณ)' : 'ฝั่งหมี (P1 ขวา)', 435, 150, { size: 26, color: '#2477B8', outline: false });
      Scenes.teamStrip(ctx, 60, 180, 750, Scenes.vsSetup);
      UI.panel(ctx, 850, 120, 790, 640, {});
      UI.text(ctx, vs.zombie === 'cpu' ? 'ฝั่งซอมบี้: CPU' : 'ฝั่งซอมบี้ (P2 ซ้าย) — เลือก 8 ใบ', 1245, 150, { size: 26, color: '#6B3F8B', outline: false });
      const owned = Object.keys(sd.zombies.owned).filter(id => D.vsZombies[id]);
      owned.slice(0, 20).forEach((id, i) => {
        const on = this.zdeck.includes(id), r = R(870 + (i % 5) * 152, 190 + Math.floor(i / 5) * 140, 142, 130), z = D.enemies[id];
        UI.box(ctx, r.x, r.y, r.w, r.h, on ? '#F1E3FF' : '#FFF9EE', on ? '#A54FE0' : '#D9B98C', 14);
        A.fitImg(ctx, A.get(z.asset), r.x + 10, r.y + 4, r.w - 20, 90, true);
        UI.text(ctx, `🧠${D.vsZombies[id].brain}`, r.x + r.w / 2, r.y + 112, { size: 18, color: '#6B3F8B', outline: false });
        if (on) A.drawFit(ctx, 'UI_ICON_CHECK', r.x + r.w - 36, r.y, 36, 36);
        UI.area(r, () => { if (on) this.zdeck = this.zdeck.filter(x => x !== id); else if (this.zdeck.length < 8) this.zdeck.push(id); else UI.toast('เลือกได้ 8 ใบ'); });
      });
      UI.text(ctx, `ได้การ์ดเพิ่มจากตู้ซอมบี้ · มี ${owned.length} ใบ`, 1245, 740, { size: 20, color: '#9A6A3A', outline: false });
      UI.panel(ctx, 40, 520, 790, 240, {});
      UI.para(ctx, 'การควบคุม: แต่ละฝั่งใช้แถบการ์ดของตัวเองด้านล่าง (ซ้าย = ซอมบี้, ขวา = หมี) — เลือกการ์ดแล้วแตะแถว/ช่องบนสนาม · หมีวางได้ถึงเส้นแดง · การ์ดของอีกฝั่งกดแทนกันไม่ได้', 70, 560, 730, { size: 21 });
      UI.btn(ctx, { label: 'เริ่มเกม', x: 640, y: 790, w: 400, h: 110 }, () => {
        if (!this.zdeck.length) return UI.toast('ต้องมีการ์ดซอมบี้อย่างน้อย 1 ใบ');
        E.setScene(RK.Battle, { stageId: 'VS', deck: RK.Save.deck.slice(), vs: Object.assign({ zdeck: this.zdeck.slice() }, vs) });
      });
    }
  });

  // ---------------- Events list & event screen ----------------
  const fmtLeft = d => { const s = Math.max(0, (d - Date.now()) / 1000); const dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600); return dd > 0 ? `${dd} วัน ${hh} ชม.` : `${hh} ชม. ${Math.floor(s % 3600 / 60)} นาที`; };
  Scenes.eventsList = Scenes.make({
    draw(ctx) {
      Scenes.frame(ctx, { title: 'กิจกรรม' });
      const act = RK.EventsSys.active();
      D.events.forEach((ev, i) => {
        const on = ev.id === act.id, r = R(40 + (i % 3) * 535, 130 + Math.floor(i / 3) * 390, 520, 375);
        UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', on ? '#FF7FB0' : '#D9B98C', 22);
        A.drawFit(ctx, D.maps[ev.map].asset, r.x + 14, r.y + 14, r.w - 28, 200);
        A.fitImg(ctx, A.get(ev.banner), r.x + r.w - 150, r.y + 90, 130, 150, true);
        UI.text(ctx, ev.nameTH, r.x + 24, r.y + 245, { size: 30, align: 'left', color: ev.color, outlineColor: '#fff' });
        UI.text(ctx, on ? `กำลังจัด · เหลือ ${fmtLeft(RK.EventsSys.endsAt())}` : `เริ่ม ${RK.EventsSys.startsAt(ev.id).toLocaleDateString('th-TH')}`, r.x + 24, r.y + 290, { size: 20, align: 'left', color: on ? '#3E9A2B' : '#9A6A3A', outline: false });
        UI.text(ctx, `โดนัทกิจกรรม ${RK.Eco.get('eventDonut', ev.id)}`, r.x + 24, r.y + 325, { size: 18, align: 'left', color: '#FF5E9A', outline: false });
        UI.btn(ctx, { x: r.x + r.w - 190, y: r.y + 290, w: 170, h: 66, label: on ? 'เข้าร่วม' : 'ดู / ฝึก', color: on ? 'pink' : 'gray', forcePill: true, size: 22 }, () => E.setScene(Scenes.event, { id: ev.id }));
      });
    }
  });
  Scenes.event = Scenes.make({
    init(a) { this.tab = a.tab || 0; },
    draw(ctx) {
      const ev = D.events.find(e => e.id === (this.args.id || RK.EventsSys.active().id)), on = RK.EventsSys.isActive(ev.id), st = RK.EventsSys.state(ev.id);
      Scenes.frame(ctx, { title: ev.nameTH, bg: D.maps[ev.map].asset, back: () => E.setScene(Scenes.eventsList), cur: ['eventDonut', 'gems'] });
      UI.text(ctx, on ? `กิจกรรมจำกัดเวลา · เหลือ ${fmtLeft(RK.EventsSys.endsAt())}` : `ยังไม่ถึงช่วงกิจกรรม (เริ่ม ${RK.EventsSys.startsAt(ev.id).toLocaleDateString('th-TH')}) — เล่นฝึกได้ แต่ไม่ได้รางวัลกิจกรรม`, 836, 130, { size: 24, color: on ? '#8BE05F' : '#FFB3B3' });
      UI.tabs(ctx, ['ด่านกิจกรรม', 'ภารกิจ', 'ร้านกิจกรรม', 'ศัตรูพิเศษ'], this.tab, 260, 160, 1150, 60, i => { this.tab = i; this.page = 0; }, [0, RK.EventsSys.missions(ev.id).filter(m => m.done && !m.claimed).length, 0, 0]);
      if (this.tab === 0) {
        ev.stages.forEach((id, i) => {
          const s = D.stages[id], r = R(40 + i * 322, 250, 308, 560), rec = RK.Save.data.stages[id];
          UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', i === 4 ? '#FF6B6B' : '#D9B98C', 22);
          UI.text(ctx, s.name.split('· ')[1], r.x + r.w / 2, r.y + 40, { size: 30, color: i === 4 ? '#FF6B6B' : '#6B3F1C', outline: false });
          const ens = []; s.waves.forEach(w => w.spawns.forEach(g => { if (!ens.includes(g.enemy)) ens.push(g.enemy); }));
          ens.slice(0, 4).forEach((e, k) => A.fitImg(ctx, A.get(D.enemies[e].asset), r.x + 14 + (k % 2) * 142, r.y + 70 + Math.floor(k / 2) * 150, 138, 145, true));
          UI.text(ctx, `พลังแนะนำ ${s.recommendedPower}`, r.x + r.w / 2, r.y + 390, { size: 20, color: '#9A6A3A', outline: false });
          UI.text(ctx, `รางวัล: โดนัทกิจกรรม ${s.reward.eventDonut} + เพชร ${s.reward.gems}`, r.x + r.w / 2, r.y + 422, { size: 17, color: '#FF5E9A', outline: false, maxW: r.w - 16 });
          for (let k = 0; k < 3; k++) A.drawFit(ctx, rec && rec.stars[k] ? 'UI_ICON_STAR' : 'UI_ICON_STAR_BRONZE', r.x + 90 + k * 44, r.y + 440, 40, 40);
          UI.btn(ctx, { x: r.x + 30, y: r.y + 486, w: r.w - 60, h: 60, label: on ? 'เล่น' : 'ฝึกซ้อม', color: on ? 'pink' : 'gray', forcePill: true, size: 24 }, () => Scenes.prebattle(id, { practice: !on, back: () => E.setScene(Scenes.event, { id: ev.id }) }));
        });
      } else if (this.tab === 1) {
        RK.EventsSys.missions(ev.id).forEach((m, i) => {
          const y = 250 + i * 120; UI.box(ctx, 60, y, 1550, 105, m.claimed ? '#EFE6D6' : m.done ? '#FFF2C2' : '#FFF9EE', '#D9B98C', 18);
          UI.text(ctx, m.text, 90, y + 34, { size: 24, align: 'left', color: '#6B3F1C', outline: false });
          Scenes.progressBar(ctx, 90, y + 62, 520, 24, m.prog / m.goal); UI.text(ctx, `${m.prog}/${m.goal}`, 350, y + 74, { size: 17 });
          Object.keys(m.reward).forEach((k, j) => UI.item(ctx, k, m.reward[k], 860 + j * 92, y + 12, 80));
          UI.btn(ctx, { x: 1360, y: y + 14, w: 220, h: 76, label: m.claimed ? 'รับแล้ว ✓' : 'รับ', color: 'gray', forcePill: m.claimed, disabled: m.claimed || !m.done || !on, why: on ? 'ยังไม่สำเร็จ' : 'กิจกรรมยังไม่เริ่ม' }, () => UI.showRewards('ภารกิจกิจกรรม', RK.EventsSys.claimMission(ev.id, m.id)));
        });
      } else if (this.tab === 2) {
        RK.EventsSys.shopItems(ev.id).forEach((it, i) => {
          it.key = 'ev_' + i; const r = R(40 + (i % 4) * 402, 240 + Math.floor(i / 4) * 330, 388, 315), b = st.shop[it.key] || 0;
          Scenes.itemCard(ctx, it, r, !on ? 'ช่วงกิจกรรมเท่านั้น' : b >= it.limit ? 'ครบแล้ว' : null, () => Scenes.confirmBuy(it, ev.id), `จำกัด ${it.limit - b}/${it.limit}`);
        });
      } else {
        ev.enemies.concat([ev.boss]).forEach((id, i) => {
          const z = D.enemies[id], r = R(60 + (i % 4) * 400, 250 + Math.floor(i / 4) * 330, 380, 310);
          UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', i === ev.enemies.length ? '#FF6B6B' : '#D9B98C', 22);
          A.fitImg(ctx, A.get(z.asset), r.x + 20, r.y + 14, 160, 200, true);
          UI.text(ctx, z.nameTH, r.x + 200, r.y + 50, { size: 22, align: 'left', color: '#6B3F1C', outline: false, maxW: 170 });
          UI.para(ctx, z.desc || '', r.x + 196, r.y + 90, 170, { size: 17 });
          UI.text(ctx, `HP ${z.hp} · ATK ${z.atk}`, r.x + r.w / 2, r.y + 260, { size: 18, color: '#9A6A3A', outline: false });
          UI.area(r, () => Scenes.zombieInfo(id));
        });
      }
    }
  });



  // ===== 🔨 Mini game: ตีซอมบี้โผล่หลุม (v1.5) — 60 s, 3×3 holes, don't hit the bears =====
  // Uses only the game's own sprites. Rewards for the first 5 plays of each day; after that it is free practice.
  const WK = { DUR: 60, PLAYS: 5, HOLE: [[520, 380], [836, 380], [1152, 380], [520, 585], [836, 585], [1152, 585], [520, 790], [836, 790], [1152, 790]],
    ZOMS: ['ZOM_NORMAL', 'ZOM_CONE', 'ZOM_NURSE', 'ZOM_CHEF_MELEE', 'ZR_BEAR', 'ZR_CHICK', 'ZR_PIG', 'ZR_PANDA', 'ZR_DUCK', 'ZR_SQUIRREL', 'ZR_DEER'],
    BEARS: ['ATK_DONUT_KUMA', 'ATK_DONUT_KORI', 'ATK_LADLE_TORI', 'DEF_POT_SHIELD', 'ANI_BUNNY'] };
  RK.Whack = {
    state() { const sd = RK.Save.data, m = sd.minigame || (sd.minigame = {}), w = m.whack || (m.whack = { best: 0, day: '', plays: 0, total: 0 }); if (w.day !== RK.Time.dayKey()) { w.day = RK.Time.dayKey(); w.plays = 0; } return w; },
    reward(score) { const g = { gold: score * 8, exp: Math.floor(score / 4) }; if (score >= 10) g.cookie = Math.floor(score / 10); if (score >= 60) g.honey = 1 + Math.floor((score - 60) / 40); if (score >= 100) g.gems = 10 + Math.floor((score - 100) / 25) * 5; return g; }
  };
  Scenes.whack = Scenes.make({
    init() { this.mode = 'ready'; this.reset(); },
    reset() { this.left = WK.DUR; this.time = 0; this.score = 0; this.combo = 0; this.bestCombo = 0; this.hits = 0; this.bad = 0; this.esc = 0; this.spawnT = 0.8; this.fx = []; this.shake = 0;
      this.holes = WK.HOLE.map(([x, y]) => ({ x, y, who: null })); this.got = null; },
    start() { this.reset(); this.mode = 'play'; RK.Audio.play('buttonClick'); },
    mult() { return Math.min(4, 1 + Math.floor(this.combo / 5)); },
    spawn() {
      const free = this.holes.filter(h => !h.who), k = Math.min(1, this.time / WK.DUR); if (!free.length) return;
      const up = this.holes.filter(h => h.who && !h.who.hit).length; if (up >= 1 + Math.floor(k * 3.2)) return;
      const h = free[Math.floor(Math.random() * free.length)], r = Math.random();
      const kind = r < 0.17 ? 'bear' : r < 0.22 ? 'gold' : r < 0.34 ? 'tough' : 'zom';
      const id = kind === 'bear' ? WK.BEARS[Math.floor(Math.random() * WK.BEARS.length)] : kind === 'tough' ? 'ZOM_BUCKET' : WK.ZOMS[Math.floor(Math.random() * WK.ZOMS.length)];
      const asset = kind === 'bear' ? D.characters[id].asset : D.enemies[id].asset;
      h.who = { kind, asset, hp: kind === 'tough' ? 2 : 1, k: 0, phase: 'up', stay: (kind === 'bear' ? 1.4 : 1.25) - k * 0.6, hit: false, flash: 0 };
    },
    update(dt) {
      this.t += dt; this.shake = Math.max(0, this.shake - dt);
      this.fx = this.fx.filter(f => (f.t += dt) < f.max);
      if (this.mode !== 'play') return;
      this.time += dt; this.left -= dt;
      if (this.left <= 0) return this.finish();
      const k = Math.min(1, this.time / WK.DUR);
      this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(); this.spawnT = 0.85 - k * 0.5 + Math.random() * 0.25; }
      for (const h of this.holes) { const w = h.who; if (!w) continue; w.flash = Math.max(0, w.flash - dt);
        if (w.phase === 'up') { w.k = Math.min(1, w.k + dt * 7); if (w.k >= 1) w.phase = 'stay'; }
        else if (w.phase === 'stay') { w.stay -= dt; if (w.stay <= 0) w.phase = 'down'; }
        else { w.k -= dt * (w.hit ? 5 : 6); if (w.k <= 0) { if (!w.hit && w.kind !== 'bear') { this.combo = 0; this.esc++; } h.who = null; } } }
    },
    hitHole(h) {
      const w = h.who; if (!w || w.hit || w.k < 0.35) return false;
      if (w.kind === 'bear') {   // a friend! penalty
        w.hit = true; w.phase = 'down'; this.combo = 0; this.bad++; this.score = Math.max(0, this.score - 5); this.left = Math.max(0.1, this.left - 3); this.shake = 0.3;
        this.fx.push({ x: h.x, y: h.y - 170, text: 'ห้ามตีหมี! −5 · −3 วิ', color: '#FF4B4B', t: 0, max: 1 }); RK.Audio.play('defeat'); return true;
      }
      w.hp--; w.flash = 0.15;
      if (w.hp > 0) { this.fx.push({ x: h.x, y: h.y - 170, text: 'แข็ง! อีกที', color: '#FFE14D', t: 0, max: 0.6 }); RK.Audio.play('attack'); return true; }
      w.hit = true; w.phase = 'down'; this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo); this.hits++;
      const m = this.mult(), pts = (w.kind === 'gold' ? 5 : w.kind === 'tough' ? 2 : 1) * m;
      this.score += pts; if (w.kind === 'gold') this.left += 2;
      this.fx.push({ x: h.x, y: h.y - 170, text: `+${pts}${w.kind === 'gold' ? ' +2 วิ' : ''}${m > 1 ? '  ×' + m : ''}`, color: w.kind === 'gold' ? '#FFD93B' : '#7CFF7A', t: 0, max: 0.8, star: true });
      RK.Audio.play(w.kind === 'gold' ? 'donutCollect' : 'zombie'); return true;
    },
    finish() {
      this.mode = 'done'; this.left = 0;
      const W = RK.Whack.state(), paid = W.plays < WK.PLAYS, rec = this.score > W.best;
      W.best = Math.max(W.best, this.score); W.total = (W.total || 0) + 1;
      if (paid) { W.plays++; this.got = RK.Eco.grant(RK.Whack.reward(this.score)); } else this.got = [];
      this.record = rec; this.paid = paid; RK.Ev.emit('minigame', 1); RK.Save.save('minigame'); RK.Audio.play('victory');
    },
    onTap(x, y) {
      if (UI.tapAreas(x, y)) return;
      if (this.mode !== 'play') return;
      this.fx.push({ x, y, text: '🔨', t: 0, max: 0.18, hammer: true });
      for (const h of this.holes) if (Math.abs(x - h.x) < 130 && y > h.y - 230 && y < h.y + 40) { if (this.hitHole(h)) return; }
    },
    draw(ctx) {
      const W = RK.Whack.state();
      Scenes.frame(ctx, { title: '🔨 ตีซอมบี้โผล่หลุม', bg: 'MAP_TOWN1', back: () => { if (this.mode === 'play') return UI.confirm('ออกจากมินิเกม?', ['รอบนี้จะไม่ได้รางวัล'], () => E.setScene(Scenes.modes, { tab: 6 }), 'ออก'); E.setScene(Scenes.modes, { tab: 6 }); } });
      ctx.save(); if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10);
      // field
      ctx.fillStyle = 'rgba(70,120,40,0.55)'; UI.roundRect(ctx, 330, 230, 1012, 680, 40); ctx.fill();
      ctx.strokeStyle = '#6B3F1C'; ctx.lineWidth = 8; UI.roundRect(ctx, 330, 230, 1012, 680, 40); ctx.stroke();
      for (const h of this.holes) {
        // hole back
        ctx.fillStyle = '#3B2414'; ctx.beginPath(); ctx.ellipse(h.x, h.y, 118, 38, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1E120A'; ctx.beginPath(); ctx.ellipse(h.x, h.y + 4, 104, 30, 0, 0, Math.PI * 2); ctx.fill();
        const w = h.who;
        if (w) {   // pops up out of the hole (clipped at the rim)
          ctx.save(); ctx.beginPath(); ctx.rect(h.x - 140, h.y - 260, 280, 262); ctx.clip();
          const img = w.kind === 'gold' ? A.tinted(w.asset, 'gold') : A.get(w.asset), sz = 175, yy = h.y + 10 - w.k * 185;
          if (w.flash > 0 || (w.hit && w.kind !== 'bear')) { ctx.globalAlpha = 0.85; }
          const r = A.fitImg(ctx, img, h.x - sz / 2, yy, sz, sz, true);
          if (w.hit && w.kind !== 'bear' && r) UI.text(ctx, '💫', h.x, yy + 30, { size: 40 });
          if (w.kind === 'gold' && !w.hit) UI.text(ctx, '★', h.x + 70, yy + 20, { size: 36, color: '#FFE14D' });
          if (w.kind === 'tough' && w.hp > 1) UI.text(ctx, '×2', h.x + 72, yy + 28, { size: 26, color: '#fff' });
          ctx.restore();
        }
        // front rim (dirt mound)
        ctx.fillStyle = '#8B5A2B'; ctx.beginPath(); ctx.ellipse(h.x, h.y + 14, 128, 26, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#A8733C'; ctx.beginPath(); ctx.ellipse(h.x, h.y + 10, 122, 18, 0, 0, Math.PI); ctx.fill();
      }
      for (const f of this.fx) {
        const k = f.t / f.max;
        if (f.hammer) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(-0.9 + k * 1.2); UI.text(ctx, '🔨', 0, 0, { size: 70 }); ctx.restore(); continue; }
        ctx.save(); ctx.globalAlpha = 1 - k; UI.text(ctx, f.text, f.x, f.y - k * 60, { size: 34, color: f.color }); ctx.restore();
      }
      ctx.restore();
      // HUD
      UI.panel(ctx, 40, 230, 270, 400, {});
      UI.text(ctx, 'คะแนน', 175, 270, { size: 24, color: '#9A6A3A', outline: false }); UI.text(ctx, String(this.score), 175, 320, { size: 56, color: '#FF7FB0' });
      UI.text(ctx, 'เวลา', 175, 385, { size: 24, color: '#9A6A3A', outline: false }); UI.text(ctx, String(Math.ceil(Math.max(0, this.left))), 175, 432, { size: 50, color: this.left < 10 ? '#FF4B4B' : '#6B3F1C' });
      UI.text(ctx, `คอมโบ ${this.combo}`, 175, 495, { size: 26, color: '#2477B8', outline: false }); UI.text(ctx, `คะแนน ×${this.mult()}`, 175, 535, { size: 24, color: '#3E9A2B', outline: false });
      UI.text(ctx, `สถิติ ${W.best}`, 175, 590, { size: 22, color: '#9A6A3A', outline: false });
      UI.panel(ctx, 1362, 230, 270, 400, {});
      UI.text(ctx, 'วิธีเล่น', 1497, 268, { size: 24, color: '#9A6A3A', outline: false });
      UI.para(ctx, 'แตะซอมบี้ที่โผล่ +1 · ถังเหล็กตี 2 ที +2 · ซอมบี้ทอง +5 และ +2 วิ · ตีติดกัน 5 ครั้ง คะแนน ×2 (สูงสุด ×4) · ⚠ ห้ามตีหมี! −5 −3 วิ', 1380, 296, 236, { size: 18 });
      UI.text(ctx, `รอบมีรางวัลวันนี้ ${Math.max(0, WK.PLAYS - W.plays)}/${WK.PLAYS}`, 1497, 600, { size: 19, color: '#B05050', outline: false });
      if (this.mode === 'ready') {
        ctx.fillStyle = 'rgba(40,20,10,0.55)'; ctx.fillRect(330, 230, 1012, 680);
        UI.panel(ctx, 486, 330, 700, 460, { title: 'ตีซอมบี้โผล่หลุม' });
        UI.para(ctx, 'ซอมบี้จะโผล่จากหลุม แตะให้ทันใน 60 วินาที ยิ่งนานยิ่งเร็ว! ระวังเพื่อนหมีโผล่มาด้วย ห้ามตีเด็ดขาด', 530, 420, 612, { size: 24 });
        const g = RK.Whack.reward(80);
        UI.text(ctx, `รางวัลตามคะแนน (เช่น 80 คะแนน = ${g.gold} ทอง · คุกกี้ ${g.cookie} · น้ำผึ้ง ${g.honey})`, 836, 560, { size: 19, color: '#6B3F1C', outline: false, maxW: 640 });
        UI.text(ctx, W.plays < WK.PLAYS ? `รอบมีรางวัลวันนี้เหลือ ${WK.PLAYS - W.plays} รอบ` : 'วันนี้รับรางวัลครบแล้ว · เล่นฝึกได้ไม่จำกัด', 836, 600, { size: 21, color: W.plays < WK.PLAYS ? '#3E9A2B' : '#B05050', outline: false });
        UI.btn(ctx, { x: 636, y: 650, w: 400, h: 100, label: '▶ เริ่มเล่น', color: 'green', forcePill: true, size: 38 }, () => this.start());
      } else if (this.mode === 'done') {
        ctx.fillStyle = 'rgba(40,20,10,0.6)'; ctx.fillRect(0, 0, E.W, E.H);
        UI.panel(ctx, 436, 220, 800, 560, { title: this.record ? '🎉 สถิติใหม่!' : 'หมดเวลา!' });
        UI.text(ctx, `${this.score} คะแนน`, 836, 330, { size: 60, color: '#FF7FB0' });
        UI.text(ctx, `ตีโดน ${this.hits} · คอมโบสูงสุด ${this.bestCombo} · หลุดมือ ${this.esc} · ตีหมี ${this.bad}`, 836, 395, { size: 22, color: '#6B3F1C', outline: false });
        if (this.paid) { UI.text(ctx, 'รางวัล', 836, 440, { size: 22, color: '#9A6A3A', outline: false }); RK.BattleView.drawRewards(ctx, this.got, 836, 460, 6); }
        else UI.text(ctx, 'วันนี้รับรางวัลครบ 5 รอบแล้ว (รอบฝึก)', 836, 500, { size: 24, color: '#B05050', outline: false });
        UI.btn(ctx, { x: 476, y: 660, w: 340, h: 90, label: 'ออก', color: 'blue', forcePill: true, size: 30 }, () => E.setScene(Scenes.modes, { tab: 6 }));
        UI.btn(ctx, { x: 856, y: 660, w: 340, h: 90, label: 'เล่นอีกครั้ง', color: 'green', forcePill: true, size: 30 }, () => this.start());
      }
    }
  });

  // ===== ★ ZOMBIE RUSH! event hub (v1.4): infinite waves solo / online, 8 rare heroes, event gacha + exchange =====
  const ZR_PRICE = 300, ZR_FRAG_PRICE = 120, ZR_FRAG_QTY = 40;
  Scenes.zrush = Scenes.make({
    init(a) {
      this.tab = a.tab || 0;
      const sd = RK.Save.data;
      if (!sd.zrGift) { sd.zrGift = 1; const got = RK.Eco.grant({ zrTicket: 30, gems: 100 }); RK.Save.save('zr-gift'); setTimeout(() => UI.showRewards('ของขวัญเปิดอีเว้นท์ Zombie Rush!', got), 200); }
    },
    draw(ctx) {
      const sd = RK.Save.data, H = D.zrHeroes;
      Scenes.frame(ctx, { title: 'Zombie Rush!', bg: 'MAP_ZR', back: () => E.setScene(Scenes.lobby), cur: ['gold', 'gems', 'zrTicket'] });
      UI.tabs(ctx, ['เล่นอีเว้นท์', 'ฮีโร่หายาก 8 ตัว', 'ซอมบี้อีเว้นท์', 'สถิติ'], this.tab, 40, 110, 1600, 62, i => this.tab = i);
      const best = k => (sd[k] || { best: 0 }).best;
      if (this.tab === 0) {
        UI.panel(ctx, 40, 190, 930, 720, {});
        A.drawFit(ctx, 'ZR_BANNER', 85, 202, 840, 280);
        // the 8 gachapon machines (user art) — one per event hero; owned heroes pop out in front
        H.forEach((id, i) => { const x = 62 + i * 110, own = RK.Save.isOwned(id), bob = Math.sin(performance.now() / 500 + i) * 2;
          A.fitImg(ctx, A.get(D.zrMachines[id]), x, 488 + bob, 104, 150, true);
          if (own) { A.fitImg(ctx, A.get(D.characters[id].asset), x + 52, 580, 56, 58, true); UI.text(ctx, '✓', x + 98, 596, { size: 20, color: '#3E9A2B' }); }
          UI.area(R(x, 488, 104, 150), () => { this.tab = 1; }); });
        // per-wave rewards / milestones
        UI.text(ctx, 'รางวัลสะสมเพิ่มตามจำนวนเวฟ (ยิ่งรอดนานยิ่งได้เยอะ)', 505, 658, { size: 22, color: '#6B3F1C', outline: false });
        D.zrMilestones.forEach(([w, chest], i) => {
          const x = 62 + i * 178; let tot = {}; for (let k = 1; k <= w; k++) { const g = D.zrWaveReward(k); for (const q in g) tot[q] = (tot[q] || 0) + g[q]; }
          UI.box(ctx, x, 675, 170, 220, '#FFF9EE', '#D9B98C', 16);
          A.fitImg(ctx, A.get(chest), x + 35, 680, 100, 80, true);
          UI.text(ctx, `ผ่าน ${w} เวฟ`, x + 85, 772, { size: 20, color: '#A54FE0', outline: false });
          UI.text(ctx, `🪙 ${RK.Eco.fmt(tot.gold)}`, x + 85, 804, { size: 18, color: '#6B3F1C', outline: false });
          A.drawFit(ctx, 'ZR_ICON_TICKET', x + 22, 818, 38, 32); UI.text(ctx, `×${tot.zrTicket}`, x + 98, 836, { size: 19, color: '#6B3F1C', outline: false });
          UI.text(ctx, `💎 ${tot.gems || 0}${tot.tickets ? ' · 🎫' + tot.tickets : ''}`, x + 85, 872, { size: 17, color: '#2477B8', outline: false });
        });
        // play panel
        UI.panel(ctx, 990, 190, 650, 720, {});
        UI.text(ctx, 'อีเว้นท์จำกัดเวลา · ซอมบี้บุกไม่รู้จบ ♾', 1315, 230, { size: 24, color: '#A54FE0', outline: false });
        UI.btn(ctx, { x: 1030, y: 262, w: 570, h: 116, label: '▶ เล่นคนเดียว', color: 'pink', forcePill: true, size: 38 }, () => Scenes.prebattle('ZR-SOLO', { back: () => E.setScene(Scenes.zrush, {}) }));
        UI.text(ctx, `สถิติของคุณ: ผ่าน ${best('zrSolo')} เวฟ`, 1315, 398, { size: 20, color: '#9A6A3A', outline: false });
        UI.btn(ctx, { x: 1030, y: 425, w: 570, h: 116, label: '👫 เล่นกับเพื่อน (ออนไลน์)', color: 'blue', forcePill: true, size: 34 }, () => { RK.Online.setCfg({ mode: 'zrCoop' }); E.setScene(Scenes.online, { view: 'create' }); });
        UI.text(ctx, `สร้างห้อง → ส่งรหัสให้เพื่อน · รางวัล ×1.3 ทั้งสองคน · สถิติทีม ${best('zrCoop')} เวฟ`, 1315, 561, { size: 18, color: '#9A6A3A', outline: false, maxW: 600 });
        UI.btn(ctx, { x: 1030, y: 590, w: 570, h: 100, label: '      ตู้กาชา Zombie Rush', color: 'yellow', forcePill: true, size: 32 }, () => E.setScene(Scenes.gacha, { tab: D.gachaBanners.findIndex(b => b.id === 'ZR') }));
        UI.btn(ctx, { x: 1030, y: 705, w: 570, h: 90, label: `      แลกฮีโร่ (${ZR_PRICE} ตั๋ว/ตัว)`, color: 'green', forcePill: true, size: 28 }, () => { this.tab = 1; });
        A.fitImg(ctx, A.get('ZR_MACHINE_KITTY'), 1060, 568, 92, 124, true); A.fitImg(ctx, A.get('ZR_GIFT'), 1066, 708, 80, 80, true);
        A.drawFit(ctx, 'ZR_ICON_TICKET', 1100, 815, 64, 54);
        UI.text(ctx, `ตั๋ว Zombie Rush ของคุณ: ${RK.Eco.fmt(RK.Eco.get('zrTicket'))}`, 1180, 842, { size: 26, color: '#6B3F1C', outline: false, align: 'left' });
      } else if (this.tab === 1) {
        H.forEach((id, i) => {
          const c = D.characters[id], own = RK.Save.isOwned(id), r = R(40 + (i % 4) * 402, 190 + Math.floor(i / 4) * 360, 388, 345);
          UI.rarityFrame(ctx, r.x, r.y, r.w, r.h, 'Legend');
          ctx.fillStyle = 'rgba(255,215,80,0.22)'; ctx.beginPath(); ctx.ellipse(r.x + 110, r.y + 130, 100, 105, 0, 0, Math.PI * 2); ctx.fill();
          A.fitImg(ctx, A.get(D.zrMachines[id]), r.x + 150, r.y + 150, 62, 92, true);
          A.fitImg(ctx, own ? A.get(c.asset) : A.silhouette(c.asset), r.x + 10, r.y + 22, 190, 205, true);
          UI.text(ctx, 'Legend ★ อีเว้นท์', r.x + 300, r.y + 34, { size: 17, color: '#F0A81A' });
          UI.text(ctx, c.nameTH, r.x + 300, r.y + 70, { size: 20, color: '#6B3F1C', outline: false, maxW: 170 });
          UI.para(ctx, c.kind, r.x + 220, r.y + 98, 160, { size: 16 });
          UI.text(ctx, `${c.role} · ราคา ${c.cost} 🍩`, r.x + 300, r.y + 222, { size: 15, color: '#9A6A3A', outline: false, maxW: 170 });
          UI.text(ctx, own ? `มีแล้ว ✓ · เศษ ${sd.characters.fragments[id] || 0}` : 'ยังไม่มี', r.x + r.w / 2, r.y + 254, { size: 18, color: own ? '#3E9A2B' : '#B05050', outline: false });
          const price = own ? ZR_FRAG_PRICE : ZR_PRICE, can = RK.Eco.get('zrTicket') >= price;
          UI.btn(ctx, { x: r.x + 16, y: r.y + 268, w: 230, h: 50, label: own ? `เศษ ×${ZR_FRAG_QTY} · ${price}` : `แลก ${price} ตั๋ว`, color: can ? (own ? 'blue' : 'pink') : 'gray', forcePill: true, size: 20, disabled: !can, tapDisabled: true, why: 'ตั๋ว Zombie Rush ไม่พอ — เล่นอีเว้นท์เพื่อสะสม' }, () => {
            if (!can) return UI.toast('ตั๋ว Zombie Rush ไม่พอ — เล่นอีเว้นท์เพื่อสะสม');
            UI.confirm(own ? 'แลกเศษฮีโร่' : 'แลกฮีโร่อีเว้นท์', [own ? `ใช้ ${price} ตั๋ว แลกเศษ ${c.nameTH} ×${ZR_FRAG_QTY}` : `ใช้ ${price} ตั๋ว แลก ${c.nameTH}`], () => {
              if (!RK.Eco.spend('zrTicket', price)) return;
              const got = own ? RK.Eco.grant({ ['FRAG_' + id]: ZR_FRAG_QTY }) : RK.Eco.giveCharacter(id);
              RK.Save.save('zr-exchange'); UI.showRewards('แลกสำเร็จ!', got);
            });
          });
          UI.btn(ctx, { x: r.x + 256, y: r.y + 268, w: 116, h: 50, label: 'ดู', color: 'yellow', forcePill: true, size: 20 }, () => E.setScene(Scenes.detail, { id, list: H, back: { scene: Scenes.zrush, args: { tab: 1 } } }));
        });
      } else if (this.tab === 2) {
        const all = D.zrZombies.concat(['ZR_ELEPHANT_KING', 'ZR_TEDDY_KING']);
        all.forEach((id, i) => {
          const z = D.enemies[id], r = R(40 + (i % 6) * 268, 190 + Math.floor(i / 6) * 240, 256, 228), boss = z.isBoss || z.miniBoss;
          UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', boss ? '#FF6B6B' : '#B58AD6', 18);
          A.fitImg(ctx, A.get(z.asset), r.x + 8, r.y + 8, 124, 150, true);
          UI.text(ctx, z.nameTH, r.x + r.w / 2, r.y + 176, { size: 17, color: boss ? '#D33' : '#6B3F1C', outline: false, maxW: r.w - 14 });
          UI.para(ctx, z.desc || '', r.x + 136, r.y + 20, 112, { size: 14 });
          UI.text(ctx, `HP ${z.hp}${z.armorHp ? '+' + z.armorHp : ''}${z.shieldHp ? '+' + z.shieldHp : ''} · ATK ${z.atk}`, r.x + r.w / 2, r.y + 206, { size: 15, color: '#9A6A3A', outline: false });
          UI.area(r, () => Scenes.zombieInfo(id));
        });
      } else {
        [['zrSolo', 'เล่นคนเดียว'], ['zrCoop', 'ออนไลน์กับเพื่อน']].forEach(([k, label], j) => {
          const x = 60 + j * 800, rec = sd[k] || { best: 0, scores: [] };
          UI.panel(ctx, x, 190, 760, 700, {});
          UI.text(ctx, `${label} · สถิติสูงสุด ${rec.best} เวฟ`, x + 380, 240, { size: 30, color: '#A54FE0', outline: false });
          if (!rec.scores.length) UI.text(ctx, 'ยังไม่มีสถิติ — ไปเล่นกันเลย!', x + 380, 400, { size: 24, color: '#9A6A3A', outline: false });
          rec.scores.slice(0, 10).forEach((sc, i) => {
            UI.text(ctx, `${i + 1}.`, x + 60, 300 + i * 56, { size: 24, color: '#6B3F1C', outline: false });
            UI.text(ctx, `${sc.wave} เวฟ · กำจัด ${sc.kills}`, x + 100, 300 + i * 56, { size: 24, align: 'left', color: '#6B3F1C', outline: false });
            UI.text(ctx, `${sc.names || ''} · ${sc.date || ''}`, x + 720, 300 + i * 56, { size: 18, align: 'right', color: '#9A6A3A', outline: false, maxW: 330 });
          });
        });
      }
    }
  });

  // ===== ด่านล่ารางวัล (farming): 4 farms × 5 tiers, full rewards every clear — gold / materials / EXP+fragments / gems =====
  Scenes.farm = Scenes.make({
    init(a) { this.farm = a.farm || this.farm || 'GOLD'; },
    draw(ctx) {
      const sd = RK.Save.data, F = D.farms.find(f => f.id === this.farm), pw = RK.Prog.teamPower(RK.Save.deck);
      Scenes.frame(ctx, { title: 'ด่านล่ารางวัล', cur: ['gold', 'gems', 'tickets'], back: () => E.setScene(Scenes.modes, { tab: 0 }) });
      UI.text(ctx, 'เล่นซ้ำได้ไม่จำกัด ได้รางวัลเต็มทุกครั้ง — เก็บทอง/ของไปอัปเกรดตัวละคร', 836, 104, { size: 22, color: '#fff' });
      D.farms.forEach((f, i) => {
        const r = R(40 + i * 402, 128, 388, 160), on = f.id === this.farm;
        UI.box(ctx, r.x, r.y, r.w, r.h, on ? '#FFF4CC' : '#FFF9EE', on ? f.color : '#D9B98C', 22);
        if (on) { ctx.save(); ctx.strokeStyle = f.color; ctx.lineWidth = 6; UI.roundRect(ctx, r.x, r.y, r.w, r.h, 22); ctx.stroke(); ctx.restore(); }
        const inf = RK.Eco.info(f.icon); A.fitImg(ctx, A.tinted(inf.icon, inf.tint), r.x + 16, r.y + 20, 110, 110);
        UI.text(ctx, f.nameTH, r.x + 255, r.y + 48, { size: 28, color: '#6B3F1C', outline: false, maxW: 240 });
        UI.para(ctx, f.desc, r.x + 138, r.y + 78, 236, { size: 16, color: '#9A6A3A' });
        UI.area(r, () => { this.farm = f.id; });
      });
      const left = RK.Farm.left(F.id);
      if (F.daily) UI.text(ctx, `วันนี้ได้รางวัลอีก ${left}/${F.daily} ครั้ง (รีเซ็ตเที่ยงคืน)`, 1630, 314, { size: 20, align: 'right', color: left ? '#fff' : '#FF9B9B' });
      UI.text(ctx, `พลังทีมของคุณ ${pw}`, 40, 314, { size: 20, align: 'left', color: '#fff' });
      F.stages.forEach((id, t) => {
        const st = D.stages[id], rec = sd.stages[id], open = RK.Farm.unlocked(st), y = 336 + t * 118, P = RK.Rewards.preview(st);
        UI.box(ctx, 40, y, 1592, 108, open ? '#FFF9EE' : '#E9E2D8', open ? F.color : '#BFB3A3', 20);
        UI.text(ctx, `ระดับ ${t + 1}`, 120, y + 32, { size: 26, color: open ? '#6B3F1C' : '#9A8F80', outline: false });
        UI.text(ctx, st.name.split(' · ')[1], 120, y + 66, { size: 22, color: open ? F.color : '#9A8F80', outlineColor: '#6B3F1C' });
        UI.text(ctx, `แนะนำ ${st.recommendedPower}`, 120, y + 94, { size: 15, color: pw >= st.recommendedPower ? '#3E9A2B' : '#D33', outline: false });
        for (let s = 0; s < 3; s++) A.drawFit(ctx, rec && rec.stars[s] ? 'UI_ICON_STAR' : 'UI_ICON_STAR_BRONZE', 216 + s * 34, y + 36, 32, 32);
        const g = P.repeat; let ix = 340;
        Object.keys(g).filter(k => g[k] > 0).forEach(k => { ctx.save(); if (!open) ctx.globalAlpha = 0.5; UI.item(ctx, k, g[k], ix, y + 12, 84); ctx.restore(); ix += 92; });
        if (!P.cleared && st.firstBonus) { UI.text(ctx, 'ครั้งแรก', ix + 50, y + 30, { size: 16, color: '#FF5E9A', outline: false }); UI.item(ctx, 'gems', st.firstBonus.gems, ix + 8, y + 40, 64); }
        if (F.goldMult > 1) UI.text(ctx, `+ทองจากซอมบี้ ×${F.goldMult}`, 1240, y + 54, { size: 18, color: '#B07A10', outline: false });
        UI.btn(ctx, { x: 1380, y: y + 18, w: 230, h: 72, label: open ? (rec && rec.cleared ? 'เล่นอีก' : 'เล่น') : '🔒 ผ่านระดับก่อน', color: open ? 'green' : 'gray', forcePill: true, size: open ? 28 : 18, disabled: !open, why: 'ผ่านระดับก่อนหน้าก่อน' },
          () => Scenes.prebattle(id, { back: () => E.setScene(Scenes.farm, { farm: F.id }) }));
      });
    }
  });
})();
