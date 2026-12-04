"""Zombie Rush online with a friend (v1.4): two windows, room in 'zrCoop' mode → ZR-COOP on the 5×12 graveyard board,
same state on both screens, event zombies only, both players get the full pot (×1.3) after cash-out."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html?net=local'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941})
        A = await ctx.new_page(); B = await ctx.new_page(); errs = []
        for pg in (A, B): pg.on('pageerror', lambda e: errs.append(str(e)))
        for pg, name in ((A, 'Host'), (B, 'Guest')):
            await pg.goto(URL); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.add_script_tag(path='/home/claude/tests/harness.js')
            await pg.evaluate(f"TB.setup(6, RK.Data.zrHeroes); RK.Save.data.profile.name='{name}'; RK.Save.data.zrGift=1; RK.Engine.manualStepping=false; 1")
        both = lambda js: asyncio.gather(A.evaluate(js), B.evaluate(js))
        # host: event page → "play with friend" button → create room
        await A.evaluate("RK.Engine.setScene(RK.Scenes.zrush,{}); 1"); await A.wait_for_timeout(300)
        await A.mouse.click(1315, 483); await A.wait_for_timeout(300)
        mode = await A.evaluate("[RK.Engine.scene===RK.Scenes.online, RK.Online.cfg.mode]")
        rec('ปุ่ม "เล่นกับเพื่อน" ในหน้าอีเว้นท์ → หน้าสร้างห้องโหมด Zombie Rush', mode == [True, 'zrCoop'], mode)
        await A.screenshot(path='/tmp/zro_create.png')
        await A.evaluate("RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom); 1"); await A.wait_for_timeout(300); code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin(); 1")
        await B.wait_for_timeout(1200)
        await A.screenshot(path='/tmp/zro_room.png')
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(1500)
        st = await both("JSON.stringify([RK.Battle.stage.id, RK.Battle.map.id, RK.Battle.coopEndless, RK.Battle.potRun, RK.Battle.localPid])")
        rec('ทั้งสองเครื่องเข้าด่าน ZR-COOP สนามสุสาน 5×12', all(json.loads(s)[:4] == ['ZR-COOP', 'MAP_ZR', True, True] for s in st), st)
        # both place an event hero through the real place() path (goes through lockstep)
        await both("RK.Battle.donuts = 2000; 1"); await A.wait_for_timeout(200)
        await A.evaluate("(()=>{const b=RK.Battle; const c=b.players[0].cards.find(c=>c.id==='ZR_KEROPPI')||b.players[0].cards[1]; b.place(c,1,2,0); return 1})()")
        await B.wait_for_timeout(600)
        await B.evaluate("(()=>{const b=RK.Battle; const c=b.players[1].cards.find(c=>c.id==='ZR_KITTY')||b.players[1].cards[1]; b.place(c,3,2,1); return 1})()")
        await A.wait_for_timeout(3000)
        ids = await both("JSON.stringify({u:RK.Battle.units.map(u=>u.data.id).sort(), z:[...new Set(RK.Battle.zombies.map(z=>z.data.id))], w:RK.Battle.potWaves, d:RK.Battle.net.desync, rs:RK.Battle.net.resyncs})")
        a, b = json.loads(ids[0]), json.loads(ids[1])
        rec('ตัวละครที่ทั้งสองคนวางขึ้นตรงกันทั้งสองจอ', a['u'] == b['u'] and len(a['u']) >= 2, a['u'])
        rec('ซอมบี้มีแต่ชุดอีเว้นท์ · ไม่มีข้อมูลเพี้ยน', all(z.startswith('ZR_') for z in a['z'] + b['z']) and not a['d'] and not b['d'] and a['rs'] == 0, f"{a['z']} desync={a['d']}/{b['d']}")
        await A.screenshot(path='/tmp/zro_A.png'); await B.screenshot(path='/tmp/zro_B.png')
        # host speeds up ×2 (host-only button, goes through lockstep) and both play on for a while
        await A.evaluate("RK.Battle.net.local('speed', { v: 2 }); 1")
        for _ in range(12):
            await both("(()=>{ RK.AI.bearTick(RK.Battle, RK.Battle.localPid); return 1 })()"); await A.wait_for_timeout(4000)
        pots = await both("JSON.stringify([RK.Battle.potWaves, RK.Battle.pot.zrTicket||0])")
        await A.evaluate("RK.Battle.net.local('cashout', {}); 1"); await A.wait_for_timeout(2500)
        res = await both("JSON.stringify({s:RK.Battle.state, w:RK.Battle.result && RK.Battle.result.cleared, t:RK.Eco.get('zrTicket'), best:(RK.Save.data.zrCoop||{}).best})")
        ra, rb = json.loads(res[0]), json.loads(res[1])
        w1 = await A.evaluate("JSON.stringify(RK.Data.zrWaveReward(1,true))")
        rec('จบเกม → ทั้งสองคนได้ตั๋วอีเว้นท์เท่ากัน + สถิติทีม', ra['s'] == 'lost' and rb['s'] == 'lost' and ra['t'] == rb['t'] and ra['t'] > 0 and ra['best'] == rb['best'] == ra['w'], f'{pots} → {res} · เวฟ 1 ออนไลน์ = {w1}')
        await A.wait_for_timeout(600); await A.screenshot(path='/tmp/zro_result.png')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
