"""Online play test: two separate browser windows (host + guest) talk through the 'local' transport
(BroadcastChannel, URL ?net=local) — the same message flow as over the internet, minus the WebRTC hop.
Checks: room code create/join via the on-screen keypad, room lobby, CO-OP match in lockstep (both windows must end
in the identical state), VS match with host = zombie side, desync detector, disconnect handling, wrong code."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html?net=local'
R = []
def rec(name, ok, d=''):
    R.append(bool(ok)); print('PASS' if ok else 'FAIL', name, '—', d, flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941})
        A = await ctx.new_page(); B = await ctx.new_page(); errs = []
        for pg in (A, B): pg.on('pageerror', lambda e: errs.append(str(e)))
        for pg, town, name in ((A, 3, 'Host'), (B, 5, 'Guest')):
            await pg.goto(URL); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.add_script_tag(path='/home/claude/tests/harness.js')
            await pg.evaluate(f"RK.Engine.manualStepping = true; TB.setup({town}); RK.Save.data.profile.name='{name}'")
        tap = lambda pg, x, y: pg.evaluate(f'RK.Engine.tap({x},{y})')
        async def both(js): return [await A.evaluate(js), await B.evaluate(js)]
        async def run(sec, each=None):
            for _ in range(int(sec * 10)):
                if each: await each()
                await A.evaluate('RK.Engine.step(0.1)'); await B.evaluate('RK.Engine.step(0.1)')

        # ---- create room (host) ----
        await A.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'create'})")
        await tap(A, 1200, 745)
        await A.wait_for_timeout(200)
        code = await A.evaluate('RK.Net.code')
        rec('สร้างห้อง → ได้รหัสสุ่ม 6 หลัก', code and len(code) == 6 and await A.evaluate('RK.Engine.scene===RK.Scenes.onlineRoom && RK.Net.state==="hosting"'), code)
        # ---- wrong code ----
        await B.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'join'})")
        await B.evaluate("RK.Scenes.online.code='000001'; RK.Scenes.online.tryJoin()")
        await B.wait_for_timeout(4500)
        rec('รหัสผิด → แจ้ง "ไม่พบห้อง"', 'ไม่พบห้อง' in (await B.evaluate('RK.Online.error') or ''), await B.evaluate('RK.Online.error'))
        # ---- join via keypad ----
        await B.evaluate("RK.Scenes.online.code=''; RK.Online.error=null")
        keypos = {str(d): (900 + ((d - 1) % 3) * 210 + 95, 340 + ((d - 1) // 3) * 112 + 48) for d in range(1, 10)}; keypos['0'] = (900 + 210 + 95, 340 + 3 * 112 + 48)
        for ch in code: await tap(B, *keypos[ch])
        rec('พิมพ์รหัสด้วยแป้นตัวเลขบนจอ', await B.evaluate('RK.Scenes.online.code') == code)
        await tap(B, 900 + 420 + 95, 340 + 3 * 112 + 48)
        await B.wait_for_timeout(400); await A.wait_for_timeout(200)
        st = await both('JSON.stringify({scene: RK.Engine.scene===RK.Scenes.onlineRoom, net: RK.Net.state, partner: RK.Online.partner && RK.Online.partner.name})')
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('เพื่อนเข้าห้อง: ทั้งสองเครื่องอยู่ในห้องเดียวกัน เห็นชื่อกัน', a['scene'] and b['scene'] and a['partner'] == 'Guest' and b['partner'] == 'Host' and a['net'] == b['net'] == 'connected', st)
        # host changes stage → guest sees it
        await A.evaluate("RK.Online.setCfg({mode:'coop', stageId:'CO-1'})"); await B.wait_for_timeout(150)
        rec('เจ้าของห้องเลือกด่าน → เพื่อนเห็นตาม', await B.evaluate('RK.Online.cfg.stageId') == 'CO-1')
        await both('RK.Engine.render()')
        await A.screenshot(path='/tmp/on_room_host.png'); await B.screenshot(path='/tmp/on_room_guest.png')

        # ---- CO-OP match ----
        await tap(A, 1110, 825)   # เริ่มเกม
        await B.wait_for_timeout(300)
        st = await both("JSON.stringify({b: RK.Engine.scene===RK.Battle, pid: RK.Battle.localPid, mode: RK.Battle.mode, c1: RK.Battle.players[1].cards.map(c=>c.id+':'+c.atk).join(), lv0: RK.Battle.players[0].cards[1].level, lv1: RK.Battle.players[1].cards[1].level, own: RK.Battle.players[RK.Battle.localPid].cards[1].level === RK.Prog.stats(RK.Battle.players[RK.Battle.localPid].cards[1].id).level, bars: RK.Battle.bars.length})")
        a, b = json.loads(st[0]), json.loads(st[1])
        guestLv = await B.evaluate("RK.Prog.stats(RK.Save.deck[1]).atk")
        rec('กดเริ่ม → ทั้งสองเครื่องเข้าด่าน CO-OP พร้อมกัน (P1/P2)', a['b'] and b['b'] and a['pid'] == 0 and b['pid'] == 1 and a['mode'] == 'coop', st)
        rec('แต่ละคนใช้ทีม/เลเวลของตัวเอง (P1 Lv ต่างจาก P2, ตรงกันทั้งสองเครื่อง)', a['c1'] == b['c1'] and a['bars'] == b['bars'] == 1 and a['own'] and b['own'] and a['lv0'] != a['lv1'] and a['lv1'] == b['lv1'], f"P1 Lv{a['lv0']} / P2 Lv{a['lv1']}")
        # P2 places a card with real taps on the guest window
        await run(2.6)
        await B.evaluate("RK.Battle.donuts = Math.max(RK.Battle.donuts, 0)")
        placed = await B.evaluate("""(()=>{const b=RK.Battle, bar=b.bars[0], items=RK.BattleView.slotItems(b,bar); const i=items.findIndex(it=>it.kind==='card'&&it.c.isFactory); const r=bar.slots[i];
            RK.Engine.tap(r.x+r.w/2, r.y+60); const p=b.grid.cellCenter(7,0); RK.Engine.tap(p.x,p.y); return b.net.pending.length})()""")
        await run(0.6)
        st = await both("JSON.stringify(RK.Battle.units.map(u=>u.id+'@'+u.row+','+u.col+'/'+u.owner))")
        rec('P2 แตะการ์ด+ช่องบนเครื่องตัวเอง → ตัวละครโผล่ทั้งสองเครื่องตำแหน่งเดียวกัน', placed == 1 and st[0] == st[1] and 'FACTORY@7,0/1' in st[0], st[0])
        bot = lambda: asyncio.gather(A.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.bearTick(RK.Battle,0); RK.UI.mute=false"), B.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.bearTick(RK.Battle,1); RK.UI.mute=false"))
        cnt = [0]
        async def each():
            cnt[0] += 1
            if cnt[0] % 5 == 0: await bot()
        await run(40, each)
        mid = await both("JSON.stringify({turn: RK.Battle.net.turn, desync: RK.Battle.net.desync})")
        await A.screenshot(path='/tmp/on_coop_A.png'); await B.screenshot(path='/tmp/on_coop_B.png')
        for _ in range(60):
            await run(10, each)
            if await A.evaluate('!!RK.Battle.result') and await B.evaluate('!!RK.Battle.result'): break
        st = await both("JSON.stringify({win: RK.Battle.result && RK.Battle.result.win, t: +RK.Battle.t.toFixed(3), killed: RK.Battle.stats.killed, donuts: RK.Battle.donuts, base: Math.round(RK.Battle.baseHp), units: RK.Battle.units.length, desync: RK.Battle.net.desync, rng: RK.RNG._s})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('CO-OP จบ: สองเครื่องได้ผลเหมือนกันทุกค่า (lockstep ไม่หลุด)', a == b and a['win'] is not None and not a['desync'], st[0])
        rec('CO-OP: ชนะด่าน CO-1 (บอท 2 คนคนละเครื่อง)', a['win'] is True, f"เวลา {a['t']} วิ, กำจัด {a['killed']}")
        rw = await both("JSON.stringify(RK.Battle.result.got||[])")
        rec('ต่างคนต่างได้รางวัลเข้าเซฟตัวเอง', rw[0] != '[]' and rw[1] != '[]', rw[0][:100])
        await A.screenshot(path='/tmp/on_coop_result.png')
        # ---- back to room → VS with host as zombie side ----
        await A.evaluate("RK.Battle.net.backToRoom()"); await A.wait_for_timeout(100)
        rec('ปุ่มเริ่มปิดอยู่จนกว่าเพื่อนกลับเข้าห้อง', not await A.evaluate('RK.Online.canStart()'))
        await B.evaluate("RK.Battle.net.backToRoom()"); await B.wait_for_timeout(300)
        rec('เพื่อนกลับห้อง → เริ่มรอบใหม่ได้', await A.evaluate('RK.Online.canStart()'))
        await A.evaluate("RK.Save.data.zombies.owned = Object.assign({}, RK.Save.data.zombies.owned, {ZOM_HEAVY:1, RZ_ROCK:1, ZOM_FAST:1})")
        await A.evaluate("RK.Online.setCfg({mode:'vs', hostSide:'zombie'})"); await B.wait_for_timeout(200)
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(300)
        st = await both("JSON.stringify({b: RK.Engine.scene===RK.Battle, mode: RK.Battle.mode, side: RK.Battle.net.side, bear: RK.Battle.vs.bearCtl, zombie: RK.Battle.vs.zombieCtl, zc: RK.Battle.vs.zcards.join()})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('VS ออนไลน์: เจ้าของห้อง = ซอมบี้, เพื่อน = หมี, การ์ดซอมบี้มาจากเจ้าของห้อง', a['side'] == 'zombie' and b['side'] == 'bear' and a['zombie'] == 'human' and a['bear'] == 'net' and b['bear'] == 'human' and a['zc'] == b['zc'] and 'ZOM_HEAVY' in a['zc'], st)
        # zombie player deploys with real taps on the host window
        await run(2.6)
        dep = await A.evaluate("""(()=>{const b=RK.Battle, bar=b.bars.find(x=>x.kind==='zombie'); RK.Engine.tap(bar.slots[0].x+20, bar.slots[0].y+60); const p=b.grid.cellCenter(2,6); RK.Engine.tap(RK.Engine.W-p.x,p.y); return b.net.pending.length})()""")
        await run(0.6)
        st = await both("JSON.stringify(RK.Battle.zombies.map(z=>z.id+'@'+z.row))")
        rec('ฝั่งซอมบี้ปล่อยซอมบี้จากเครื่องตัวเอง → อีกเครื่องเห็นตัวเดียวกัน', dep == 1 and st[0] == st[1] and '@2' in st[0], st[0])
        # bear player may not deploy zombies (rejected), zombie player may not place bears
        rej = await A.evaluate("(()=>{const b=RK.Battle; return b.place(b.players[0].cards[1],1,1,0)})()")
        rec('สิทธิ์ถูกต้อง: ฝั่งซอมบี้วางตัวหมีไม่ได้', rej is None)
        async def each_vs():
            cnt[0] += 1
            if cnt[0] % 5 == 0:
                await A.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.zombieCpu(RK.Battle); RK.UI.mute=false")
                await B.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.bearTick(RK.Battle,0,true); RK.UI.mute=false")
        for _ in range(40):
            await run(10, each_vs)
            if await A.evaluate('!!RK.Battle.result') and await B.evaluate('!!RK.Battle.result'): break
        st = await both("JSON.stringify({w: RK.Battle.result && RK.Battle.result.winner, t: +RK.Battle.t.toFixed(3), base: Math.round(RK.Battle.baseHp), zb: Math.round(RK.Battle.vs.zBase), desync: RK.Battle.net.desync, rng: RK.RNG._s})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('VS ออนไลน์จบ: ผลตรงกันทั้งสองเครื่อง', a == b and a['w'] in ('bear', 'zombie', 'draw') and not a['desync'], st[0])
        wins = await both("RK.Battle.result.win")
        rec('ผลแพ้ชนะกลับด้านกันถูกต้อง (หรือเสมอ)', a['w'] == 'draw' or wins[0] != wins[1], f'winner={a["w"]} host win={wins[0]} guest win={wins[1]}')
        await A.screenshot(path='/tmp/on_vs_A.png')
        # ---- desync detector ----
        await A.evaluate("RK.Battle.net.backToRoom()"); await B.evaluate("RK.Battle.net.backToRoom()"); await B.wait_for_timeout(300)
        await A.evaluate("RK.Online.setCfg({mode:'coop', stageId:'CO-1'}); RK.Online.start()"); await B.wait_for_timeout(300)
        await run(3.5)
        await B.evaluate("RK.Battle.donuts += 7")   # simulate a divergence on one device
        await run(8)
        ds = await both("JSON.stringify([RK.Battle.net.resyncs, RK.Battle.net.desync])")
        rs = [json.loads(x) for x in ds]
        rec('ตรวจจับข้อมูลไม่ตรงกันได้ → ซิงค์ใหม่อัตโนมัติ (v1.3.2)', rs[0][0] >= 1 and rs[1][0] >= 1, ds)
        # ---- disconnect ----
        await B.evaluate("RK.Net.close()"); await A.wait_for_timeout(300); await A.evaluate('RK.Engine.render()')
        rec('อีกฝ่ายหลุด/ปิดเกม → แจ้ง "การเชื่อมต่อขาด" และกลับเมนูได้', await A.evaluate("!!RK.UI.modal && RK.UI.modal.title==='การเชื่อมต่อขาด'"))
        await A.evaluate("(()=>{RK.Engine.render(); const b=RK.UI.modal._btns[0]; RK.Engine.tap(b.x+5,b.y+5)})()")
        rec('กดกลับ → หน้าออนไลน์ ปิดการเชื่อมต่อ', await A.evaluate("RK.Engine.scene===RK.Scenes.online && RK.Net.state==='idle'"))
        # ---- shared link ?room= ----
        await B.goto(f'http://localhost:{PORT}/index.html?net=local&room=123456'); await B.wait_for_function('window.RK_READY===true', timeout=60000)
        await B.evaluate("RK.Engine.setScene(RK.Scenes.lobby)"); await B.wait_for_timeout(100)
        rec('ลิงก์แชร์ ?room=123456 → เปิดหน้าเข้าห้องพร้อมรหัส', await B.evaluate("RK.Engine.scene===RK.Scenes.online && RK.Scenes.online.code==='123456'"))
        rec('ไม่มี JS error ทั้งสองเครื่อง', not errs, errs[:3])
        await br.close()
        print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
