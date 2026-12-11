"""v1.5: skill mastery (field time + wins + boss wins, Lv.10, star cap), unlimited fragment buying, chapter 2 night
towns 9–16 (unlock, night boards, mutants, shadow bosses, moon hero reward, story), whack-a-zombie mini game."""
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
        await pg.add_script_tag(path='/home/claude/tests/harness.js')
        await pg.evaluate("TB.setup(6); RK.Engine.manualStepping=true; RK.UI.mute=true; 1")
        await pg.wait_for_function('window.RK_ALL_LOADED===true', timeout=60000)
        # ---- skill mastery ----
        m = await pg.evaluate("""(()=>{ const P=RK.Prog, id='ATK_DONUT_KUMA', r=P.rec(id); r.skill=1; r.star=6; r.mastery=null; RK.Save.data.cur.gold=9e6; RK.Save.data.mats.recipe=999;
          return { cap:[1,2,3,4,5,6].map(P.skillCap), max:P.MAX_SKILL, blocked:P.canSkill(id) } })()""")
        rec('อัปสกิลไม่ได้ถ้ายังไม่สะสม · สูงสุด Lv.10 · ดาวจำกัดเลเวลสกิล', m['max'] == 10 and m['cap'] == [2, 3, 4, 6, 8, 10] and 'ลงสนาม' in m['blocked'], m)
        bt = await pg.evaluate("""(()=>{ const B=RK.Battle; RK.Engine.setScene(B,{stageId:'T1-S2', deck:['FACTORY','ATK_DONUT_KUMA','DEF_POT_SHIELD']}); B.state='play'; B.donuts=9999;
          const card=B.players[0].cards.find(c=>c.id==='ATK_DONUT_KUMA'); B.place(card,2,2,0); B.players[0].cd[card.id]=0; B.place(card,3,2,0);
          for(let i=0;i<60*90;i++) RK.Engine.step(1/60);
          const fs=Math.round(B.fieldSec.ATK_DONUT_KUMA); B.win(); const mm=RK.Prog.mastery('ATK_DONUT_KUMA'); return {fs, sec:Math.round(mm.sec), wins:mm.wins, plays:mm.plays, res: !!B.result} })()""")
        rec('ลงสนาม 2 ตัว 90 วิ แล้วชนะ → บันทึกเวลาลงสนาม (ทุกตัวรวมกัน) + ชนะ 1 ด่าน', 170 <= bt['sec'] <= 182 and bt['wins'] == 1 and bt['plays'] == 1, bt)
        up = await pg.evaluate("""(()=>{ const P=RK.Prog, id='ATK_DONUT_KUMA', m=P.mastery(id); const before=P.canSkill(id);
          m.sec=10*60; m.wins=3; const ok=P.canSkill(id); const did=P.doSkill(id); const after=P.canSkill(id);
          return {before, ok, did, lv:P.rec(id).skill, after} })()""")
        rec('สะสมครบ (10 นาที + ชนะ 3) → อัปสกิล Lv.2 ได้ · ขั้นถัดไปต้องสะสมเพิ่ม', up['before'] != True and up['ok'] is True and up['did'] and up['lv'] == 2 and 'ลงสนาม' in up['after'], up)
        cap = await pg.evaluate("""(()=>{ const P=RK.Prog, id='ATK_DONUT_KUMA', r=P.rec(id), m=P.mastery(id); m.sec=9e5; m.wins=999; m.boss=999; r.star=4; let n=0; while(P.canSkill(id)===true && n<20){ P.doSkill(id); n++; }
          const at4=r.skill, msg=P.canSkill(id); r.star=6; while(P.canSkill(id)===true && n<20){ P.doSkill(id); n++; } return {at4, msg, final:r.skill, maxMsg:P.canSkill(id)} })()""")
        rec('ดาว 4 อัปได้ถึง Lv.6 · ดาว 6 อัปได้ถึง Lv.10', cap['at4'] == 6 and 'ดาว 5' in cap['msg'] and cap['final'] == 10, cap)
        await pg.evaluate("(()=>{ const r=RK.Prog.rec('ATK_DONUT_KUMA'); r.skill=3; const m=RK.Prog.mastery('ATK_DONUT_KUMA'); m.sec=40*60; m.wins=11; m.boss=0; RK.UI.mute=false; RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA', list:['ATK_DONUT_KUMA']}); RK.Scenes.detail.tab=2; RK.Engine.render(); return 1 })()")
        await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/v15_skill.png')
        # ---- fragments: no daily limit ----
        frag = await pg.evaluate("""(()=>{ const id='ATK_DONUT_KUMA'; const before=RK.Save.data.characters.fragments[id]||0; RK.Save.data.cur.gold=9e6;
          const it=RK.Scenes.shopItems('character').find(x=>x.key==='fr_'+id); for(let k=0;k<8;k++) RK.Scenes.buyItem(it, null, 1); RK.Scenes.buyItem(it, null, 30); RK.UI.closeModal && RK.UI.closeModal();
          return {limit: it.limit || null, got:(RK.Save.data.characters.fragments[id]||0)-before} })()""")
        rec('ซื้อเศษตัวละครได้ไม่จำกัดต่อวัน (ซื้อ 8 ครั้ง + ทีเดียว 30 แพ็ก)', not frag['limit'] and frag['got'] == 380, frag)
        # ---- chapter 2 ----
        c2 = await pg.evaluate("""(()=>{ const D=RK.Data, sd=RK.Save.data; sd.towns.unlocked=[1,2,3,4,5,6,7,8]; sd.unlockedStages.push('T8-S15'); RK.UI.mute=true;
          const B=RK.Battle; RK.Engine.setScene(B,{stageId:'T8-S15', deck:RK.Save.deck.slice()}); B.state='play'; B.win();
          const unlocked=sd.towns.unlocked.includes(9), next=B.result.nextId;
          const night=A=RK.Assets; const nb=!!RK.Assets.images.MAP_TOWN1_NIGHT && RK.Assets.images.MAP_TOWN1_NIGHT.width>1000;
          const muts=Object.keys(D.enemies).filter(k=>/^MUT_|^NIGHT_/.test(k)); const imgs=muts.filter(k=>RK.Assets.images[D.enemies[k].asset]).length;
          return {towns:D.towns.length, stages:Object.keys(D.stages).filter(k=>/^T(9|1[0-6])-S/.test(k)).length, unlocked, next, nb, muts:muts.length, imgs, moons:D.moonHeroes.filter(id=>RK.Assets.images[D.characters[id].asset]).length} })()""")
        rec('ชนะบอส Town 8 → ปลดล็อกบทที่ 2 (Town 9) · 8 เมืองใหม่ 120 ด่าน', c2['towns'] == 16 and c2['stages'] == 120 and c2['unlocked'] and c2['next'] == 'T9-S1', c2)
        rec('ฉากกลางคืน + ซอมบี้กลายพันธุ์/บอสเงา 40 แบบ + ฮีโร่จันทรา 8 ตัว มีภาพครบ', c2['nb'] and c2['muts'] == 40 and c2['imgs'] == 40 and c2['moons'] == 8, c2)
        st = await pg.evaluate("""(()=>{ const D=RK.Data, B=RK.Battle, sd=RK.Save.data; sd.unlockedStages.push('T9-S15'); const had=RK.Save.isOwned('MOON_DEER');
          RK.UI.closeModal(); RK.Engine.setScene(B,{stageId:'T9-S15', deck:RK.Save.deck.slice()}); B.state='play'; RK.UI.closeModal(); const e=new Set(); for(let i=0;i<60*120;i++){ if (RK.UI.modal) RK.UI.closeModal(); RK.Engine.step(1/60); B.zombies.forEach(z=>e.add(z.data.id)); if(i%120==0) RK.AI.bearTick(B,0); }
          const dbg={wi:B.waveIdx, st:B.state, t:B.t, modal:!!RK.UI.modal, paused:B.paused}; B.win(); return {dbg, had, own:RK.Save.isOwned('MOON_DEER'), story:B.result.story, seen:[...e], next:B.result.nextId, d:D.stages['T9-S15'].d} })()""")
        rec('ด่านบทที่ 2 มีซอมบี้กลายพันธุ์/ซอมบี้ใหม่ · ชนะบอส T9 → ได้ฮีโร่จันทรา + เนื้อเรื่อง', not st['had'] and st['own'] and st['story'] and st['story']['chapter'] == 9 and any(x.startswith('MUT_') or x.startswith('ZR_') for x in st['seen']) and st['next'] == 'T10-S1', st)
        print('DBG', await pg.evaluate("(()=>{ try { RK.UI.mute=false; RK.UI.closeModal(); RK.Engine.setScene(RK.Scenes.townSelect,{town:9}); RK.Engine.render(); return 'ok' } catch(e) { return String(e.stack).slice(0,600) } })()")); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/v15_towns2.png')
        print('DBG2', await pg.evaluate("(()=>{ try { RK.Scenes.playStory(9,'intro',()=>{}); return 'ok' } catch(e) { return String(e.stack).slice(0,600) } })()")); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/v15_story.png')
        # ---- whack-a-zombie: real clicks ----
        print('DBG3', await pg.evaluate("(()=>{ try { RK.Engine.manualStepping=false; RK.Save.data.minigame=null; RK.Engine.setScene(RK.Scenes.modes,{tab:6}); return 'ok' } catch(e) { return String(e.stack).slice(0,700) } })()")); await pg.wait_for_timeout(250)
        await pg.mouse.click(835, 775); await pg.wait_for_timeout(250)
        await pg.mouse.click(836, 700); await pg.wait_for_timeout(200)   # ▶ เริ่มเล่น
        mode = await pg.evaluate("[RK.Engine.scene===RK.Scenes.whack, RK.Scenes.whack.mode]")
        await pg.evaluate("(()=>{ const S=RK.Scenes.whack; S.spawnT=99; S.holes.forEach(h=>h.who=null); S.holes[4].who={kind:'zom', asset:'ZOM_NORMAL', hp:1, k:1, phase:'stay', stay:5, hit:false, flash:0}; S.holes[0].who={kind:'bear', asset:'ATK_DONUT_KUMA', hp:1, k:1, phase:'stay', stay:5, hit:false, flash:0}; return 1 })()")
        await pg.wait_for_timeout(100); await pg.screenshot(path='/tmp/v15_whack.png')
        await pg.mouse.click(836, 500); await pg.wait_for_timeout(120)
        s1 = await pg.evaluate("[RK.Scenes.whack.score, RK.Scenes.whack.combo]")
        await pg.mouse.click(520, 300); await pg.wait_for_timeout(120)
        s2 = await pg.evaluate("[RK.Scenes.whack.score, RK.Scenes.whack.bad, +RK.Scenes.whack.left.toFixed(1)]")
        rec('มินิเกม: แท็บมินิเกม → เริ่ม → แตะซอมบี้ได้คะแนน · แตะหมีโดนหักเวลา', mode == [True, 'play'] and s1 == [1, 1] and s2[1] == 1 and s2[0] == 0 and s2[2] < 58, f'{s1} → {s2}')
        res = await pg.evaluate("""(()=>{ const S=RK.Scenes.whack; S.score=85; const g0=RK.Save.data.cur.gold; S.left=0.01; return new Promise(r=>setTimeout(()=>r({mode:S.mode, gold:RK.Save.data.cur.gold-g0, paid:S.paid, best:RK.Whack.state().best, plays:RK.Whack.state().plays}),300)) })()""")
        rec('หมดเวลา → ได้รางวัลตามคะแนน + บันทึกสถิติ', res['mode'] == 'done' and res['paid'] and res['gold'] == 85 * 8 and res['best'] == 85 and res['plays'] == 1, res)
        await pg.screenshot(path='/tmp/v15_whack_done.png')
        six = await pg.evaluate("""(()=>{ const S=RK.Scenes.whack, W=RK.Whack.state(); W.plays=5; S.start(); S.score=50; const g0=RK.Save.data.cur.gold; S.finish(); return {paid:S.paid, gold:RK.Save.data.cur.gold-g0} })()""")
        rec('เล่นครบ 5 รอบต่อวันแล้ว → เล่นฝึกได้ แต่ไม่ได้รางวัล', not six['paid'] and six['gold'] == 0, six)
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
