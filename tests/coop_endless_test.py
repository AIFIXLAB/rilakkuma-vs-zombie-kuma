"""Online CO-OP ENDLESS: 10-row board, infinite waves, reward pot grows each cleared wave, both players get the pot.
Two windows (local transport), bots on both sides, players with DIFFERENT unlocked towns (pool must not depend on save).
Checks: default room mode, 10 rows, waves keep coming past 'normal' length, identical state on both devices,
pot == sum of per-wave rewards, guest presses 'จบเกม + รับรางวัล' → both devices end on the same turn and both saves get
the same pot, team best record, solo same-device version + pre-battle reward preview render."""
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
        for pg, town, name in ((A, 4, 'Host'), (B, 7, 'Guest')):
            await pg.goto(URL); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg.add_script_tag(path='/home/claude/tests/harness.js')
            await pg.evaluate(f"RK.Engine.manualStepping = true; TB.setup({town}); RK.Save.data.profile.name='{name}'")
        both = lambda js: asyncio.gather(A.evaluate(js), B.evaluate(js))
        async def run(sec, bots=True):
            for i in range(int(sec * 10)):
                if bots and i % 5 == 0:
                    await A.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.bearTick(RK.Battle,0); RK.UI.mute=false")
                    await B.evaluate("RK.UI.mute=true; RK.Battle.state==='play' && RK.AI.bearTick(RK.Battle,1); RK.UI.mute=false")
                await A.evaluate('RK.Engine.step(0.1)'); await B.evaluate('RK.Engine.step(0.1)')
        rec('ห้องออนไลน์ตั้งค่าเริ่มต้นเป็น CO-OP ไม่รู้จบ', await A.evaluate("RK.Online.cfg.mode") == 'coopEndless')
        await A.evaluate("RK.Engine.setScene(RK.Scenes.online,{view:'create'}); RK.Engine.render()")
        await A.screenshot(path='/tmp/ce_create.png')
        await A.evaluate("RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom)"); await A.wait_for_timeout(200)
        code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin()")
        await B.wait_for_timeout(500); await both('RK.Engine.render()')
        await A.screenshot(path='/tmp/ce_room.png')
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(400)
        st = await both("JSON.stringify({b:RK.Engine.scene===RK.Battle, rows:RK.Battle.grid.rows, ce:RK.Battle.coopEndless, pid:RK.Battle.localPid, players:RK.Battle.players.length})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('เข้าเกม CO-OP ไม่รู้จบทั้งสองเครื่อง สนาม 10 แถว 2 ผู้เล่น', a['b'] and b['b'] and a['rows'] == 10 and a['ce'] and b['ce'] and a['pid'] == 0 and b['pid'] == 1 and a['players'] == 2, st)
        # play ~4.5 game minutes with bots, stronger teams so it lasts
        await both("RK.Battle.players.forEach(p=>p.cards.forEach(c=>{c.atk*=2.5; c.hp*=2;})); 1")
        for _ in range(27):
            await run(10)
            if await A.evaluate('!!RK.Battle.result'): break
        st = await both("JSON.stringify({wave:RK.Battle.waveIdx+1, cleared:RK.Battle.potWaves, pot:RK.Battle.pot, kills:RK.Battle.stats.killed, desync:RK.Battle.net.desync, over:!!RK.Battle.result})")
        a, b = json.loads(st[0]), json.loads(st[1])
        exp_pot = json.loads(await A.evaluate(f"JSON.stringify((()=>{{const o={{}}; for(let i=1;i<={a['cleared']};i++){{const g=RK.Data.coopEndlessWaveReward(i); for(const k in g) o[k]=(o[k]||0)+g[k];}} return o;}})())"))
        rec('เวฟมาเรื่อย ๆ (เกินจำนวนเวฟด่านปกติ)', a['wave'] >= 6, f"ถึงเวฟ {a['wave']} ผ่าน {a['cleared']} เวฟ กำจัด {a['kills']}")
        rec('รางวัลสะสมตรงสูตร (รวมรางวัลทุกเวฟที่ผ่าน) และเท่ากันสองเครื่อง', a['pot'] == b['pot'] == exp_pot and a['cleared'] == b['cleared'], a['pot'])
        rec('สองเครื่องสถานะตรงกัน (ทั้งที่ปลดล็อกเมืองไม่เท่ากัน)', not a['desync'] and not b['desync'] and a['kills'] == b['kills'], f"kills {a['kills']}/{b['kills']}")
        await A.screenshot(path='/tmp/ce_play.png')
        if not a['over']:
            w0 = json.loads((await both("JSON.stringify({g:RK.Save.data.cur.gold, gem:RK.Save.data.cur.gems, c:RK.Save.data.mats.cookie||0})")) [1])
            # guest opens the online menu → "จบเกม + รับรางวัล" → confirm
            await B.evaluate("RK.UI.closeModal(); RK.UI.popupQueue=[]; 1")
            await B.evaluate("RK.Battle.openPause(); RK.Engine.render(); const b=RK.UI.modal._btns.find(b=>b.label==='จบเกม + รับรางวัล'); RK.Engine.tap(b.x+5,b.y+5); RK.Engine.render(); const c=RK.UI.modal._btns.find(b=>b.label==='ตกลง'); RK.Engine.tap(c.x+5,c.y+5)")
            await run(1.0, bots=False)
            st = await both("JSON.stringify({over:!!RK.Battle.result, ce:RK.Battle.result&&RK.Battle.result.coopEndless, cash:RK.Battle.result&&RK.Battle.result.cashedOut, t:RK.Battle.t.toFixed(3), got:RK.Battle.result&&RK.Battle.result.got.map(g=>g.key+':'+g.qty).sort().join(), best:(RK.Save.data.coopEndless||{}).best})")
            a, b = json.loads(st[0]), json.loads(st[1])
            rec('เพื่อนกด "จบเกม + รับรางวัล" → ทั้งสองเครื่องจบในจังหวะเดียวกัน', a['over'] and b['over'] and a['cash'] and b['cash'] and a['t'] == b['t'], f"t={a['t']}/{b['t']}")
            rec('ทั้งสองคนได้รางวัลก้อนเดียวกันเข้าเซฟตัวเอง', a['got'] == b['got'] and 'gold' in a['got'], a['got'][:160])
            w1 = json.loads((await both("JSON.stringify({g:RK.Save.data.cur.gold, gem:RK.Save.data.cur.gems, c:RK.Save.data.mats.cookie||0})"))[1])
            rec('เซฟของเพื่อนได้ของจริง', w1['g'] > w0['g'] and w1['c'] > w0['c'], f"ทอง {w0['g']}→{w1['g']}, คุกกี้ {w0['c']}→{w1['c']}")
            rec('บันทึกสถิติทีม (เวฟสูงสุด)', a['best'] >= 5 and b['best'] == a['best'], a['best'])
            await both('RK.Engine.render()'); await A.screenshot(path='/tmp/ce_result.png')
        # local same-device version + pre-battle preview
        await A.evaluate("RK.Net.close(); RK.Engine.setScene(RK.Scenes.modes,{tab:1}); RK.Engine.render(); RK.Engine.tap(1190+220, 862+35)")
        rec('แท็บ CO-OP มีปุ่ม CO-OP ไม่รู้จบ (เครื่องเดียว) → หน้าเตรียมเล่นโชว์รางวัลต่อเวฟ', await A.evaluate("RK.Engine.scene===RK.Scenes.pre && RK.Scenes.pre.args.stageId==='CO-ENDLESS'"))
        await A.evaluate("RK.Engine.render()"); await A.screenshot(path='/tmp/ce_pre.png')
        await A.evaluate("RK.Engine.setScene(RK.Battle,{stageId:'CO-ENDLESS',deck:RK.Save.deck.slice()}); RK.Battle.state='play'; 1")
        st = json.loads(await A.evaluate("JSON.stringify({p:RK.Battle.players.length, rows:RK.Battle.grid.rows, ce:RK.Battle.coopEndless, bars:RK.Battle.bars.length})"))
        rec('เล่นแบบ 2 คนเครื่องเดียวได้ (แถบการ์ด P1/P2)', st == {'p': 2, 'rows': 10, 'ce': True, 'bars': 2}, st)
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
