"""v1.2 attacks: Donut Kuma / Swatter Panda hit the 3 lanes in front (aim3), 3-lane melee sweep, grenades (3x3 / 5x3),
rapid fire (burst), boom cross-blast, piercing spreads — plus the 15 recoloured heroes load and render."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
CASES = {
 # id: (unit row, unit col, hits[[row,x]], misses[[row,x]], seconds)
 'ATK_DONUT_KUMA':      (2, 1, [[1, 5]], [[0, 5], [4, 5]], 2.2),
 'KT_SWATTER_PANDA':    (2, 1, [[3, 4.5]], [[0, 4.5], [4, 4.5]], 2.0),
 'GOLD_DONUT_KUMA':     (2, 1, [[3, 6]], [[0, 6], [4, 6]], 1.4),
 'GOLD_DONUT_CANNON':   (2, 1, [[2, 6], [2, 7], [1, 6], [3, 6]], [[0, 6], [4, 6]], 3.0),
 'GOLD_PEPPER_PANDA':   (2, 1, [[2, 6], [1, 6], [3, 6], [2, 7.8], [1, 4.3]], [[0, 6], [4, 6]], 3.0),
 'TOXIC_LADLE_TORI':    (2, 1, [[2, 6], [1, 6], [3, 6.5]], [[0, 6], [4, 6], [2, 8.2]], 3.0),
 'ROSE_ROLLINGPIN_CHEF':(2, 1, [[1, 2.2], [2, 2.2], [3, 2.3]], [[0, 2.2], [4, 2.2], [2, 4.5]], 1.2),
 'STEEL_SWATTER_PANDA': (2, 1, [[1, 2.3], [3, 2.3]], [[0, 2.2], [2, 4]], 1.0),
 'FROST_SAILOR_KUMA':   (2, 1, [[1, 6], [1, 7], [1, 8], [3, 6], [2, 6]], [[1, 9.3], [0, 6]], 2.6),
 'GOLD_UFO_TORI':       (2, 4, [[2, 6], [2, 1.5], [1, 6.3], [3, 1.8]], [[0, 5], [4, 5]], 1.6),
}
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1672, 'height': 941}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('RK.Engine.manualStepping = true')
        ok_all = True
        n = await pg.evaluate("RK.Data.specialHeroes.length"); imgs = await pg.evaluate("RK.Data.specialHeroes.filter(id=>!!RK.Assets.get(RK.Data.characters[id].asset)).length")
        print('PASS' if n == 15 and imgs == 15 else 'FAIL', f'ฮีโร่ใหม่ {n} ตัว มีภาพครบ {imgs}'); ok_all &= n == 15 and imgs == 15
        for cid, (ur, uc, hits, miss, T) in CASES.items():
            res = await pg.evaluate("""([cid, ur, uc, hits, miss, T]) => { RK.Save.data.characters.owned[cid] = RK.Save._freshChar();
              RK.RNG.seed(5); RK.Engine.setScene(RK.Battle, { stageId: 'T1-S3', deck: [cid] }); const B = RK.Battle; B.state = 'play'; B.donuts = 999; B.waveDelay = 999; B.queue = [];
              B.waves.forEach(w => { w.started = true; w.spawnedAll = true; });
              const u = B.place(B.players[0].cards.find(c => c.id === cid), ur, uc, 0);
              const zs = hits.concat(miss).map(([r, x]) => { const z = B.spawnZombie('ZOM_HEAVY', r, { x }); z.data = Object.assign({}, z.data, { speed: 0, atk: 0 }); z.hp = z.maxHp = 99999; return z; });
              u.atkTimer = 0.05; for (let t = 0; t < T; t += 1 / 60) RK.Engine.step(1 / 60);
              return { hit: zs.map(z => z.hp < 99999), dmg: zs.map(z => Math.round(99999 - z.hp)), status: zs.map(z => Object.keys(z.status || {}).join('+')) }; }""", [cid, ur, uc, hits, miss, T])
            h, m = res['hit'][:len(hits)], res['hit'][len(hits):]
            ok = all(h) and not any(m); ok_all &= ok
            print('PASS' if ok else 'FAIL', cid, 'hit', h, 'miss', m, 'dmg', res['dmg'], 'status', res['status'])
        # rapid fire really is rapid: Golden Gatling fires 5 shots per volley
        shots = await pg.evaluate("""(() => { const cid='GOLD_DONUT_KUMA'; RK.Engine.setScene(RK.Battle, { stageId: 'T1-S3', deck: [cid] }); const B = RK.Battle; B.state = 'play'; B.donuts = 999; B.waveDelay = 999; B.queue = []; B.waves.forEach(w => { w.started = true; w.spawnedAll = true; });
            const u = B.place(B.players[0].cards.find(c => c.id === cid), 2, 1, 0); const z = B.spawnZombie('ZOM_HEAVY', 2, { x: 8.5 }); z.data = Object.assign({}, z.data, { speed: 0, atk: 0 }); z.hp = z.maxHp = 99999;
            let n = 0; const sp = B.spawnProjectile.bind(B); B.spawnProjectile = (p) => { n++; return sp(p); }; u.atkTimer = 0.05; for (let t = 0; t < 1.0; t += 1/60) RK.Engine.step(1/60); return n; })()""")
        print('PASS' if shots == 5 else 'FAIL', 'ยิงรัว: 1 ชุด =', shots, 'นัด'); ok_all &= shots == 5
        # render every hero with aura
        await pg.evaluate("""(() => { const ids = RK.Data.specialHeroes; ids.forEach(i => RK.Save.data.characters.owned[i] = RK.Save._freshChar());
            RK.Engine.setScene(RK.Battle, { stageId: 'T2-S3', deck: ids.slice(0, 8) }); const B = RK.Battle; B.state = 'play'; B.donuts = 99999; B.waveDelay = 999;
            ids.forEach((id, i) => { const c = RK.Data.characters[id]; const card = RK.Prog.stats(id); B.players[0].cards.push(card); B.players[0].cd[id] = 0; B.place(card, i % 5, Math.floor(i / 5), 0); });
            for (let r = 0; r < 5; r++) for (const x of [5.6, 7.2]) { const z = B.spawnZombie(['ZOM_NORMAL','ZOM_HEAVY','ZOM_GHOST'][r % 3], r, { x }); z.data = Object.assign({}, z.data, { speed: 0.05 }); }
            B.units.forEach(u => u.atkTimer = 0.1); for (let i = 0; i < 40; i++) RK.Engine.step(1/60); RK.Engine.render(); })()""")
        await pg.screenshot(path='/tmp/heroes_battle.png')
        print('errors', errs); ok_all &= not errs
        await br.close(); sys.exit(0 if ok_all else 1)
asyncio.run(main())
