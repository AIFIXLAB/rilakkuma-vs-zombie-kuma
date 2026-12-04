"""Speed ×3 + AUTO team skill (v1.4.5): real HUD taps cycle ×1→×2→×3→×1 and the game really runs 3× faster; the AUTO
button opens a picker (smart / strike / freeze / heal / off), the choice is saved, and the skill fires by itself only
when it is useful; online the host's ×3 and the guest's auto skill reach both devices identically."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941})
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.add_script_tag(path='/home/claude/tests/harness.js')
        await pg.evaluate("TB.setup(4); RK.Engine.manualStepping=true; RK.Save.data.settings.battleSpeed=1; RK.Engine.setScene(RK.Battle,{stageId:'T2-S5', deck:RK.Save.deck.slice(), deck2:RK.Save.deck.slice()}); RK.Battle.state='play'; RK.Engine.step(1/60); RK.Engine.render(); 1")
        seq = []
        for _ in range(4):
            await pg.evaluate("RK.Engine.tap(1490, 57); RK.Engine.render(); 1"); seq.append(await pg.evaluate("RK.Battle.speed"))
        rec('ปุ่มความเร็ววน ×1 → ×2 → ×3 → ×1 (จำค่าไว้)', seq == [2, 3, 1, 2], seq)
        await pg.evaluate("RK.Engine.tap(1490, 57); 1")   # → ×3
        rate = await pg.evaluate("(()=>{ const B=RK.Battle, t0=B.t; for(let i=0;i<60;i++) RK.Engine.step(1/60); return +(B.t-t0).toFixed(2) })()")
        rec('×3 เดินเกมเร็ว 3 เท่าจริง (1 วินาทีจริง = 3 วินาทีในเกม)', abs(rate - 3) < 0.05, f'{rate} วิในเกม / 1 วิ · บันทึก {await pg.evaluate("RK.Save.data.settings.battleSpeed")}')
        await pg.screenshot(path='/tmp/sa_hud.png')
        # AUTO picker
        await pg.evaluate("RK.Engine.tap(1196, 60); RK.Engine.render(); 1"); await pg.wait_for_timeout(100)
        op = await pg.evaluate("!!RK.Battle.autoPick && RK.Battle.autoPick.opts.map(o=>o.key).join(',')")
        await pg.screenshot(path='/tmp/sa_pick.png')
        await pg.evaluate("(()=>{ const o=RK.Battle.autoPick.opts.find(o=>o.key==='STRIKE'); RK.Engine.tap(o.r.x+20,o.r.y+20); return 1 })()")
        rec('แตะปุ่ม AUTO → เลือกสกิล (อัตโนมัติ/ถล่ม/หยุดเวลา/ฟื้นพลัง/ปิด) → จำค่าไว้', op == 'SMART,STRIKE,FREEZE,HEAL,OFF' and await pg.evaluate("RK.Save.data.settings.autoSkill") == 'STRIKE', op)
        # not useful → waits; useful → fires by itself
        res = await pg.evaluate("""(()=>{ const B=RK.Battle; B.speed=1; B.zombies.length=0; B.queue=[]; const UW=B.updateWaves; B.updateWaves=()=>{}; B.skill.gauge=1.2;
          B.spawnZombie('ZOM_NORMAL', 1, {x: 8}); for(let i=0;i<120;i++) RK.Engine.step(1/60);
          const waited = B.skill.gauge >= 1.2;
          [0,1,2,3].forEach(k=>B.spawnZombie('ZOM_BUCKET', 3, {x: 6 + k*0.4}));
          const hp0 = B.zombies.filter(z=>z.row===3).reduce((a,z)=>a+z.hp+(z.shieldHp||0),0);
          for(let i=0;i<90;i++) RK.Engine.step(1/60);
          const hp1 = B.zombies.filter(z=>z.row===3&&!z.dead).reduce((a,z)=>a+Math.max(0,z.hp)+(z.shieldHp||0),0);
          B.updateWaves=UW; return {waited, used: B.skill.gauge < 1.2, hp0: Math.round(hp0), hp1: Math.round(hp1)} })()""")
        rec('AUTO ถล่ม: ซอมบี้น้อยยังไม่ใช้ · แถวที่ซอมบี้เยอะ → ใช้เองที่แถวนั้น', res['waited'] and res['used'] and res['hp1'] < res['hp0'] - 300, res)
        heal = await pg.evaluate("""(()=>{ const B=RK.Battle; RK.Save.data.settings.autoSkill='SMART'; B.skill.gauge=1.1; B.autoT=0; const UW=B.updateWaves; B.updateWaves=()=>{};
          B.donuts=9999; [[0,1],[1,1],[2,1],[3,1]].forEach(([r,c],k)=>{ const card=B.players[0].cards.filter(x=>!x.isFactory)[k]; if(card){ B.players[0].cd[card.id]=0; B.place(card,r,c,0);} });
          B.units.forEach(u=>u.hp=u.maxHp*0.3); B.zombies.forEach(z=>z.hp=0); B.spawnZombie('ZOM_NORMAL', 0, {x: 9});
          const a0 = B.units.reduce((a,u)=>a+u.hp/u.maxHp,0)/Math.max(1,B.units.length);
          for(let i=0;i<60;i++) RK.Engine.step(1/60); B.updateWaves=UW;
          return {n:B.units.length, before:+a0.toFixed(2), after:+(B.units.reduce((a,u)=>a+u.hp/u.maxHp,0)/Math.max(1,B.units.length)).toFixed(2)} })()""")
        rec('AUTO อัตโนมัติ: ทีมเจ็บหนัก → เลือกฟื้นพลังเอง', heal['n'] >= 3 and heal['after'] > heal['before'] + 0.2, heal)
        await pg.evaluate("RK.Engine.render(); 1"); await pg.screenshot(path='/tmp/sa_auto.png')
        await pg.evaluate("RK.Engine.tap(1196, 60); 1"); await pg.evaluate("(()=>{ const o=RK.Battle.autoPick.opts.find(o=>o.key==='OFF'); RK.Engine.tap(o.r.x+20,o.r.y+20); return 1 })()")
        off = await pg.evaluate("[RK.Save.data.settings.autoSkill, (()=>{ const B=RK.Battle; B.skill.gauge=3; for(let k=0;k<5;k++) B.spawnZombie('ZOM_NORMAL', 2, {x:5}); for(let i=0;i<120;i++) RK.Engine.step(1/60); return B.skill.gauge >= 2.99 })()]")
        rec('ปิดออโต้ → ไม่ใช้สกิลเอง', off[0] is None and off[1], off)
        # online: host ×3 reaches both, guest auto skill goes through lockstep
        await pg.close()
        A = await ctx.new_page(); B = await ctx.new_page()
        for pg2 in (A, B): pg2.on('pageerror', lambda e: errs.append(str(e)))
        for pg2, name in ((A, 'Host'), (B, 'Guest')):
            await pg2.goto(f'http://localhost:{PORT}/index.html?net=local'); await pg2.wait_for_function('window.RK_READY===true', timeout=60000)
            await pg2.add_script_tag(path='/home/claude/tests/harness.js')
            await pg2.evaluate(f"TB.setup(4); RK.Save.data.profile.name='{name}'; RK.Engine.manualStepping=false; 1")
        await B.evaluate("RK.Save.data.settings.autoSkill='FREEZE'; 1"); await A.evaluate("RK.Save.data.settings.autoSkill=null; 1")
        both = lambda js: asyncio.gather(A.evaluate(js), B.evaluate(js))
        await A.evaluate("RK.Online.setCfg({mode:'coopEndless'}); RK.Net.host(); RK.Engine.setScene(RK.Scenes.onlineRoom); 1"); await A.wait_for_timeout(300); code = await A.evaluate('RK.Net.code')
        await B.evaluate(f"RK.Engine.setScene(RK.Scenes.online,{{view:'join'}}); RK.Scenes.online.code='{code}'; RK.Scenes.online.tryJoin(); 1"); await B.wait_for_timeout(1000)
        await A.evaluate("RK.Online.start()"); await B.wait_for_timeout(3500)
        await B.evaluate("RK.Engine.tap(1490, 57); 1"); await A.wait_for_timeout(300)
        g = await both("RK.Battle.speed")
        await A.evaluate("RK.Engine.tap(1490, 57); RK.Engine.tap(1490, 57); 1"); await A.wait_for_timeout(1500)
        sp = await both("RK.Battle.speed")
        rec('ออนไลน์: เพื่อนกดไม่ได้ · เจ้าของห้องปรับ ×3 → สองจอเป็น ×3', g == [1, 1] and sp == [3, 3], f'หลังเพื่อนกด {g} → หลังเจ้าของกด 2 ครั้ง {sp}')
        for _ in range(60):   # wait for the first wave (zombies on the field)
            if await A.evaluate("RK.Battle.zombies.filter(z=>!z.dying).length") >= 3: break
            await A.wait_for_timeout(500)
        await both("RK.Battle.skill.gauge = 3; 1")   # identical local tweak on both: full gauge → FREEZE is worth it
        await A.wait_for_timeout(4000)
        st = await both("JSON.stringify({g:+RK.Battle.skill.gauge.toFixed(3), fr:RK.Battle.zombies.filter(z=>z.status&&z.status.freeze).length, d:RK.Battle.net.desync, t:RK.Battle.net.turn})")
        a, b = json.loads(st[0]), json.loads(st[1])
        rec('ออนไลน์: AUTO ของเพื่อนใช้สกิลผ่านระบบออนไลน์ · ทั้งสองจอตรงกัน ไม่มีข้อมูลเพี้ยน', a['g'] < 2.5 and abs(a['g'] - b['g']) < 0.02 and a['fr'] > 0 and a['fr'] == b['fr'] and not a['d'] and not b['d'], st)
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
