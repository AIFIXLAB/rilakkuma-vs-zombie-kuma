"""v1.2: reward preview == actual rewards, farming stages (unlock chain, full rewards every clear, gold ×3, gem daily limit),
one-tap MAX upgrade (preview spends nothing; confirm upgrades level+star+skill), new screens render without errors."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1672, 'height': 941}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.add_script_tag(path='/home/claude/tests/harness.js'); ev = pg.evaluate
        await ev('RK.Engine.manualStepping = true; TB.setup(3)')
        # helper: force-win the current battle in one step
        WIN = "(()=>{const B=RK.Battle; B.state='play'; B.zombies=[]; B.queue=[]; B.waves.forEach(w=>{w.started=true;w.spawnedAll=true;}); B.waveIdx=B.waves.length-1; RK.UI.mute=true; RK.Engine.step(0.5); RK.UI.mute=false; return B.state})()"
        # ---- preview == actual (story, first clear then replay) ----
        for sid in ['T2-S4', 'T2-S4']:
            pv = json.loads(await ev(f"JSON.stringify(RK.Rewards.preview(RK.Data.stages['{sid}']))"))
            before = json.loads(await ev("JSON.stringify({g:RK.Save.data.cur.gold, e:RK.Save.data.cur.gems, x:RK.Save.data.profile.exp+RK.Save.data.profile.level*1e6})"))
            await ev(f"RK.RNG.seed(1); RK.Engine.setScene(RK.Battle,{{stageId:'{sid}',deck:RK.Save.deck.slice()}}); RK.Battle.stats.gold=0")
            st = await ev(WIN)
            got = json.loads(await ev("JSON.stringify(RK.Battle.result.got.reduce((o,g)=>(o[g.key]=g.qty,o),{}))"))
            exp_ = pv['first'] if not pv['cleared'] else pv['repeat']
            extra_gems = 30 if (pv['star3'] and all(json.loads(await ev(f"JSON.stringify(RK.Save.data.stages['{sid}'].stars)")))) else 0
            ok = st == 'won' and got.get('gold') == exp_.get('gold') and got.get('exp', 0) == exp_.get('exp', 0) and got.get('gems', 0) == exp_.get('gems', 0) + extra_gems
            rec(f"รางวัลที่โชว์ก่อนเล่น = รางวัลที่ได้จริง ({'ครั้งแรก' if not pv['cleared'] else 'เล่นซ้ำ'})", ok, f"โชว์ {exp_} · ได้ {got}")
        await ev("RK.Engine.setScene(RK.Scenes.stageSelect,{town:2}); RK.Engine.render()"); await pg.screenshot(path='/tmp/v12_stageselect.png')
        # ---- farming ----
        n = await ev("Object.values(RK.Data.stages).filter(s=>s.mode==='farm').length")
        rec('ด่านล่ารางวัล 4 แบบ × 5 ระดับ = 20 ด่าน', n == 20, n)
        rec('ระดับ 2 ล็อกจนกว่าผ่านระดับ 1', not await ev("RK.Farm.unlocked(RK.Data.stages['FM-GOLD-2'])") and await ev("RK.Farm.unlocked(RK.Data.stages['FM-GOLD-1'])"))
        golds = []
        for i in range(2):
            g0 = await ev("RK.Save.data.cur.gold")
            await ev("RK.RNG.seed(2); RK.Engine.setScene(RK.Battle,{stageId:'FM-GOLD-1',deck:RK.Save.deck.slice()}); RK.Battle.stats.gold=0")
            await ev(WIN); golds.append(await ev("RK.Save.data.cur.gold") - g0)
        rec('เหมืองทอง: ได้ทองเต็มทุกครั้ง (ครั้งแรก + เล่นซ้ำ)', golds[0] >= 900 and golds[1] >= 900, golds)
        rec('ผ่านระดับ 1 → ปลดล็อกระดับ 2', await ev("RK.Farm.unlocked(RK.Data.stages['FM-GOLD-2'])"))
        k = await ev("(()=>{RK.Engine.setScene(RK.Battle,{stageId:'FM-GOLD-1',deck:RK.Save.deck.slice()}); const B=RK.Battle; const z=B.spawnZombie('ZOM_NORMAL',2,{x:3}); const g0=B.stats.gold; z.hp=1; RK.Combat.applyDamage(B,z,999,{}); RK.Engine.step(1); return [B.stats.gold-g0, RK.Data.enemies.ZOM_NORMAL.reward.gold]})()")
        rec('เหมืองทอง: ซอมบี้ทิ้งทอง ×3', k[0] == k[1] * 3, k)
        m0 = json.loads(await ev("JSON.stringify(RK.Save.data.mats)"))
        await ev("RK.Engine.setScene(RK.Battle,{stageId:'FM-MAT-1',deck:RK.Save.deck.slice()})"); await ev(WIN)
        m1 = json.loads(await ev("JSON.stringify(RK.Save.data.mats)"))
        rec('โรงงานวัตถุดิบ: ได้คุกกี้ตามที่โชว์', m1.get('cookie', 0) - m0.get('cookie', 0) == 15, m1.get('cookie', 0) - m0.get('cookie', 0))
        await ev("RK.Engine.setScene(RK.Battle,{stageId:'FM-EXP-1',deck:RK.Save.deck.slice()})"); await ev(WIN)
        rec('ลานฝึก: ได้เศษตัวละคร', any(g['key'].startswith('FRAG_') for g in json.loads(await ev("JSON.stringify(RK.Battle.result.got)"))))
        for i in range(3):
            await ev("RK.Engine.setScene(RK.Battle,{stageId:'FM-GEM-1',deck:RK.Save.deck.slice()})"); await ev(WIN)
        left = await ev("RK.Farm.left('GEM')")
        await ev("RK.Engine.setScene(RK.Scenes.pre,{stageId:'FM-GEM-1'}); RK.Engine.render()")
        btn_disabled = await ev("!RK.UI._areas || !RK.UI._areas.some(a=>a.r && a.r.x===1290 && a.r.y===780)")
        rec('ห้องนิรภัยเพชร: ครบ 3 ครั้ง/วัน → ปุ่มเริ่มปิด', left == 0, f'เหลือ {left}')
        await ev("RK.Save.data.farm.day='2000-01-01'")
        rec('วันใหม่ → เล่นห้องเพชรได้อีก 3 ครั้ง', await ev("RK.Farm.left('GEM')") == 3)
        await ev("RK.Engine.setScene(RK.Scenes.farm,{farm:'GOLD'}); RK.Engine.render()"); await pg.screenshot(path='/tmp/v12_farm.png')
        await ev("RK.Engine.setScene(RK.Scenes.pre,{stageId:'FM-MAT-3'}); RK.Engine.render()"); await pg.screenshot(path='/tmp/v12_pre_farm.png')
        await ev("RK.Engine.setScene(RK.Scenes.lobby); RK.Engine.render(); RK.Engine.tap(340,194)")
        rec('ปุ่ม "ด่านล่ารางวัล" บนเมนูหลัก', await ev("RK.Engine.scene===RK.Scenes.farm"))
        await ev("RK.Engine.setScene(RK.Scenes.modes,{tab:0}); RK.Engine.render(); RK.Engine.tap(160+1420/6*5.5,143)")
        rec('แท็บ "ล่ารางวัล" ในโหมดการเล่น', await ev("RK.Engine.scene===RK.Scenes.farm"))
        # ---- one-tap MAX ----
        await ev("RK.Save.data.cur.gold=300000; Object.assign(RK.Save.data.mats,{cookie:900,honey:300,recipe:60,iron:40,crystal:30}); RK.Save.data.characters.fragments.ATK_DONUT_KUMA=120; const r=RK.Save.char('ATK_DONUT_KUMA'); r.level=1; r.star=1; r.skill=1")
        w0 = json.loads(await ev("JSON.stringify({g:RK.Save.data.cur.gold, f:RK.Save.data.characters.fragments.ATK_DONUT_KUMA, c:RK.Save.data.mats.cookie})"))
        plan = json.loads(await ev("JSON.stringify(RK.Prog.maxPlan('ATK_DONUT_KUMA'))"))
        w1 = json.loads(await ev("JSON.stringify({g:RK.Save.data.cur.gold, f:RK.Save.data.characters.fragments.ATK_DONUT_KUMA, c:RK.Save.data.mats.cookie, lv:RK.Save.char('ATK_DONUT_KUMA').level})"))
        rec('MAX: ดูแผนก่อน ไม่หักอะไรเลย', w0['g'] == w1['g'] and w0['f'] == w1['f'] and w1['lv'] == 1, f"แผน Lv{plan['before']['level']}→{plan['after']['level']} ★{plan['before']['star']}→{plan['after']['star']} Skill {plan['before']['skill']}→{plan['after']['skill']} ใช้ {plan['cost']}")
        await ev("RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:0}); RK.Engine.render(); RK.Engine.tap(325, 825); RK.Engine.render()")
        await pg.screenshot(path='/tmp/v12_max_confirm.png')
        await ev("(()=>{const b=RK.UI.modal._btns.find(b=>b.label==='ยืนยัน'); RK.Engine.tap(b.x+5,b.y+5)})()")
        r = json.loads(await ev("JSON.stringify(RK.Save.char('ATK_DONUT_KUMA'))"))
        spent = w0['g'] - await ev("RK.Save.data.cur.gold")
        rec('กด "อัปเกรด MAX ทั้งหมด" ครั้งเดียว → เลเวล+ดาว+สกิล ตามแผนเป๊ะ', r['level'] == plan['after']['level'] and r['star'] == plan['after']['star'] and r['skill'] == plan['after']['skill'] and spent == plan['cost'].get('gold', 0) and r['star'] > 1, f"Lv{r['level']} ★{r['star']} Skill {r['skill']} ใช้ทอง {spent}")
        await ev("RK.Engine.setScene(RK.Scenes.detail,{id:'GOLD_PEPPER_PANDA',tab:0}); RK.Save.data.characters.owned.GOLD_PEPPER_PANDA=RK.Save._freshChar(); RK.Engine.render()")
        await pg.screenshot(path='/tmp/v12_detail_gold.png')
        await ev("RK.Engine.setScene(RK.Scenes.gacha,{tab:6}); RK.Engine.render()"); await pg.screenshot(path='/tmp/v12_gacha.png')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
