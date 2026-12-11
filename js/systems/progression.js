// ===== Character progression: Level, Star Evolution, Skill, Upgrade Branch, Awakening, Equipment, Costume (doc 15.8, 20.3) =====
// Nothing is deducted until the player confirms (doc 15.8): screens call preview*() first, then do*() on Confirm.
(function () {
  const D = RK.Data;
  const STAR_FRAG = [0, 0, 10, 20, 40, 80, 150];          // fragments to reach star index
  const STAR_GOLD = [0, 0, 1000, 3000, 8000, 20000, 50000];
  const STAR_CRYSTAL = [0, 0, 0, 2, 5, 10, 20];
  const Prog = RK.Prog = {
    MAX_STAR: 6, MAX_SKILL: 10,
    // ===== Skill MASTERY (v1.5): a skill only grows by really using the character in battle =====
    // need to reach skill L+1 (index L-1), cumulative since v1.5: minutes on the field · stages won with it · boss stages won with it
    MASTERY: [[10, 3, 0], [30, 8, 0], [60, 15, 1], [100, 25, 2], [150, 40, 4], [220, 60, 6], [300, 85, 9], [400, 115, 12], [520, 150, 16]],
    // the star still caps the skill: ★1→2 ★2→3 ★3→4 ★4→6 ★5→8 ★6→10
    skillCap(star) { return Math.min(10, star + 1 + Math.max(0, star - 3)); },
    mastery(id) { const r = Prog.rec(id); if (!r.mastery) r.mastery = { sec: 0, wins: 0, boss: 0, plays: 0 }; return r.mastery; },
    masteryNeed(skill) { const m = Prog.MASTERY[skill - 1]; return m ? { min: m[0], wins: m[1], boss: m[2] } : null; },
    masteryLack(id) {
      const r = Prog.rec(id), need = Prog.masteryNeed(r.skill); if (!need) return null;
      const m = Prog.mastery(id), out = [], min = Math.floor(m.sec / 60);
      if (min < need.min) out.push(`ลงสนามอีก ${need.min - min} นาที`);
      if (m.wins < need.wins) out.push(`ชนะอีก ${need.wins - m.wins} ด่าน`);
      if (m.boss < need.boss) out.push(`ชนะด่านบอสอีก ${need.boss - m.boss}`);
      return out.length ? 'ต้อง' + out.join(' · ') : null;
    },
    // called once when a battle ends: seconds each character spent alive on the field (this player's units only)
    recordBattle(field, win, boss) {
      const ready = [];
      for (const id in field) {
        if (!RK.Save.isOwned(id) || field[id] < 1) continue;
        const r = Prog.rec(id), m = Prog.mastery(id), was = Prog.masteryLack(id);
        m.sec += field[id]; m.plays++; if (win) m.wins++; if (win && boss) m.boss++;
        if (was && !Prog.masteryLack(id) && r.skill < Prog.MAX_SKILL) ready.push(id);
      }
      return ready;
    },
    maxLevel(star) { return 10 + star * 5; },
    rec(id) { return RK.Save.char(id); },
    // ---- costs ----
    levelCost(lv) { return { gold: Math.round(15 * Math.pow(lv, 1.5) + 50), cookie: 2 + Math.floor(lv / 3), honey: lv >= 15 ? Math.floor((lv - 12) / 3) : 0 }; },
    starCost(star) { return { frag: STAR_FRAG[star + 1], gold: STAR_GOLD[star + 1], crystal: STAR_CRYSTAL[star + 1] }; },
    skillCost(s) { return { gold: s <= 4 ? 800 * s : Math.round(800 * s * Math.pow(1.35, s - 4) / 100) * 100, recipe: s * 2 + Math.max(0, s - 5) * 2 }; },
    branchCost() { return { gold: 3000, iron: 5 }; },
    awakenCost() { return { gold: 30000, crystal: 10, rainbow: 3 }; },
    // ---- final stats used in battle (doc 27: all numbers from the database) ----
    stats(id, rec) {
      const base = D.characters[id]; rec = rec || Prog.rec(id) || RK.Save._freshChar();
      const c = JSON.parse(JSON.stringify(base));
      const lvM = 1 + 0.08 * (rec.level - 1), stM = 1 + 0.12 * (rec.star - 1), awM = rec.awakened ? 1.25 : 1;
      const mul = lvM * stM * awM;
      c.hp = Math.round(base.hp * mul); c.atk = Math.round(base.atk * mul * (1 + 0.05 * (rec.skill - 1))); c.def = (base.def || 0) + Math.floor((rec.level - 1) / 5);
      if (base.armorHp) c.armorHp = Math.round(base.armorHp * mul);
      c.crit = base.critBonus || 0; c.reflect = base.reflect || 0; c.regen = 0; c.antiAir = (base.attack && base.attack.antiAir) || 0;
      c.skillLv = rec.skill;
      // skill level effects
      const sk = rec.skill - 1;
      if (c.support) { if (c.support.amount) c.support.amount *= 1 + 0.06 * sk; if (c.support.type === 'produce') c.support.interval /= 1 + 0.05 * sk; }
      if (c.attack.status && c.attack.status.type === 'slow') c.attack.status.strength = Math.min(0.85, c.attack.status.strength + 0.04 * sk);
      if (c.attack.status && c.attack.status.type === 'stun') c.attack.status.duration += 0.08 * sk;
      if (c.attack.splashRadius) c.attack.splashRadius *= 1 + 0.04 * sk;
      if (c.damageReduction && c.role === 'Defender') c.damageReduction = Math.min(0.6, c.damageReduction + 0.04 * sk);
      if (c.reflect) c.reflect += 0.04 * sk;
      const mods = [];
      if (rec.branch >= 0 && c.branches[rec.branch]) mods.push(c.branches[rec.branch].mods);
      if (rec.equip && D.equipment[rec.equip]) mods.push(D.equipment[rec.equip].mods);
      mods.forEach(m => Prog.applyMods(c, m));
      c.power = Prog.power(c);
      c.costume = rec.costume || 'CS_DEFAULT'; c.awakened = !!rec.awakened; c.level = rec.level; c.star = rec.star;
      return c;
    },
    applyMods(c, m) {
      const a = c.attack;
      if (m.atk) c.atk = Math.round(c.atk * m.atk);
      if (m.hp) c.hp = Math.round(c.hp * m.hp);
      if (m.armor && c.armorHp) c.armorHp = Math.round(c.armorHp * m.armor);
      if (m.def) c.def += m.def;
      if (m.dr) c.damageReduction = Math.min(0.75, (c.damageReduction || 0) + m.dr);
      if (m.as) { c.attackSpeed *= m.as; if (c.support && c.support.interval) c.support.interval *= m.as; if (a.burstGap) a.burstGap *= m.as; }
      if (m.range) { c.range += m.range; if (c.support && c.support.cells) c.support.cells += m.range; }
      if (m.reflect) c.reflect = (c.reflect || 0) + m.reflect;
      if (m.stun) { if (c.support && c.support.type === 'sweep') c.support.stun = m.stun; else a.stunChance = (a.stunChance || 0) + m.stun; a.stunDuration = a.stunDuration || 1; }
      if (m.slow) { if (a.status && a.status.type === 'slow') a.status.strength = Math.min(0.85, a.status.strength + m.slow); else if (c.aura) c.aura.slow = Math.min(0.85, c.aura.slow + m.slow); else a.status = { type: 'slow', strength: m.slow, duration: 2 }; }
      if (m.shots) { if (a.pattern === 'burst') a.shots += m.shots; else { a.multi = (a.multi || 1) + m.shots; } }
      if (m.splash) a.splashRadius = (a.splashRadius || 0) + m.splash;
      if (m.pierce) a.pattern = 'piercing';
      if (m.crit) c.crit += m.crit;
      if (m.burn) a.status = { type: 'burn', strength: m.burn, duration: 3 };
      if (m.burnMul && a.status) a.status.strength *= m.burnMul;
      if (m.knock) a.distance = (a.distance || 0) + m.knock;
      if (m.hitAll) a.hitAll = true;
      if (m.auraCells && c.aura) c.aura.cellsAhead += m.auraCells;
      if (m.regen) c.regen += m.regen;
      if (m.jumps) a.jumps += m.jumps;
      if (m.antiAir) c.antiAir += m.antiAir;
      if (m.radius && c.support) c.support.radius += m.radius;
      if (m.buff && c.support) c.support.amount += m.buff;
      if (m.heal && c.support) c.support.amount *= m.heal;
      if (m.shield && c.support) c.support.amount *= m.shield;
      if (m.produce && c.support) c.support.interval /= m.produce;
      if (m.produce && c.isFactory) c.produceMul = (c.produceMul || 1) * m.produce;
      if (m.golden) c.goldenBonus = m.golden;
      if (m.rainbow) c.rainbowChance = m.rainbow;
      if (m.stunDur && a.status) a.status.duration += m.stunDur;
      if (m.pushMul) a.push *= m.pushMul;
      if (m.cd) c.cooldown *= m.cd;
    },
    power(c) { const dps = c.attackSpeed ? c.atk / c.attackSpeed : 0; return Math.round(c.hp / 8 + dps * 12 + (c.def || 0) * 6 + (c.support ? 60 : 0) + (c.isFactory ? 40 : 0)); },
    teamPower(ids) { return ids.reduce((s, id) => s + (RK.Save.isOwned(id) ? Prog.stats(id).power : 0), 0); },
    // ---- checks & actions ----
    // exactly what is missing: [{ key, need, have, short }] — 'frag' = this character's fragments
    missing(cost, id) {
      const sd = RK.Save.data, out = [];
      for (const k in cost) {
        const need = cost[k]; if (!need) continue;
        const key = k === 'frag' ? 'fragments' : k;
        const have = k === 'frag' ? (id ? sd.characters.fragments[id] || 0 : need) : (k === 'gold' || k === 'gems') ? sd.cur[k] : (sd.mats[k] || 0);
        if (have < need) out.push({ key, need, have, short: need - have });
      }
      return out;
    },
    itemName(k) { return k === 'gold' ? 'ทอง' : k === 'gems' ? 'เพชร' : k === 'fragments' ? 'เศษตัวละคร' : (RK.Data.materials[k] || {}).name || k; },
    // true when affordable, otherwise e.g. "ขาด คุกกี้หมี 12 · น้ำผึ้งคุมะ 3"
    lack(cost, id) { const m = Prog.missing(cost, id); return m.length ? 'ขาด ' + m.map(x => `${Prog.itemName(x.key)} ${x.short.toLocaleString()}`).join(' · ') : true; },
    has(cost) { const sd = RK.Save.data; for (const k in cost) { if (!cost[k]) continue; if (k === 'frag') continue; if (k === 'gold' || k === 'gems') { if (sd.cur[k] < cost[k]) return false; } else if ((sd.mats[k] || 0) < cost[k]) return false; } return true; },
    pay(cost) { const sd = RK.Save.data; for (const k in cost) { if (!cost[k] || k === 'frag') continue; if (k === 'gold' || k === 'gems') sd.cur[k] -= cost[k]; else sd.mats[k] -= cost[k]; } },
    canLevel(id) { const r = Prog.rec(id); if (r.level >= Prog.maxLevel(r.star)) return 'ถึงเลเวลสูงสุดของดาวนี้แล้ว — ต้อง Star Evolution'; return Prog.lack(Prog.levelCost(r.level)); },
    // multi-level upgrade: cost of going up n levels from the current one (capped at the star's max level)
    levelPlan(id, n) {
      const r = Prog.rec(id), cap = Prog.maxLevel(r.star), steps = Math.max(0, Math.min(n, cap - r.level)), cost = {};
      for (let i = 0; i < steps; i++) { const c = Prog.levelCost(r.level + i); for (const k in c) cost[k] = (cost[k] || 0) + c[k]; }
      return { steps, cost, to: r.level + steps };
    },
    maxAffordableLevels(id) {
      const r = Prog.rec(id), cap = Prog.maxLevel(r.star); let n = 0;
      while (r.level + n < cap && Prog.has(Prog.levelPlan(id, n + 1).cost)) n++;
      return n;
    },
    canLevels(id, n) { const r = Prog.rec(id); if (r.level >= Prog.maxLevel(r.star)) return Prog.canLevel(id); return Prog.lack(Prog.levelPlan(id, Math.max(1, n)).cost); },
    doLevels(id, n) { if (Prog.canLevels(id, n) !== true) return 0; const steps = Prog.levelPlan(id, n).steps; let k = 0; for (let i = 0; i < steps; i++) if (Prog.doLevel(id)) k++; return k; },
    doLevel(id) { if (Prog.canLevel(id) !== true) return false; const r = Prog.rec(id); Prog.pay(Prog.levelCost(r.level)); r.level++; Prog.done('level'); return true; },
    canStar(id) {
      const r = Prog.rec(id); if (r.star >= Prog.MAX_STAR) return 'ดาวสูงสุดแล้ว';
      const c = Prog.starCost(r.star), f = RK.Save.data.characters.fragments[id] || 0;
      return Prog.lack(c, id);
    },
    doStar(id) { if (Prog.canStar(id) !== true) return false; const r = Prog.rec(id), c = Prog.starCost(r.star); Prog.pay(c); RK.Save.data.characters.fragments[id] -= c.frag; r.star++; Prog.done('star'); return true; },
    canSkill(id) {
      const r = Prog.rec(id); if (r.skill >= Prog.MAX_SKILL) return 'สกิลสูงสุดแล้ว';
      if (r.skill >= Prog.skillCap(r.star)) { let need = r.star; while (need < Prog.MAX_STAR && Prog.skillCap(need) <= r.skill) need++; return `ต้องมีดาว ${need} ขึ้นไป (★${r.star} อัปสกิลได้ถึง Lv.${Prog.skillCap(r.star)})`; }
      const ml = Prog.masteryLack(id); if (ml) return ml;
      return Prog.lack(Prog.skillCost(r.skill), id);
    },
    doSkill(id) { if (Prog.canSkill(id) !== true) return false; const r = Prog.rec(id); Prog.pay(Prog.skillCost(r.skill)); r.skill++; Prog.done('skill'); return true; },
    canBranch(id, b) { const r = Prog.rec(id); if (r.star < 3) return 'ปลดล็อกสายอัปเกรดที่ดาว 3'; if (r.branch === b) return 'ใช้สายนี้อยู่แล้ว'; return Prog.lack(Prog.branchCost()); },
    doBranch(id, b) { if (Prog.canBranch(id, b) !== true) return false; Prog.pay(Prog.branchCost()); Prog.rec(id).branch = b; Prog.done('branch'); return true; },
    canAwaken(id) { const r = Prog.rec(id); if (r.awakened) return 'Awakening แล้ว'; if (r.star < 6 || r.level < Prog.maxLevel(6)) return 'ต้องดาว 6 และเลเวลสูงสุด (40)'; return Prog.lack(Prog.awakenCost()); },
    doAwaken(id) { if (Prog.canAwaken(id) !== true) return false; Prog.pay(Prog.awakenCost()); Prog.rec(id).awakened = true; RK.Ev.emit('awakened', 1); Prog.done('awaken'); return true; },
    equip(id, eq) {
      const sd = RK.Save.data, r = Prog.rec(id);
      if (r.equip) sd.equipInv[r.equip] = (sd.equipInv[r.equip] || 0) + 1;
      r.equip = null;
      if (eq) { if (!(sd.equipInv[eq] > 0)) return false; sd.equipInv[eq]--; r.equip = eq; }
      RK.Save.save('equip'); return true;
    },
    setCostume(id, cs) { if (!RK.Save.data.costumes[cs]) return false; Prog.rec(id).costume = cs; RK.Save.save('costume'); return true; },
    // ===== one-tap MAX: level up as far as gold/materials allow, evolve stars when fragments allow, then raise the skill =====
    // (upgrade branch and awakening are choices/big steps, so they stay manual)
    _maxRun(id) {
      let steps = 0;
      for (let guard = 0; guard < 400; guard++) {
        if (Prog.canLevel(id) === true) { const n = Math.max(1, Prog.maxAffordableLevels(id)); if (!Prog.doLevels(id, n)) break; steps += n; continue; }
        if (Prog.canStar(id) === true) { if (!Prog.doStar(id)) break; steps++; continue; }
        break;
      }
      for (let guard = 0; guard < 10 && Prog.canSkill(id) === true; guard++) { if (!Prog.doSkill(id)) break; steps++; }
      return steps;
    },
    // dry run on a copy of the save → what MAX would do and cost, without spending anything
    maxPlan(id) {
      const sd = RK.Save.data, snap = JSON.stringify(sd), ev = RK.Ev.emit, sv = RK.Save.save, au = RK.Audio.play, mute = RK.UI.mute;
      const wallet = () => Object.assign({ gold: sd.cur.gold, fragments: sd.characters.fragments[id] || 0 }, sd.mats);
      const before = Object.assign({}, Prog.rec(id)), w0 = wallet();
      RK.Ev.emit = () => { }; RK.Save.save = () => { }; RK.Audio.play = () => { }; RK.UI.mute = true;
      let steps = 0, after, w1;
      try { steps = Prog._maxRun(id); after = Object.assign({}, Prog.rec(id)); w1 = wallet(); }
      finally { const back = JSON.parse(snap); for (const k of Object.keys(sd)) delete sd[k]; Object.assign(sd, back); RK.Ev.emit = ev; RK.Save.save = sv; RK.Audio.play = au; RK.UI.mute = mute; }
      const cost = {}; for (const k in w0) if (w0[k] - (w1[k] || 0) > 0) cost[k] = w0[k] - (w1[k] || 0);
      return { steps, before, after, cost };
    },
    doMax(id) { const n = Prog._maxRun(id); if (n) RK.Save.save('upgrade-max'); return n; },
    done(kind) { RK.Ev.emit('upgrade', 1); RK.Audio.play('upgrade'); RK.Save.save('upgrade-' + kind); }
  };
})();
