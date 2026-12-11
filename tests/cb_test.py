"""v1.6 Cat Zombie Beach event: 15 hero mechanics, 24 zombie behaviours, 6 giant bosses (3–5 rows), 30 stages
(difficulty rises, early clear / late hard), rewards + hero unlock, exchange shop (unlimited), lobby sign, hub, loading."""
import asyncio, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
JS_SETUP = r"""
window.CBT = {
  fresh(deck) {
    RK.RNG.seed(4242); RK.UI.mute = true;
    RK.Engine.setScene(RK.Battle, { stageId: 'CB-1', deck: deck });
    const B = RK.Battle; B.state = 'play'; B.updateWaves = () => {}; B.donuts = 99999; RK.UI.closeModal();
    return B;
  },
  put(B, id, r, c) { const card = B.players[0].cards.find(x => x.id === id); B.players[0].cd[id] = 0; return B.place(card, r, c, 0); },
  z(B, id, r, x) { return B.spawnZombie(id, r, { x, scale: { hp: 1, atk: 1 } }); },
  step(B, sec, fn) { for (let i = 0; i < sec * 60; i++) { if (RK.UI.modal) RK.UI.closeModal(); RK.Engine.step(1 / 60); if (fn) fn(i); } }
};
"""
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1672, 'height': 941}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.add_script_tag(path='/home/claude/tests/harness.js'); await pg.add_script_tag(content=JS_SETUP)
        await pg.wait_for_function('window.RK_ALL_LOADED===true', timeout=60000)
        await pg.evaluate("TB.setup(9); RK.Engine.manualStepping=true; RK.Data.cbHeroes.forEach(id=>RK.Save.unlockCharacter(id)); 1")
        img = await pg.evaluate("""(()=>{ const D=RK.Data, A=RK.Assets.images; const need=D.cbHeroes.map(i=>D.characters[i].asset).concat(D.cbZombies.map(i=>D.enemies[i].asset), D.cbBosses.map(i=>D.enemies[i].asset), ['MAP_CB','BG_CB_LOADING','CB_BANNER','CB_ICON_PAW']);
          return { n:need.length, miss:need.filter(k=>!A[k]) } })()""")
        rec('ภาพอีเว้นท์ครบ (ฮีโร่ 15 · ซอมบี้ 24 · บอส 6 · ฉาก · โหลดดิ้ง · ป้าย)', img['n'] == 49 and not img['miss'], img)
        for tag, js in (('ฮีโร่', r"""(()=>{ const out={}; const H=RK.Data.cbHeroes; const T=(n,f)=>{ try{ out[n]=f(); }catch(e){ out[n]='ERR '+e.stack.slice(0,300);} };
  T('broom',()=>{ const B=CBT.fresh(['CB_BROOM']); CBT.put(B,'CB_BROOM',2,3); const z=CBT.z(B,'CB_ZIGZAG',2,5.0); z.data=Object.assign({},z.data,{cb:null}); const x0=z.x; CBT.step(B,1.2); return {x0, x1:+z.x.toFixed(2), ok: z.x>x0+0.5 || z.dying}; });
  T('pan',()=>{ const B=CBT.fresh(['CB_PAN']); const u=CBT.put(B,'CB_PAN',2,3); CBT.z(B,'CB_CHEF',2,9.5); let refl=0; CBT.step(B,10,()=>{ B.projectiles.forEach(p=>{ if(p.side==='bear'&&p.source===u) refl++; }); }); return {refl, ok: refl>0}; });
  T('rollpin',()=>{ const B=CBT.fresh(['CB_ROLLPIN']); CBT.put(B,'CB_ROLLPIN',2,1); const z=CBT.z(B,'CB_DINO',2,5); let back=0; CBT.step(B,4,()=>{ B.projectiles.forEach(p=>{ if(p.boomerang&&p.back) back++; }); }); return {back, hp:Math.round(z.hp), ok: back>0 && z.hp<z.maxHp}; });
  T('plunger',()=>{ const B=CBT.fresh(['CB_PLUNGER']); CBT.put(B,'CB_PLUNGER',2,1); const near=CBT.z(B,'CB_DINO',2,4); const far=CBT.z(B,'CB_DINO',2,8.5); CBT.step(B,2.2); return {far:+far.x.toFixed(2), stun:!!far.status.stun, ok: far.x<3}; });
  T('spray',()=>{ const B=CBT.fresh(['CB_SPRAY']); CBT.put(B,'CB_SPRAY',2,1); const z=CBT.z(B,'CB_DINO',3,4); CBT.step(B,2.5); return {zones:B.cbZones.length, vuln:z.cbVuln, ok: B.cbZones.length>0 && z.cbVuln>0.3}; });
  T('racket',()=>{ const B=CBT.fresh(['CB_RACKET']); CBT.put(B,'CB_RACKET',2,0); const a=CBT.z(B,'CB_DINO',0,3.4), c=CBT.z(B,'CB_DINO',4,8.8); CBT.step(B,4); return {a:a.hp<a.maxHp, c:c.hp<c.maxHp, ok: a.hp<a.maxHp && c.hp<c.maxHp}; });
  T('net',()=>{ const B=CBT.fresh(['CB_NET']); CBT.put(B,'CB_NET',2,1); const z=CBT.z(B,'CB_DINO',2,4); z.hp=z.maxHp*0.3; const d0=B.donuts; CBT.step(B,2); return {dying:!!z.dying, don:B.donuts-d0, ok: !!z.dying && B.donuts-d0>=25}; });
  T('box',()=>{ const B=CBT.fresh(['CB_BOX']); CBT.put(B,'CB_BOX',2,1); const z=CBT.z(B,'CB_DINO',2,8); CBT.step(B,5); const d=B.units.find(u=>u.isDecoy); CBT.step(B,40); return {decoy:!!d, col:d&&d.col, x:+z.x.toFixed(2), lost:B.stats.unitsLost, ok: !!d && d.col===3}; });
  T('spatula',()=>{ const B=CBT.fresh(['CB_SPATULA']); CBT.put(B,'CB_SPATULA',2,2); const z=CBT.z(B,'CB_DINO',2,3.6); let air=0; CBT.step(B,6,()=>{ if(z.cbAir>0) air++; }); return {air, ok: air>30}; });
  T('cone',()=>{ const B=CBT.fresh(['CB_CONE']); CBT.put(B,'CB_CONE',2,1); const z=CBT.z(B,'CB_DINO',2,4); let rev=0, maxX=0; CBT.step(B,5,()=>{ if(z.cbRev>0){rev++; maxX=Math.max(maxX,z.x);} }); return {rev, ok: rev>60}; });
  T('watergun',()=>{ const B=CBT.fresh(['CB_WATERGUN']); const u=CBT.put(B,'CB_WATERGUN',2,0); CBT.step(B,4); const ch=u.cbCharge; const z=CBT.z(B,'CB_DINO',2,5); const h0=z.hp; CBT.step(B,0.6); return {ch:+ch.toFixed(2), dmg:Math.round(h0-z.hp), atk:u.data.atk, ok: ch>=2.9 && h0-z.hp > u.data.atk*2.5}; });
  T('cow',()=>{ const B=CBT.fresh(['CB_COW']); const u=CBT.put(B,'CB_COW',2,1); const z=CBT.z(B,'CB_DINO',2,5); let dash=0; CBT.step(B,5,()=>{ if(u.cbDash>0) dash++; }); return {dash, stun:z.hp<z.maxHp, ok: dash>20 && z.hp<z.maxHp}; });
  T('mop',()=>{ const B=CBT.fresh(['CB_MOP']); const u=CBT.put(B,'CB_MOP',2,1); u.status.slow={type:'slow',strength:0.5,t:20,tick:0}; const z=CBT.z(B,'CB_ZIGZAG',2,4.2); z.data=Object.assign({},z.data,{cb:null}); let slip=0; CBT.step(B,5,()=>{ if(z.status.stun) slip++; }); return {slip, cleansed:!u.status.slow, ok: slip>0 && !u.status.slow}; });
  T('flash',()=>{ const B=CBT.fresh(['CB_FLASH']); CBT.put(B,'CB_FLASH',2,1); const a=CBT.z(B,'CB_DINO',1,4), c=CBT.z(B,'CB_CHEF',3,5); CBT.step(B,1.8); return {a:a.cbBlind>0, c:c.cbBlind>0, ok:a.cbBlind>0&&c.cbBlind>0}; });
  T('sling',()=>{ const B=CBT.fresh(['CB_SLING']); CBT.put(B,'CB_SLING',0,0); const s=CBT.z(B,'CB_ZIGZAG',4,4), big=CBT.z(B,'CB_DINO',3,9); s.data=Object.assign({},s.data,{cb:null}); CBT.step(B,2.5); return {big:big.hp<big.maxHp, small:s.hp<s.maxHp, ok: big.hp<big.maxHp && s.hp===s.maxHp}; });
  return out; })()"""), ('ซอมบี้', r"""(()=>{ const out={}; const T=(n,f)=>{ try{ out[n]=f(); }catch(e){ out[n]='ERR '+e.stack.slice(0,300);} };
  const D=['DEF_POT_SHIELD','ATK_DONUT_KUMA'];
  const wall=(B,r,c)=>{ const u=CBT.put(B,'ATK_DONUT_KUMA',r==null?2:r,c==null?2:c); u.data=Object.assign({},u.data,{atk:0}); u.maxHp=u.hp=99999; return u; };
  const shooter=(B,r,c)=>{ const u=CBT.put(B,'ATK_DONUT_KUMA',r,c); u.data=Object.assign({},u.data,{atk:0}); return u; };
  T('zigzag',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_ZIGZAG',2,6); const rows=new Set(); CBT.step(B,8,()=>rows.add(z.row)); return {rows:[...rows], ok: rows.size>=2}; });
  T('mummy',()=>{ const B=CBT.fresh(D); const u=wall(B,2,2); const z=CBT.z(B,'CB_MUMMY',2,5.5); let st=0; CBT.step(B,6,()=>{ if(u.status.stun) st++; }); return {st, ok: st>60}; });
  T('bride',()=>{ const B=CBT.fresh(D); const u=shooter(B,2,2); const z=CBT.z(B,'CB_BRIDE',2,5.5); let rev=0; CBT.step(B,10,()=>{ if(u.facing<0) rev++; }); return {rev, ok: rev>60 && u.facing>0}; });
  T('vamp',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_VAMP',2,8); z.hp=z.maxHp*0.45; const x0=z.x; let hid=0; CBT.step(B,3,()=>{ if(z.hidden) hid++; }); return {hid, dx:+(x0-z.x).toFixed(2), hp:Math.round(z.hp/z.maxHp*100), ok: hid>100 && z.hp>z.maxHp*0.6}; });
  T('nurse',()=>{ const B=CBT.fresh(D); const n=CBT.z(B,'CB_NURSE',2,8), v=CBT.z(B,'CB_ZIGZAG',2,8.5); CBT.step(B,0.2); RK.Combat.applyDamage(B,v,99999,{ignoreDef:true}); return {alive:!v.dying, hp:Math.round(v.hp/v.maxHp*100), ok: !v.dying && v.cbRevived}; });
  T('police',()=>{ const B=CBT.fresh(D); const u=shooter(B,2,2); const z=CBT.z(B,'CB_POLICE',2,5.2); let st=0; CBT.step(B,5,()=>{ if(u.status.stun) st++; }); return {st, ok: st>30}; });
  T('chef',()=>{ const B=CBT.fresh(D); const back=wall(B,2,0), front=wall(B,2,4); const z=CBT.z(B,'CB_CHEF',2,8); CBT.step(B,10); return {back:back.hp<back.maxHp, front:front.hp<front.maxHp, ok: back.hp<back.maxHp && front.hp===front.maxHp}; });
  T('raincoat',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_RAINCOAT',2,8); RK.Combat.addStatus(z,{type:'slow',strength:0.5,duration:3}); RK.Combat.addStatus(z,{type:'stun',strength:1,duration:3}); return {st:Object.keys(z.status), sh:Math.round(z.shieldHp), ok: !z.status.slow && !z.status.stun && z.shieldHp>0}; });
  T('frank',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_FRANK',2,8); RK.Combat.applyDamage(B,z,99999,{ignoreDef:true}); const a=!z.dying, hp=z.hp/z.maxHp; RK.Combat.applyDamage(B,z,99999,{ignoreDef:true}); return {first:a, hp, second:!!z.dying, ok: a && hp===0.5 && !!z.dying}; });
  T('wizard',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_WIZARD',2,8); let jump=0, px=z.x; CBT.step(B,6,()=>{ if(px-z.x>1.5) jump++; px=z.x; }); return {jump, ok: jump>=1}; });
  T('reaper',()=>{ const B=CBT.fresh(D); const u=CBT.put(B,'DEF_POT_SHIELD',2,3), up=CBT.put(B,'ATK_DONUT_KUMA',1,3); up.hp=up.maxHp*0.2; const z=CBT.z(B,'CB_REAPER',2,4.5); CBT.step(B,4); return {up:!!up.dying, main:u.hp<u.maxHp, ok: !!up.dying && u.hp<u.maxHp}; });
  T('builder',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BUILDER',2,8); let w=0; CBT.step(B,6,()=>{ w=Math.max(w,B.zombies.filter(o=>o.data.cb==='wall'&&!o.dying).length); }); return {w, ok: w>=1}; });
  T('wall-block',()=>{ const B=CBT.fresh(D); const s=CBT.put(B,'ATK_DONUT_KUMA',2,0); const wl=CBT.z(B,'CB_SANDWALL',2,4), z=CBT.z(B,'CB_DINO',2,6); z.data=Object.assign({},z.data,{speed:0,cb:null}); CBT.step(B,6); return {wall:Math.round(wl.hp), dino:z.hp===z.maxHp, ok: wl.hp<wl.maxHp && z.hp===z.maxHp}; });
  T('shark',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_SHARK',2,8); z.hp=z.maxHp*0.5; let d=0; const x0=z.x; CBT.step(B,2,()=>{ if(z.cbDive>0) d++; }); return {d, dx:+(x0-z.x).toFixed(2), ok: d>60}; });
  T('bunny',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BUNNY',2,8); const rows=new Set(); CBT.step(B,6,()=>rows.add(z.row)); return {rows:[...rows], ok: rows.size>=2}; });
  T('panda',()=>{ const B=CBT.fresh(D); const u=wall(B,2,2); u.hp=u.maxHp=5000; const z=CBT.z(B,'CB_PANDA',2,8); let roll=0; CBT.step(B,6,()=>{ if(z.cbRolling) roll++; }); return {roll, dmg:5000-Math.round(u.hp), ok: roll>30 && 5000-u.hp>=z.atk*2.5}; });
  T('lion',()=>{ const B=CBT.fresh(D); const u=shooter(B,2,2); const z=CBT.z(B,'CB_LION',2,5.5); let s=0; CBT.step(B,9,()=>{ if(u.status.slow) s++; }); return {s, ok: s>60}; });
  T('dino',()=>{ const B=CBT.fresh(D); const u=wall(B,2,3), u2=wall(B,1,3); const z=CBT.z(B,'CB_DINO',2,4.6); let st=0; CBT.step(B,8,()=>{ if(u2.status.stun) st++; }); return {st, ok: st>10}; });
  T('bee',()=>{ const B=CBT.fresh(D); const u=wall(B,2,4); const z=CBT.z(B,'CB_BEE',2,5); z.flying=false; let mx=0; CBT.step(B,6,()=>{ if(u.status.poison) mx=Math.max(mx,u.status.poison.strength); }); return {mx, ok: mx>=24}; });
  T('farmer',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_FARMER',2,8.5); let seed=0, grown=0; CBT.step(B,12,()=>{ seed=Math.max(seed,B.zombies.filter(o=>o.data.cb==='seed').length); grown=Math.max(grown,B.zombies.filter(o=>o.data.id==='CB_ZIGZAG').length); }); return {seed, grown, ok: seed>=1 && grown>=1}; });
  T('samurai',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_SAMURAI',2,8); CBT.step(B,3.2); const par=z.cbParry>0; const h=z.hp; RK.Combat.applyDamage(B,z,1000,{ignoreDef:true, source:{side:'bear', facing:1}}); return {par, dmg:Math.round(h-z.hp), ok: par && h-z.hp<=110}; });
  T('jiangshi',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_JIANGSHI',2,8); RK.Combat.addStatus(z,{type:'slow',strength:0.5,duration:3}); const x0=z.x; CBT.step(B,4); B.knock(z,2); return {slow:!!z.status.slow, moved:+(x0-z.x).toFixed(2), ok: !z.status.slow && x0-z.x>1.5}; });
  T('prisoner',()=>{ const B=CBT.fresh(D); const f=wall(B,2,4), bk=wall(B,2,3); const z=CBT.z(B,'CB_PRISONER',2,5.4); CBT.step(B,4); return {back:bk.hp<bk.maxHp, ok: bk.hp<bk.maxHp}; });
  T('kitsune',()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_KITSUNE',2,8.5); let f=0; CBT.step(B,5,()=>{ f=Math.max(f,B.zombies.filter(o=>o.data.id==='CB_FOXFAKE'&&!o.dying).length); }); CBT.step(B,10); return {f, after:B.zombies.filter(o=>o.data.id==='CB_FOXFAKE'&&!o.dying).length, ok: f===2}; });
  T('angel',()=>{ const B=CBT.fresh(D); const a=CBT.z(B,'CB_ANGEL',2,8.5), z=CBT.z(B,'CB_DINO',3,8.6); CBT.step(B,0.2); const dr=z.cbDR; z.hp=z.maxHp*0.5; RK.Combat.applyDamage(B,a,99999,{ignoreDef:true}); return {dr, hp:Math.round(z.hp/z.maxHp*100), ok: dr===0.3 && z.hp>z.maxHp*0.7}; });
  return out; })()"""), ('บอส', r"""(()=>{ const out={}; const T=(n,f)=>{ try{ out[n]=f(); }catch(e){ out[n]='ERR '+e.stack.slice(0,400);} };
  const D=['ATK_DONUT_KUMA','DEF_POT_SHIELD','CB_SLING','CB_BROOM'];
  RK.Data.cbBosses.forEach(id => T(id, () => { const B=CBT.fresh(D); const z=CBT.z(B,id,2,8.5);
     const rows=[0,1,2,3,4].filter(r=>B.zombiesInRow(r).includes(z));
     for (let r=0;r<5;r++) { const u=CBT.put(B,'ATK_DONUT_KUMA',r,1); }
     const h0=z.hp+z.armorHp; CBT.step(B,6); const hit=h0-(z.hp+z.armorHp);
     const sk=[...new Set(z.data.boss.phases.flatMap(p=>p.skills))]; const ran=[];
     sk.forEach(s=>{ B.bossSkill(z,s); ran.push(s); CBT.step(B,0.5); });
     CBT.step(B,3);
     return { span:z.data.span, rows, hit:Math.round(hit), ran, units:B.units.filter(u=>!u.dying).length, ok: rows.length===z.data.span && hit>0 && ran.length===sk.length }; }));
  T('egg-hatch', ()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BOSS_EGG',2,8); const n0=B.zombies.length; z.armorHp=1; RK.Combat.applyDamage(B,z,500,{ignoreDef:true}); CBT.step(B,0.1); return {hatched:z.cbHatched, kids:B.zombies.length-n0, ok: z.cbHatched && B.zombies.length-n0===6}; });
  T('king-chain', ()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BOSS_KING',2,8); const u=CBT.put(B,'CB_SLING',0,0); B.players[0].cd['CB_SLING']=20; B.bossSkill(z,'chain'); return {gone:!!u.dying, cd:B.players[0].cd['CB_SLING'], ok: !!u.dying && B.players[0].cd['CB_SLING']===0}; });
  T('vamp-night', ()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BOSS_VAMP',2,9.5); const u=CBT.put(B,'ATK_DONUT_KUMA',2,0); const r=u.data.range; const zz=CBT.z(B,'CB_DINO',2,0.5+r*0.8); zz.data=Object.assign({},zz.data,{speed:0,cb:null}); B.bossSkill(z,'night'); z.boss.skillT=999; u.b=B; u.data=Object.assign({},u.data,{atk:0}); const tgt=u.findTarget(B); CBT.step(B,8); const tgt2=u.findTarget(B); return {night: !tgt, after: !!tgt2, n:B.cbNight, zx:zz.x, zd:!!zz.dying, r, ux:u.x, ud:!!u.dying, ok: !tgt && !!tgt2}; });
  T('crush-column', ()=>{ const B=CBT.fresh(D); const z=CBT.z(B,'CB_BOSS_KING',2,3.0); const us=[0,1,2,3,4].map(r=>CBT.put(B,'DEF_POT_SHIELD',r,2)); us.forEach(u=>{u.shieldHp=0;}); z.boss.skillT=99; CBT.step(B,3); return {hit: us.filter(u=>u.hp<u.maxHp || u.dying).length, x:+z.x.toFixed(2), ok: us.filter(u=>u.hp<u.maxHp||u.dying).length===5}; });
  return out; })()""")):
            res = await pg.evaluate(js)
            for k, v in res.items(): rec(f'{tag} {k}', isinstance(v, dict) and v.get('ok'), v)
        # ---- stages / rewards / shop ----
        st = await pg.evaluate("""(()=>{ const D=RK.Data, ids=D.cbStages; const ds=ids.map(i=>D.stages[i].d); const inc=ds.every((d,i)=>!i||d>ds[i-1]);
          const bosses=ids.filter(i=>D.stages[i].boss).map(i=>D.stages[i].number); return { n:ids.length, inc, d0:ds[0], d30:ds[29], bosses } })()""")
        rec('30 ด่าน ความยากเพิ่มทุกด่าน · บอสทุก 5 ด่าน', st['n'] == 30 and st['inc'] and st['d30'] > 213 and st['bosses'] == [5,10,15,20,25,30], st)
        w = await pg.evaluate("""(()=>{ const sd=RK.Save.data; delete sd.characters.owned.CB_NET; const p0=RK.Eco.get('cbPaw'); const lockedB=RK.Data.cbUnlocked(6);
          RK.Engine.setScene(RK.Battle,{stageId:'CB-5', deck:RK.Save.deck.slice()}); const B=RK.Battle; B.state='play'; B.win(); RK.UI.closeModal();
          return { paw:RK.Eco.get('cbPaw')-p0, net:RK.Save.isOwned('CB_NET'), next:B.result.nextId, lockedB, open6:RK.Data.cbUnlocked(6), best:sd.cbEvent.best } })()""")
        rec('ชนะบอสด่าน 5 → ได้เหรียญอุ้งเท้า + ฮีโร่แมวสวิง · ปลดล็อกด่าน 6', w['paw'] >= 100 and w['net'] and w['next'] == 'CB-6' and not w['lockedB'] and w['open6'], w)
        sh = await pg.evaluate("""(()=>{ const sd=RK.Save.data; sd.cbGift=1; sd.cur.cbPaw=5000; sd.cur.gold=9e6; const id='CB_COW'; delete sd.characters.owned[id]; const S=RK.Scenes.catbeach;
          RK.UI.mute=true; RK.Engine.setScene(S,{tab:1}); S.page=1; RK.Engine.render(); const f0=sd.characters.fragments.ATK_DONUT_KUMA||0;
          const item=RK.Data.cbShop.find(x=>x.key==='frag30'); for(let i=0;i<12;i++){ RK.Eco.spend('cbPaw',item.paw); RK.Eco.grant(item.give()); }
          return { paw:sd.cur.cbPaw, owned:RK.Save.isOwned(id) } })()""")
        await pg.evaluate("RK.UI.mute=false; RK.Scenes.catbeach.tab=1; RK.Scenes.catbeach.page=1; RK.Engine.render(); 1"); await pg.wait_for_timeout(150)
        # tap "แลก 400" on the COW card (page 2 index 3 → x 40+3*402, y 186) 
        await pg.wait_for_timeout(300); await pg.evaluate('RK.UI.closeModal(); RK.Engine.render(); 1'); await pg.mouse.click(40 + 3*402 + 130, 186 + 280); await pg.wait_for_timeout(200)
        cow = await pg.evaluate("[RK.Save.isOwned('CB_COW'), RK.Save.data.cur.cbPaw]"); await pg.evaluate("RK.UI.closeModal(); 1")
        rec('แลกฮีโร่ด้วยเหรียญอุ้งเท้า (กดปุ่มจริง) · ซื้อเศษได้ไม่จำกัด (12 ครั้ง)', cow[0] and cow[1] == sh['paw'] - 400 and sh['paw'] == 5000 - 12 * 25, {'shop': sh, 'cow': cow})
        await pg.evaluate("RK.Scenes.catbeach.tab=3; RK.Scenes.catbeach.page=0; RK.Engine.render(); 1"); await pg.wait_for_timeout(150)
        f0 = await pg.evaluate("RK.Save.data.characters.fragments[Object.keys(RK.Data.characters).filter(id=>id!=='FACTORY'&&RK.Save.isOwned(id))[0]]||0")
        await pg.mouse.click(56 + 96 + 70, 552 + 66 + 18); await pg.wait_for_timeout(150)
        f1 = await pg.evaluate("RK.UI.closeModal(); RK.Save.data.characters.fragments[Object.keys(RK.Data.characters).filter(id=>id!=='FACTORY'&&RK.Save.isOwned(id))[0]]||0")
        rec('ร้านแลก: เลือกซื้อเศษตัวละครที่มี ×10 (กดปุ่มจริง)', f1 - f0 == 10, [f0, f1])
        # ---- lobby sign → loading → hub ----
        await pg.evaluate("RK.Engine.manualStepping=false; RK.Engine.setScene(RK.Scenes.lobby); 1")
        await pg.wait_for_function("RK.Scenes.lobbySign()===0", timeout=9000); await pg.wait_for_timeout(100)
        await pg.mouse.click(395, 330); await pg.wait_for_timeout(300)
        ld = await pg.evaluate("RK.Engine.scene===RK.Scenes.cbLoading"); await pg.screenshot(path='/tmp/cb_loading.png')
        await pg.wait_for_function("RK.Engine.scene===RK.Scenes.catbeach", timeout=8000)
        rec('ป้ายอีเว้นท์หน้าเมนู → หน้าโหลดดิ้ง → หน้าอีเว้นท์', ld, ld)
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close()
    print(f'{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
