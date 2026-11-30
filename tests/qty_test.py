"""Multi-level upgrade (+1/+5/+10/MAX) and shop quantity picker."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1672, 'height': 941}); errs = []; ok_all = True
        pg.on('pageerror', lambda e: errs.append(str(e)))
        def rec(name, ok, d=''):
            nonlocal ok_all; ok_all &= bool(ok); print('PASS' if ok else 'FAIL', name, d)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        ev = pg.evaluate
        await ev("RK.Engine.manualStepping=true; RK.Save.data.cur.gold=100000; RK.Save.data.mats.cookie=500; RK.Save.data.mats.honey=50")
        await ev("RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:0}); RK.Engine.render()")
        # tap +5 chip (2nd chip) then Upgrade then confirm
        g0 = await ev("RK.Save.data.cur.gold"); c0 = await ev("RK.Save.data.mats.cookie")
        plan = await ev("JSON.stringify(RK.Prog.levelPlan('ATK_DONUT_KUMA',5))")
        await ev("RK.Engine.tap(1120+10+122+50, 290+46+25); RK.Engine.render(); RK.Engine.tap(1120+80+170, 790+45); RK.Engine.render(); const b=RK.UI.modal._btns.find(b=>b.label==='ยืนยัน'); RK.Engine.tap(b.x+5,b.y+5)")
        lv = await ev("RK.Save.char('ATK_DONUT_KUMA').level"); pl = json.loads(plan)
        rec('อัปเลเวล +5 ทีเดียว (ราคารวมถูกต้อง)', lv == 6 and g0 - await ev("RK.Save.data.cur.gold") == pl['cost']['gold'] and c0 - await ev("RK.Save.data.mats.cookie") == pl['cost']['cookie'], f"Lv1→{lv}, ทอง -{pl['cost']['gold']}")
        await ev("RK.Engine.tap(1120+10+122*3+50, 290+46+25); RK.Engine.render(); RK.Engine.tap(1120+80+170, 790+45); RK.Engine.render(); const b=RK.UI.modal._btns.find(b=>b.label==='ยืนยัน'); RK.Engine.tap(b.x+5,b.y+5)")
        lv = await ev("RK.Save.char('ATK_DONUT_KUMA').level"); cap = await ev("RK.Prog.maxLevel(RK.Save.char('ATK_DONUT_KUMA').star)")
        rec('ปุ่ม MAX อัปจนเต็มเลเวลสูงสุดของดาว', lv == cap, f'Lv {lv}/{cap}')
        await ev("RK.Save.char('ATK_DONUT_KUMA').level=1; RK.Save.data.cur.gold=500; RK.Save.data.mats.cookie=500")
        n = await ev("RK.Prog.maxAffordableLevels('ATK_DONUT_KUMA')"); await ev("RK.Prog.doLevels('ATK_DONUT_KUMA', 10)")
        rec('เงินไม่พอสำหรับ +10 → ไม่หักเลย', await ev("RK.Save.char('ATK_DONUT_KUMA').level") == 1 and await ev("RK.Save.data.cur.gold") == 500, f'พออัปได้ {n} เลเวล')
        # shop quantity
        await ev("RK.Save.data.cur.gold=100000; RK.Save.data.traps={}; RK.Save.data.towns.unlocked=[1,2,3]")
        await ev("RK.Scenes.confirmBuy({key:'tr_TRAP_FRYING_PAN',type:'trap',id:'TRAP_FRYING_PAN',qty:3,price:80,cur:'gold'}); RK.Engine.render()")
        # press + three times, then +10
        await ev("""(()=>{const m=RK.UI.modal, f=l=>m._areas.find(a=>a.label===l)||null; return m._areas.length})()""")
        res = await ev("""(()=>{const m=RK.UI.modal; const cx=836, y=(941-600)/2+20+320; const tap=(x)=>{RK.Engine.tap(x,y+30); RK.Engine.render();};
          tap(cx-20+40); tap(cx-20+40); tap(cx+70+55); const n=m._qty.n; const g=RK.Save.data.cur.gold; const b=m._btns.find(b=>b.label==='ซื้อ'); RK.Engine.tap(b.x+5,b.y+5);
          return JSON.stringify({n, spent:g-RK.Save.data.cur.gold, bag:RK.Save.data.traps.TRAP_FRYING_PAN})})()""")
        r = json.loads(res)
        rec('ร้านค้า: ปรับจำนวน + / +10 แล้วซื้อทีเดียว', r['n'] == 13 and r['spent'] == 13 * 80 and r['bag'] == 39, res)
        await ev("RK.UI.closeModal(); RK.UI.popupQueue=[]; RK.Save.data.cur.gold=1000; RK.Scenes.confirmBuy({key:'material0',type:'material',id:'cookie',qty:10,price:250,cur:'gold'}); RK.Engine.render()")
        res = await ev("""(()=>{const m=RK.UI.modal; const cx=836, y=(941-600)/2+20+320; RK.Engine.tap(cx+190+65,y+30); RK.Engine.render(); const n=m._qty.n; const c=RK.Save.data.mats.cookie||0; const b=m._btns.find(b=>b.label==='ซื้อ'); RK.Engine.tap(b.x+5,b.y+5); return JSON.stringify({n, gold:RK.Save.data.cur.gold, got:RK.Save.data.mats.cookie-c})})()""")
        r = json.loads(res)
        rec('ปุ่ม MAX = จำนวนที่เงินพอ (ทอง 1000 / ชุดละ 250 → 4 ชุด)', r['n'] == 4 and r['gold'] == 0 and r['got'] == 40, res)
        await ev("RK.UI.closeModal(); RK.UI.popupQueue=[]; RK.Save.data.cur.gold=100000; RK.Save.data.shop.bought={}")
        res = await ev("""(()=>{RK.Scenes.buyItem({key:'fr_X',type:'fragment',id:'FRAG_ATK_DONUT_KUMA',qty:10,price:800,cur:'gold',limit:5}, null, 9); RK.UI.closeModal(); RK.UI.popupQueue=[]; return JSON.stringify({bought:RK.Save.data.shop.bought.fr_X, frag:RK.Save.data.characters.fragments.ATK_DONUT_KUMA})})()""")
        r = json.loads(res)
        rec('จำนวนเกินลิมิต → ซื้อได้แค่ตามลิมิต (5)', r['bought'] == 5, res)
        await ev("RK.Scenes.confirmBuy({key:'tr_TRAP_NET',type:'trap',id:'TRAP_NET',qty:2,price:120,cur:'gold'}); RK.UI.modal._qty.n=7; RK.Engine.render()")
        await pg.screenshot(path='/tmp/qty_shop.png')
        await ev("RK.UI.closeModal(); RK.Save.char('ATK_DONUT_KUMA').level=3; RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:0}); RK.Scenes.detail.lvN=10; RK.Engine.render()")
        await pg.screenshot(path='/tmp/qty_level.png')
        rec('ไม่มี JS error', not errs, errs[:2]); await b.close(); sys.exit(0 if ok_all else 1)
asyncio.run(main())
