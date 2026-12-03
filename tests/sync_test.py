"""'Both screens must show the same thing at the same time' (v1.3.2). Real-time loop, two windows, simulated internet
(80 ms ± 30 ms one-way). Measures: how far apart the two screens are (turns), whether donut numbers match when sampled
at the same moment, how many ms apart a placed unit appears on the two screens, instant ghost on the tapping screen,
command delay chosen from the measured ping, game still runs at real-time speed."""
import asyncio, json, sys, time, statistics
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html?net=local'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
LAG = """(()=>{ const N=RK.Net, s=N._send1.bind(N); N._send1=m=>{ setTimeout(()=>s(m), 50+Math.random()*60); }; return 1 })()"""   # 80 ± 30 ms one way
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
            await pg.evaluate(f"TB.setup(5); RK.Save.data.profile.name='{name}'; RK.Engine.manualStepping=false; 1")
        both = lambda js: asyncio.gather(A.evaluate(js), B.evaluate(js))
        await A.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'create'}); RK.Online.setCfg({mode:'coopEndless'}); RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom)")
        await A.wait_for_timeout(300); code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin()")
        await B.wait_for_timeout(800)
        await both(LAG)
        await A.wait_for_timeout(5000)   # pings measure the round trip
        rtt = await A.evaluate('Math.round(RK.Net.rtt)')
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(1500)
        d = await both('RK.Battle.net.delay')
        rec('วัดปิงจริงก่อนเริ่ม แล้วเลือกดีเลย์คำสั่งตามนั้น', 100 <= rtt <= 260 and d[0] == d[1] and 2 <= d[0] <= 4, f'ping {rtt} ms → ดีเลย์ {d[0]*100} ms')
        await A.wait_for_timeout(3000)
        t0 = await A.evaluate('RK.Battle.net.turn'); w0 = time.time()
        gaps, donut_same, n = [], 0, 0
        for _ in range(60):
            ta, tb = await both('RK.Battle.net.turn + (RK.Battle.net.step % 6) / 6')
            gaps.append(abs(ta - tb))
            da, db = await both('RK.Battle.donuts'); n += 1; donut_same += (da == db)
            await A.wait_for_timeout(200)
        rate = (await A.evaluate('RK.Battle.net.turn') - t0) / (time.time() - w0)
        rec('สองจอเดินพร้อมกัน (ห่างกันเฉลี่ย ≤ 1 รอบ = 0.1 วิ)', statistics.mean(gaps) <= 1.0 and max(gaps) <= 2.5, f'เฉลี่ย {statistics.mean(gaps):.2f} รอบ, มากสุด {max(gaps):.2f} รอบ')
        rec('โดนัทสองจอเท่ากันเมื่อดูพร้อมกัน (≥ 85% ของครั้งที่สุ่มดู)', donut_same / n >= 0.85, f'{donut_same}/{n} ครั้งเท่ากัน')
        rec('ยังเล่นความเร็วปกติ (ไม่ช้าลง)', rate >= 9.0, f'{rate:.1f} รอบ/วิ')
        # placement timing: guest places a unit — when does it appear on each screen?
        await both("RK.Battle.donuts = 999; 1")   # local-only tweak on both, identical
        await A.wait_for_timeout(300)
        cell = await B.evaluate("(()=>{const b=RK.Battle; for (let r=9;r>=0;r--) for (let c=0;c<3;c++) if(!b.grid.cells[r][c].occupied && !b.grid.cells[r][c].trapId) return [r,c]; return null})()")
        await B.evaluate(f"(()=>{{const b=RK.Battle, card=b.players[b.localPid].cards.find(c=>!c.isFactory && b.players[b.localPid].cd[c.id]<=0) || b.players[b.localPid].cards[1]; window._pc=card.id; b.place(card,{cell[0]},{cell[1]},b.localPid); return 1}})()")
        ghost = await B.evaluate("RK.Battle.net.ghosts.length")
        seen = {}
        start = time.time()
        while len(seen) < 2 and time.time() - start < 3:
            ra, rb = await both(f"RK.Battle.grid.cells[{cell[0]}][{cell[1]}].occupied")
            now = (time.time() - start) * 1000
            if ra and 'A' not in seen: seen['A'] = now
            if rb and 'B' not in seen: seen['B'] = now
            await asyncio.sleep(0.01)
        diff = abs(seen.get('A', 9999) - seen.get('B', 0))
        rec('แตะวาง → เห็นเงาตัวละครทันทีบนจอที่แตะ', ghost >= 1, f'ghosts={ghost}')
        rec('ตัวละครที่วางขึ้นบนสองจอห่างกันไม่เกิน 150 ms', len(seen) == 2 and diff <= 150, f"จอที่วาง {seen.get('B',-1):.0f} ms · อีกจอ {seen.get('A',-1):.0f} ms หลังแตะ (ต่างกัน {diff:.0f} ms)")
        st = await both("JSON.stringify({desync:RK.Battle.net.desync, rs:RK.Battle.net.resyncs})")
        rec('ไม่มีข้อมูลเพี้ยน/ไม่ต้องซิงค์ซ้ำ', all(not json.loads(x)['desync'] and json.loads(x)['rs'] == 0 for x in st), st)
        await A.screenshot(path='/tmp/sync_A.png'); await B.screenshot(path='/tmp/sync_B.png')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
