"""Tests for the 6 new multi-direction attackers: which zombies each pattern actually hits."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
CASES = {
 'ATK_PILOT_KUMA':  {'hit': [[1,6],[2,6],[3,6]], 'miss': [[0,6],[4,6]]},
 'ATK_BRUSH_CAT':   {'hit': [[0,6.2],[1,6],[2,6],[3,6],[4,6.2]], 'miss': []},
 'ATK_UFO_TORI':    {'hit': [[2,4.5],[2,0.4],[1,0.6],[3,4.2]], 'miss': [[0,2.5],[4,2.5]]},
 'ATK_SAILOR_KUMA': {'hit': [[2,5],[2,6],[2,7]], 'miss': [[2,8.5],[1,6]]},
 'ATK_WHISK_KORI':  {'hit': [[1,6],[2,6],[3,6],[2,7]], 'miss': [[0,6],[4,6],[2,8.6]]},
 'ATK_PEPPER_PANDA':{'hit': [[2,6],[2,7],[1,6],[3,6]], 'miss': [[0,6],[4,6],[2,8.5]]},
}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1672, 'height': 941}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('RK.Engine.manualStepping = true')
        ok_all = True
        for cid, cs in CASES.items():
            res = await pg.evaluate("""([cid, cs]) => { const sd = RK.Save.data; sd.characters.owned[cid] = RK.Save._freshChar();
              RK.RNG.seed(5); RK.Engine.setScene(RK.Battle, { stageId: 'T1-S3', deck: [cid] }); const B = RK.Battle; B.state = 'play'; B.donuts = 999; B.waveDelay = 999; B.queue = [];
              B.waves.forEach(w => { w.started = true; w.spawnedAll = true; });
              const u = B.place(B.players[0].cards.find(c => c.id === cid), 2, 2, 0);
              const zs = cs.hit.concat(cs.miss).map(([r, x]) => { const z = B.spawnZombie('ZOM_HEAVY', r, { x }); z.data = Object.assign({}, z.data, { speed: 0, atk: 0 }); z.hp = z.maxHp = 99999; return z; });
              u.atkTimer = 0; let shots = 0; const T = cid === 'ATK_SAILOR_KUMA' ? 1.4 : 1.2;  // one volley only
              for (let t = 0; t < T; t += 1 / 60) { RK.Engine.step(1 / 60); if (u.atkTimer > 0 && t < 0.05) shots++; }
              const hit = zs.map(z => z.hp < 99999), frozen = zs.map(z => !!(z.status && z.status.freeze));
              return { hit, frozen, nh: cs.hit.length };}""", [cid, cs])
            got_hit = res['hit'][:res['nh']]; got_miss = res['hit'][res['nh']:]
            ok = all(got_hit) and not any(got_miss)
            extra = ''
            if cid == 'ATK_WHISK_KORI': ok = ok and all(res['frozen'][:res['nh']]); extra = f" frozen={res['frozen']}"
            ok_all &= ok
            print('PASS' if ok else 'FAIL', cid, 'hit', got_hit, 'should-miss', got_miss, extra)
        # rendering smoke: draw a frame mid-volley for each, no errors
        await pg.evaluate("""() => { const B = RK.Battle; for (let i = 0; i < 20; i++) { RK.Engine.step(1/30); RK.Engine.render(); } }""")
        print('errors', errs); await b.close()
        sys.exit(0 if ok_all and not errs else 1)
asyncio.run(main())
