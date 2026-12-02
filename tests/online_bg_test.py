"""Online play in REAL TIME (the game loop runs by itself, like on a real device) — reproduces the reported bug:
host stuck at "รอข้อมูลจากอีกเครื่อง" then disconnected. Checks:
1. big start message (team data) is chunked and arrives;
2. guest tab hidden (requestAnimationFrame stops, document.hidden) → the worker ticker keeps the guest's game
   running, host is not stuck;
3. guest completely frozen 26 s → host waits but does NOT disconnect (pings still arrive), shows why + leave button;
4. after unfreezing, the guest catches up (runs faster) and both devices end up in the same state (no desync)."""
import asyncio, json, sys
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
        for pg, town, name in ((A, 4, 'Host'), (B, 6, 'Guest')):
            await pg.goto(URL); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.add_script_tag(path='/home/claude/tests/harness.js')
            # big teams (special heroes) → large start message
            await pg.evaluate(f"""TB.setup({town}); const sd=RK.Save.data; sd.profile.name='{name}'; RK.Data.specialHeroes.forEach(i=>sd.characters.owned[i]=RK.Save._freshChar());
                sd.teams.presets[sd.teams.active].members=RK.Data.specialHeroes.slice({0 if name=='Host' else 5},{8 if name=='Host' else 13}); RK.Save.save('t'); RK.Engine.manualStepping=false""")
        await A.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'create'}); RK.Online.cfg.stageId='CO-1'; RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom)")
        await A.wait_for_timeout(300); code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin()")
        await B.wait_for_timeout(1200)
        rec('เข้าห้องได้ (เวลาจริง)', await A.evaluate('RK.Online.canStart()'))
        sent = []
        await A.evaluate("(()=>{window._big=0; const s=RK.Net._send1.bind(RK.Net); RK.Net._send1=m=>{ if(m.t==='__c') window._big++; return s(m); }; return 1})()")
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(800)
        st = await asyncio.gather(A.evaluate("RK.Engine.scene===RK.Battle && !!RK.Battle.net"), B.evaluate("RK.Engine.scene===RK.Battle && !!RK.Battle.net"))
        rec('ข้อความเริ่มเกมขนาดใหญ่ถูกแบ่งเป็นชิ้นแล้วไปถึงครบ → ทั้งสองเครื่องเข้าเกม', all(st) and await A.evaluate('window._big') >= 2, f"ชิ้น={await A.evaluate('window._big')}")
        await A.wait_for_timeout(4000)
        t0 = await asyncio.gather(A.evaluate('RK.Battle.net.turn'), B.evaluate('RK.Battle.net.turn'))
        rec('เล่นตามเวลาจริงทั้งสองเครื่อง (ไม่ค้าง)', t0[0] > 25 and t0[1] > 25, t0)
        # ---- guest hides its tab ----
        await B.evaluate("window._raf=window.requestAnimationFrame; window.requestAnimationFrame=()=>0; Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'))")
        await A.wait_for_timeout(8000)
        a1, b1, wait = await A.evaluate('RK.Battle.net.turn'), await B.evaluate('RK.Battle.net.turn'), await A.evaluate('RK.Battle.netWait||0')
        rec('เพื่อนพับจอ/สลับแท็บ 8 วิ → เกมฝั่งเพื่อนยังเดินต่อ เจ้าของห้องไม่ค้าง', a1 - t0[0] > 60 and b1 - t0[1] > 60 and wait < 1, f'host turn {t0[0]}→{a1}, guest {t0[1]}→{b1}, รอ {wait:.1f}s')
        await B.evaluate("window.requestAnimationFrame=window._raf; Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); requestAnimationFrame(t=>RK.Engine._frame(t))")
        # ---- guest frozen completely for 26 s (e.g. a very slow phone / debugger) ----
        await B.evaluate("RK.Engine.manualStepping=true")
        await A.wait_for_timeout(26000)
        s = json.loads(await A.evaluate("JSON.stringify({scene: RK.Engine.scene===RK.Battle, wait: RK.Battle.netWait, lost: !!(RK.UI.modal && RK.UI.modal.title==='การเชื่อมต่อขาด'), net: RK.Net.state, leave: (RK.Battle._hud||[]).some(h=>h.r && h.r.label==='ออกจากห้อง')})"))
        await A.screenshot(path='/tmp/bg_wait.png')
        rec('เพื่อนค้าง 26 วิ แต่ยังเชื่อมต่อ → ไม่ตัดว่าหลุด รอพร้อมบอกเหตุผล + มีปุ่มออก', s['scene'] and s['wait'] > 20 and not s['lost'] and s['net'] == 'connected' and s['leave'], s)
        await B.evaluate("RK.Engine.manualStepping=false; RK.Engine._last=performance.now()")
        await A.wait_for_timeout(9000)
        a2, b2, wait = await A.evaluate('RK.Battle.net.turn'), await B.evaluate('RK.Battle.net.turn'), await A.evaluate('RK.Battle.netWait||0')
        rec('เพื่อนกลับมา → เร่งตามทัน เล่นต่อได้', abs(a2 - b2) <= 6 and wait < 1 and a2 > a1 + 50, f'host {a2} guest {b2} รอ {wait:.1f}s')
        # play on and compare: identical state hash at the same turn on both sides
        await A.wait_for_timeout(6000)
        await asyncio.gather(A.evaluate("RK.Engine.manualStepping=true"), B.evaluate("RK.Engine.manualStepping=true"))
        await A.wait_for_timeout(500)
        for _ in range(40):
            ta, tb = await A.evaluate('RK.Battle.net.turn'), await B.evaluate('RK.Battle.net.turn')
            if ta == tb: break
            lag = A if ta < tb else B
            await lag.evaluate('RK.Engine.step(1/60)')
        for pg in (A, B):   # finish the current turn exactly
            while await pg.evaluate('RK.Battle.net.step % 6') != 0: await pg.evaluate('RK.Engine.step(1/60)')
        h = await asyncio.gather(A.evaluate('[RK.Battle.net.turn, RK.Battle.net.hash(), RK.Battle.net.desync]'), B.evaluate('[RK.Battle.net.turn, RK.Battle.net.hash(), RK.Battle.net.desync]'))
        rec('สองเครื่องสถานะเกมตรงกันเป๊ะ (hash เดียวกันที่ turn เดียวกัน, ไม่มี desync)', h[0][0] == h[1][0] and h[0][1] == h[1][1] and not h[0][2] and not h[1][2], h)
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
