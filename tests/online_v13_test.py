"""v1.3.1 online fixes, real-time loop (like a real device):
1. only the host changes ×1/×2 and it changes on both devices; guest's button is locked
2. shared field: the guest sells / rotates a unit the HOST placed → gone on both devices
3. the card bar shows the whole team (not 5-6 cards)
4. network cut for 25 s mid-game → both sides go 'reconnecting', link comes back → automatic reconnect,
   missed turns are re-sent, the game continues in the same state, reward pot intact
5. cut for longer than the reconnect window → co-op endless ends WITH the pot granted; "กลับห้องเดิม" re-joins the room
6. page closed mid-game → the saved pot is granted on the next lobby visit"""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html?net=local'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
CUT = """(()=>{ const N=RK.Net; window._s1=N._send1; window._om=N.bc.onmessage; N._send1=()=>{}; N.bc.onmessage=()=>{}; return 1 })()"""
HEAL = """(()=>{ const N=RK.Net; N._send1=window._s1; if (N.bc) N.bc.onmessage=window._om; return 1 })()"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941})
        A = await ctx.new_page(); B = await ctx.new_page(); errs = []
        for pg in (A, B): pg.on('pageerror', lambda e: errs.append(str(e)))
        for pg, town, name in ((A, 6, 'Host'), (B, 6, 'Guest')):
            await pg.goto(URL); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.add_script_tag(path='/home/claude/tests/harness.js')
            await pg.evaluate(f"TB.setup({town}); RK.Save.data.profile.name='{name}'; RK.Save.save('t'); RK.Engine.manualStepping=false")
        both = lambda js: asyncio.gather(A.evaluate(js), B.evaluate(js))
        bots_on = """(()=>{ window._bot=setInterval(()=>{ const b=RK.Battle; if(RK.Engine.scene===b && b.state==='play' && b.net){ RK.UI.mute=true; RK.AI.bearTick(b, b.localPid); RK.UI.mute=false; } }, 500); return 1})()"""
        await A.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'create'}); RK.Online.setCfg({mode:'coopEndless'}); RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom)")
        await A.wait_for_timeout(300); code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin()")
        await B.wait_for_timeout(1000)
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(800)
        await both("RK.Battle.players.forEach(p=>p.cards.forEach(c=>{c.atk*=3; c.hp*=2;})); 1")
        # ---- 3. full team in the bar ----
        bar = json.loads((await both("JSON.stringify({cards:RK.Battle.players[RK.Battle.localPid].cards.length, items:RK.BattleView.slotItems(RK.Battle,RK.Battle.bars[0]).filter(i=>i.kind==='card').length, team:RK.Save.deck.length})"))[1])
        rec('แถบการ์ดแสดงครบทั้งทีม (เครื่องผลิต + สมาชิกทุกตัว)', bar['items'] == bar['cards'] and bar['cards'] >= 9, bar)
        await B.screenshot(path='/tmp/v131_bar.png')
        # ---- 1. speed ----
        await B.evaluate("(()=>{const b=RK.Battle, sp={x:1440,y:14,w:100,h:86}; RK.Engine.tap(sp.x+50, sp.y+40); return 1})()")
        await B.wait_for_timeout(600)
        s1 = await both("RK.Battle.speed")
        await A.evaluate("RK.Engine.tap(1490, 57)")
        await A.wait_for_timeout(900)
        s2 = await both("RK.Battle.speed")
        rec('เพื่อนกดความเร็วไม่ได้ / เจ้าของห้องกด ×2 → เปลี่ยนทั้งสองเครื่อง', s1 == [1, 1] and s2 == [2, 2], f'เพื่อนกด: {s1} · เจ้าของกด: {s2}')
        await A.evaluate(bots_on); await B.evaluate(bots_on)
        await A.wait_for_timeout(5000)
        # ---- 2. guest sells a unit the host placed ----
        uid = await A.evaluate("(()=>{const u=RK.Battle.units.find(u=>u.owner===0 && !u.isFactory && !u.dying); return u ? u.uid : null})()")
        if uid is None:
            uid = await A.evaluate("(()=>{const u=RK.Battle.units.find(u=>u.owner===0 && !u.dying); return u ? u.uid : null})()")
        await B.evaluate(f"""(()=>{{const b=RK.Battle, u=b.units.find(u=>u.uid==={uid}); const p=b.grid.cellCenter(u.row,u.col); RK.Engine.tap(p.x,p.y); const s=b.popup.btns.find(o=>o.label.startsWith('ขาย')); RK.Engine.tap(s.r.x+5,s.r.y+5); return 1}})()""")
        await A.wait_for_timeout(900)
        gone = await both(f"!RK.Battle.units.some(u=>u.uid==={uid} && !u.dying)")
        rec('เพื่อนขายตัวละครที่เจ้าของห้องวางได้ → หายทั้งสองเครื่อง', gone == [True, True], f'uid {uid}: {gone}')
        await A.wait_for_timeout(15000)
        # ---- 4. network cut 25 s, then back ----
        before = json.loads(await A.evaluate("JSON.stringify({turn:RK.Battle.net.turn, pot:RK.Battle.potWaves})"))
        await both(CUT)
        await A.wait_for_timeout(25000)
        st = await both("JSON.stringify({net:RK.Net.state, scene:RK.Engine.scene===RK.Battle, res:!!RK.Battle.result, lost:!!(RK.UI.modal&&RK.UI.modal.title==='การเชื่อมต่อขาด')})")
        await A.evaluate("RK.Engine.render()"); await A.screenshot(path='/tmp/v131_reconnecting.png')
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('ตัดเน็ต 25 วิ → ทั้งสองฝั่ง "กำลังเชื่อมต่อใหม่" ไม่ตัดจบเกม', a['net'] == 'reconnecting' and b['net'] == 'reconnecting' and a['scene'] and not a['res'] and not a['lost'], st)
        await both(HEAL)
        await A.wait_for_timeout(6000)
        st = await both("JSON.stringify({net:RK.Net.state, turn:RK.Battle.net.turn, wait:+(RK.Battle.netWait||0).toFixed(1), pot:RK.Battle.potWaves, desync:RK.Battle.net.desync})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('เน็ตกลับมา → ต่อใหม่อัตโนมัติ เล่นต่อจากเดิม (ไม่เริ่มใหม่, รางวัลสะสมยังอยู่)', a['net'] == b['net'] == 'connected' and a['turn'] > before['turn'] + 20 and abs(a['turn'] - b['turn']) <= 6 and a['pot'] >= before['pot'] and a['wait'] < 1, f"ก่อนตัด turn {before['turn']} เวฟ {before['pot']} → ตอนนี้ {a['turn']}/{b['turn']} เวฟ {a['pot']}")
        await A.wait_for_timeout(8000)
        # exact state compare at the same turn
        await both("RK.Engine.manualStepping=true; clearInterval(window._bot); 1"); await A.wait_for_timeout(400)
        for _ in range(60):
            ta, tb = await A.evaluate('RK.Battle.net.turn'), await B.evaluate('RK.Battle.net.turn')
            if ta == tb: break
            await (A if ta < tb else B).evaluate('RK.Engine.step(1/60)')
        for pg in (A, B):
            while await pg.evaluate('RK.Battle.net.step % 6') != 0: await pg.evaluate('RK.Engine.step(1/60)')
        h = await both('[RK.Battle.net.turn, RK.Battle.net.hash(), RK.Battle.net.desync, RK.Battle.potWaves]')
        rec('หลังต่อใหม่ สองเครื่องสถานะเกมตรงกันเป๊ะ', h[0][:2] == h[1][:2] and not h[0][2] and not h[1][2], h)
        pot_saved = json.loads(await B.evaluate("JSON.stringify(RK.Save.data.pendingPot||null)"))
        rec('รางวัลสะสมถูกบันทึกลงเซฟทุกเวฟ', pot_saved and pot_saved['waves'] == h[1][3] and pot_saved['reward'].get('gold', 0) > 0, pot_saved and pot_saved['reward'])
        await both("RK.Engine.manualStepping=false; RK.Engine._last=performance.now(); 1")
        # ---- 5. cut longer than the reconnect window ----
        g0 = await B.evaluate("RK.Save.data.cur.gold")
        await both("RK.Net.RECONNECT_MS=6000; 1"); await both(CUT)
        await A.wait_for_timeout(30000)
        st = await both("JSON.stringify({res:!!RK.Battle.result, ce:RK.Battle.result&&RK.Battle.result.coopEndless, got:RK.Battle.result&&RK.Battle.result.got.length, pending:!!RK.Save.data.pendingPot, net:RK.Net.state})")
        a, b = json.loads(st[0]), json.loads(st[1])
        g1 = await B.evaluate("RK.Save.data.cur.gold")
        await B.evaluate("RK.Engine.render()"); await B.screenshot(path='/tmp/v131_gaveup.png')
        rec('หลุดเกินเวลาต่อใหม่ → เกมจบ แต่ได้รางวัลที่สะสมครบ (ไม่หาย)', a['res'] and b['res'] and a['got'] > 0 and b['got'] > 0 and g1 > g0 and not b['pending'], f"{st} ทองเพื่อน {g0}→{g1}")
        await both(HEAL); await both("RK.Net.RECONNECT_MS=120000; 1")
        await A.evaluate("RK.Battle.net.backToRoom(); 1"); await B.evaluate("RK.Battle.net.backToRoom(); 1")
        await B.wait_for_timeout(3000)
        st = await both("JSON.stringify({room:RK.Engine.scene===RK.Scenes.onlineRoom, net:RK.Net.state, partner:RK.Online.partner&&RK.Online.partner.name})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('กด "กลับห้อง" → กลับเข้าห้องเดิม เชื่อมกันอีกครั้ง', a['room'] and b['room'] and a['net'] == b['net'] == 'connected' and a['partner'] == 'Guest', st)
        # ---- 6. page closed mid-game ----
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(600)
        await A.evaluate(bots_on); await B.evaluate(bots_on)
        await both("RK.Battle.players.forEach(p=>p.cards.forEach(c=>{c.atk*=3; c.hp*=2;})); 1")
        for _ in range(40):
            await A.wait_for_timeout(1500)
            if await B.evaluate("RK.Battle.potWaves") >= 2: break
        pw = await B.evaluate("RK.Battle.potWaves"); g0 = await B.evaluate("RK.Save.data.cur.gold")
        await B.reload(); await B.wait_for_function('window.RK_READY===true', timeout=60000)
        await B.evaluate("RK.Engine.setScene(RK.Scenes.lobby)"); await B.wait_for_timeout(800)
        g1 = await B.evaluate("RK.Save.data.cur.gold"); title = await B.evaluate("RK.UI.modal && RK.UI.modal.title")
        await B.evaluate("RK.Engine.render()"); await B.screenshot(path='/tmp/v131_pending.png')
        rec('ปิดเว็บกลางเกม → เปิดใหม่ได้รางวัลที่สะสมไว้คืน', pw >= 1 and g1 > g0 and not await B.evaluate("!!RK.Save.data.pendingPot"), f'ผ่าน {pw} เวฟ ทอง {g0}→{g1} · "{title}"')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
