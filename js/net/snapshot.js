// ===== Full battle-state snapshot (online self-healing) =====
// If the two devices ever disagree (state hash mismatch), the host sends its whole battle state and the guest takes it
// over, then replays the few turns it already ran — both screens are identical again within a second.
// Covers everything the simulation reads: units, zombies, projectiles, traps, donuts, waves + spawn queue, grid,
// players' cooldowns/trap bags, skill gauge, counters, RNG state and the entity id counter.
(function () {
  const SIM = ['t', 'speed', 'donuts', 'baseMax', 'baseHp', 'state', 'introT', 'stats', 'skill', 'waveIdx', 'waveDelay', 'waveElapsed', 'totalZombies',
    'spawnedCount', 'endlessWave', 'pot', 'potWaves', '_did', '_pid', 'factoryStartLevel', 'baseHitT', 'cashedOut', 'enrage', 'enrageT', 'vs'];
  const SKIP_E = { b: 1, anim: 0 };
  const plain = o => JSON.parse(JSON.stringify(o));
  function ent(e) {   // entity → plain object (references become uids)
    const o = {};
    for (const k in e) {
      if (k === 'b') continue;
      const v = e[k];
      if (typeof v === 'function') continue;
      if (v instanceof Set) o[k] = { __set: [...v] };
      else if (v && typeof v === 'object' && v.uid != null && v !== e && (v instanceof RK.Unit || v instanceof RK.Zombie || v instanceof RK.Trap)) o[k] = { __ref: v.uid };
      else o[k] = v;
    }
    return o;
  }
  RK.Snapshot = {
    take(b) {
      const S = { v: 1, uid: RK.getUid(), rng: RK.RNG._s, sim: {}, players: b.players.map(p => ({ cd: p.cd, trapBag: p.trapBag })), boss: b.boss ? b.boss.uid : null };
      for (const k of SIM) if (k in b) S.sim[k] = b[k];
      S.units = b.units.map(ent); S.zombies = b.zombies.map(ent); S.traps = b.traps.map(ent); S.projectiles = b.projectiles.map(ent);
      S.donuts = b.donutItems; S.waves = b.waves.map(w => Object.assign({}, w, { members: w.members.map(z => z.uid) }));
      S.queue = b.queue.map(q => Object.assign({}, q));
      S.cells = b.grid.cells.map(row => row.map(c => [c.occupied, c.unitId, c.trapId]));
      return JSON.stringify(S, (k, v) => (v instanceof Set ? { __set: [...v] } : v));
    },
    apply(b, json) {
      const S = JSON.parse(json);
      RK.setUid(S.uid); RK.RNG._s = S.rng;
      Object.assign(b, plain(S.sim));
      S.players.forEach((p, i) => { if (b.players[i]) { b.players[i].cd = p.cd; b.players[i].trapBag = p.trapBag; } });
      const byUid = {};
      const mk = (proto, o) => { const e = Object.create(proto); for (const k in o) e[k] = (o[k] && o[k].__set) ? new Set(o[k].__set) : o[k]; if ('uid' in e) byUid[e.uid] = e; return e; };
      b.units = S.units.map(o => { const u = mk(RK.Unit.prototype, o); u.b = b; return u; });
      b.zombies = S.zombies.map(o => mk(RK.Zombie.prototype, o));
      b.traps = S.traps.map(o => mk(RK.Trap.prototype, o));
      const fix = e => { for (const k in e) if (e[k] && e[k].__ref != null) e[k] = byUid[e[k].__ref] || null; };
      b.units.forEach(fix); b.zombies.forEach(fix); b.traps.forEach(fix);
      b.projectiles = S.projectiles.map(o => { const p = {}; for (const k in o) p[k] = o[k] && o[k].__set ? new Set(o[k].__set) : o[k] && o[k].__ref != null ? (byUid[o[k].__ref] || null) : o[k]; return p; });
      b.donutItems = S.donuts;
      b.waves = S.waves.map(w => Object.assign({}, w, { members: w.members.map(id => byUid[id]).filter(Boolean) }));
      b.queue = S.queue; b.boss = S.boss != null ? byUid[S.boss] || null : null;
      S.cells.forEach((row, r) => row.forEach((c, k) => { const cell = b.grid.cells[r][k]; cell.occupied = c[0]; cell.unitId = c[1]; cell.trapId = c[2]; }));
      b.popup = null; b.effects = []; b.dmgNums = []; b.lines = [];
    }
  };
})();
