"""Zombie Rush event (v1.4): loading art, lobby banner, event hub (4 tabs), solo infinite run with growing pot + cash out,
event zombies only, 8 rare heroes (each placed and attacking), exchange + event gacha, detail pages, online CO-OP rush."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def tap(pg, x, y):
    await pg.mouse.click(x, y); await pg.wait_for_timeout(120)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941})
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/tmp/zr_loading.png')
        load = await pg.evaluate("(!!RK.Assets.images.BG_CB_LOADING || !!RK.Assets.images.BG_ZR_LOADING) && RK.Engine.scene !== RK.Scenes.title")
        await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        rec('หน้าโหลดดิ้ง (ภาพอีเว้นท์ล่าสุด) แสดงก่อนเข้าเกม', load, '')
        await pg.wait_for_function('window.RK_ALL_LOADED===true', timeout=60000)
        miss = await pg.evaluate("Object.keys(RK.Data.assetFiles).concat(Object.keys(RK.Data.atlas||{})).filter(i=>/^ZR_|MAP_ZR|BG_ZR/.test(i)).filter(i=>!RK.Assets.images[i] && !/MAP_ZR/.test(i))")
        rec('ภาพอีเว้นท์โหลดครบ (ฮีโร่ 8 · ซอมบี้ 15 · ไอเทม · แบนเนอร์)', not miss, miss)
        await pg.add_script_tag(path='/home/claude/tests/harness.js')
        await pg.evaluate("TB.setup(5); RK.Engine.manualStepping=false; RK.Engine.setScene(RK.Scenes.lobby); 1")
        await pg.wait_for_function('window.RK_ALL_LOADED===true', timeout=60000)
        await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/zr_lobby.png')
        await pg.wait_for_function("RK.Scenes.lobbySign()===1", timeout=9000); await pg.wait_for_timeout(100)
        await tap(pg, 395, 330)
        await pg.wait_for_function("RK.Engine.scene === RK.Scenes.zrush", timeout=8000)
        sc = await pg.evaluate("RK.Engine.scene === RK.Scenes.zrush")
        await pg.wait_for_timeout(500)
        gift = await pg.evaluate("[RK.Eco.get('zrTicket'), !!RK.UI.modal]")
        rec('ป้ายอีเว้นท์หน้าเมนู → แตะแล้วเข้าหน้าอีเว้นท์ + ของขวัญเปิดอีเว้นท์', sc and gift[0] == 30, gift)
        await pg.evaluate("RK.UI.closeModal(); 1"); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/zr_hub0.png')
        for i, n in enumerate(['heroes', 'zombies', 'stats']):
            await pg.evaluate(f"RK.Scenes.zrush.tab={i+1}; 1"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/zr_hub{i+1}.png')
        rec('หน้าอีเว้นท์ 4 แท็บแสดงได้', not errs, errs[:2])
        # 8 heroes: data, rarity, event-only, not in normal gacha pool
        h = await pg.evaluate("""(()=>{ const H=RK.Data.zrHeroes; const gen=RK.Gacha.pool(RK.Gacha.banner('HEROES'),'Legend'), zr=RK.Gacha.pool(RK.Gacha.banner('ZR'),'Legend');
          return {n:H.length, leg:H.every(i=>RK.Data.characters[i].rarity==='Legend'), notGeneral:H.every(i=>!gen.includes(i)), inZr:H.every(i=>zr.includes(i))}; })()""")
        rec('ฮีโร่หายาก 8 ตัว (Legend) อยู่เฉพาะตู้อีเว้นท์ ไม่หลุดไปตู้อื่น', h['n'] == 8 and h['leg'] and h['notGeneral'] and h['inZr'], h)
        # exchange: give tickets, exchange Kuromi
        await pg.evaluate("RK.Save.data.cur.zrTicket = 1000; RK.Scenes.zrush.tab=1; 1"); await pg.wait_for_timeout(250)
        await tap(pg, 40 + 402 + 16 + 115, 190 + 268 + 25)   # Kuromi = 2nd card
        await pg.wait_for_timeout(250); await pg.evaluate("RK.UI.modal && RK.UI.modal._btns ? 1 : 0")
        ok = await pg.evaluate("(()=>{ const b=(RK.UI.modal._btns||[]).find(x=>x.label==='ตกลง'||x.label==='ยืนยัน'); if(!b) return 'nobtn:'+JSON.stringify((RK.UI.modal._btns||[]).map(x=>x.label)); b.action&&b.action(); RK.UI.closeModal(); return 1 })()")
        await pg.wait_for_timeout(300)
        ex = await pg.evaluate("[RK.Save.isOwned('ZR_KUROMI'), RK.Eco.get('zrTicket')]")
        rec('แลกฮีโร่ด้วยตั๋ว 300 ใบ (คุโรมิ)', ex[0] and ex[1] == 700, f'{ok} {ex}')
        await pg.evaluate("RK.UI.closeModal(); 1")
        # event gacha 10 pulls
        res = await pg.evaluate("(()=>{ const r=RK.Gacha.pull('ZR',10); return r ? r.map(x=>x.rarity+':'+(x.id||'')) : null })()")
        t2 = await pg.evaluate("RK.Eco.get('zrTicket')")
        legs = [x for x in (res or []) if x.startswith('Legend')]
        rec('ตู้กาชาอีเว้นท์ ใช้ตั๋ว 90 ใบ/10 ครั้ง · Legend = ฮีโร่อีเว้นท์เท่านั้น', res and t2 == 610 and all(':ZR_' in x for x in legs), f'{res} เหลือ {t2}')
        pity = await pg.evaluate("(()=>{ RK.Save.data.gacha.pity.ZR=39; const r=RK.Gacha.pull('ZR',1); return r[0].rarity+':'+r[0].id })()")
        rec('Pity 40 การันตีฮีโร่อีเว้นท์', pity.startswith('Legend:ZR_'), pity)
        await pg.evaluate(f"RK.Engine.setScene(RK.Scenes.gacha,{{tab: RK.Data.gachaBanners.findIndex(b=>b.id==='ZR')}}); 1"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/zr_gacha.png')
        # detail pages of all 8 heroes
        bad = await pg.evaluate("""(()=>{ const bad=[]; RK.Data.zrHeroes.forEach(id=>{ try{ RK.Engine.setScene(RK.Scenes.detail,{id,list:RK.Data.zrHeroes}); RK.Engine.render(); }catch(e){ bad.push(id+':'+e) } }); return bad })()""")
        await pg.evaluate("RK.Engine.setScene(RK.Scenes.detail,{id:'ZR_KUROMI',list:RK.Data.zrHeroes}); 1"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/zr_detail.png')
        rec('หน้ารายละเอียดฮีโร่อีเว้นท์ทั้ง 8 ตัวเปิดได้ ไม่ค้าง', not bad, bad)
        # each hero placed in a battle → it actually deals damage / heals / shields
        perf = await pg.evaluate("""(()=>{ RK.Engine.manualStepping=true; const H=RK.Data.zrHeroes; H.forEach(i=>RK.Save.data.characters.owned[i]=RK.Save._freshChar()); const out={};
          for (const id of H) { RK.RNG.seed(5); RK.Engine.setScene(RK.Battle,{stageId:'ZR-SOLO', deck:[id], deck2:[id]}); const B=RK.Battle; B.state='play'; B.donuts=9999; const UW=B.updateWaves; B.updateWaves=()=>{};
            const card=B.players[0].cards.find(c=>c.id===id); B.players[0].cd[id]=0; B.place(card,2,2,0);
            const u=B.units.find(x=>x.data.id===id);
            const zs=[1,2,3].map(r=>B.spawnZombie('ZR_BEAR', r, {x:4.2, scale:{hp:3,atk:0.2}}));
            const z0 = zs.map(z=>z.hp+(z.armorHp||0)).reduce((a,b)=>a+b,0);
            if (u) u.hp = u.maxHp*0.5;
            for (let s=0;s<600;s++){ RK.Engine.step(1/60); if(s%60===0) RK.Engine.render(); }
            const z1 = zs.map(z=>Math.max(0,z.dead?0:z.hp)+(z.armorHp||0)).reduce((a,b)=>a+b,0);
            B.updateWaves=UW; out[id] = {dmg: Math.round(z0-z1), hp: u ? Math.round(u.hp/u.maxHp*100) : -1, shield: u ? Math.round(u.shieldHp||0) : 0 }; }
          return out; })()""")
        rec('ฮีโร่อีเว้นท์ทั้ง 8 ตัวโจมตีได้จริงในด่าน', all(v['dmg'] > 50 for v in perf.values()), perf)
        rec('สกิลสนับสนุนทำงาน (คิตตี้/ชินนามอนฮีล · ปุรินโล่)', perf['ZR_KITTY']['hp'] > 50 and perf['ZR_CINNA']['hp'] > 50 and perf['ZR_PURIN']['shield'] > 0, {k: perf[k] for k in ['ZR_KITTY', 'ZR_CINNA', 'ZR_PURIN']})
        # solo infinite run with the bot: event zombies only, pot grows, boss at wave 10, cash out keeps the pot
        run = await pg.evaluate("""(()=>{ TB.setup(8, RK.Data.zrHeroes); RK.Engine.manualStepping=true; RK.RNG.seed(9); RK.UI.mute=true;
          RK.Engine.setScene(RK.Battle,{stageId:'ZR-SOLO', deck:RK.Save.deck.slice(), deck2:RK.Save.deck.slice()}); const B=RK.Battle; B.state='play';
          const seen=new Set(); let t=0, potLog=[]; const before=RK.Eco.get('zrTicket');
          while (t<900 && B.state==='play' && B.potWaves<12) { RK.AI.bearTick(B,0); RK.Engine.step(0.5); t+=0.5; B.zombies.forEach(z=>seen.add(z.data.id)); if (potLog.length < B.potWaves) potLog.push(B.pot.zrTicket||0); }
          const pend = !!RK.Save.data.pendingPot; const pot=JSON.parse(JSON.stringify(B.pot)); const waves=B.potWaves;
          B.cashOut(); RK.UI.mute=false;
          return {waves, pot, potLog, seen:[...seen], state:B.state, pend, got:(B.result.got||[]).map(g=>g.key+':'+g.qty), tickets:RK.Eco.get('zrTicket')-before, best:(RK.Save.data.zrSolo||{}).best, pendAfter: !!RK.Save.data.pendingPot}; })()""")
        nonzr = [z for z in run['seen'] if not z.startswith('ZR_')]
        rec('เล่นคนเดียวไม่รู้จบ: มีแต่ซอมบี้อีเว้นท์ + บอสราชาหมีที่เวฟ 10', run['waves'] >= 10 and not nonzr and 'ZR_TEDDY_KING' in run['seen'] and 'ZR_ELEPHANT_KING' in run['seen'], f"ผ่าน {run['waves']} เวฟ · เจอ {len(run['seen'])} แบบ · อื่น {nonzr}")
        grow = all(run['potLog'][i] < run['potLog'][i + 1] for i in range(len(run['potLog']) - 1))
        rec('รางวัลสะสมเพิ่มทุกเวฟ และบันทึกกันหายทุกเวฟ', grow and run['pend'], f"ตั๋วสะสมรายเวฟ {run['potLog']}")
        rec('กดจบเกม → ได้รางวัลทั้งหมด (ตั๋ว เพชร ทอง) + บันทึกสถิติ', run['state'] == 'lost' and run['tickets'] == run['pot'].get('zrTicket') and run['best'] == run['waves'] and not run['pendAfter'], f"ได้ตั๋ว {run['tickets']} · {run['got'][:6]}")
        await pg.evaluate("RK.Engine.render(); 1"); await pg.screenshot(path='/tmp/zr_result.png')
        # a real-looking frame mid battle for the user
        await pg.evaluate("""(()=>{ RK.RNG.seed(3); RK.Engine.setScene(RK.Battle,{stageId:'ZR-SOLO', deck:RK.Save.deck.slice(), deck2:RK.Save.deck.slice()}); const B=RK.Battle; B.state='play'; RK.UI.mute=true;
          let t=0; while(t<75){ RK.AI.bearTick(B,0); RK.Engine.step(0.25); t+=0.25; } RK.UI.mute=false; RK.Engine.render(); return 1 })()""")
        await pg.screenshot(path='/tmp/zr_battle.png')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
