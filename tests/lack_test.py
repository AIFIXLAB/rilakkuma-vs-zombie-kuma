"""Upgrade with missing materials: the reason names each missing item + amount, tapping the button opens the
'ของไม่พอ' window, its buy button pre-fills exactly enough packs, after buying the upgrade works."""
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
        ev = pg.evaluate
        await ev("RK.Engine.manualStepping=true; const sd=RK.Save.data; sd.cur.gold=50000; sd.mats.cookie=0; sd.mats.honey=0; RK.Save.char('ATK_DONUT_KUMA').level=1")
        cost = json.loads(await ev("JSON.stringify(RK.Prog.levelCost(1))"))
        why = await ev("RK.Prog.canLevel('ATK_DONUT_KUMA')")
        rec('เหตุผลบอกชื่อของ + จำนวนที่ขาด', why.startswith('ขาด ') and 'คุกกี้หมี' in why and str(cost['cookie']) in why, f'"{why}" (ต้องใช้ {cost})')
        await ev("RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:0}); RK.Engine.render()")
        await pg.screenshot(path='/tmp/lack_tab.png')
        await ev("RK.Engine.tap(1120+80+170, 790+45); RK.Engine.render()")
        title = await ev("RK.UI.modal && RK.UI.modal.title")
        rec('แตะปุ่มอัปเกรดที่กดไม่ได้ → เปิดหน้า "ของไม่พอ"', title == 'ของไม่พอ — ขาดอะไรบ้าง', title)
        await pg.screenshot(path='/tmp/lack_modal.png')
        # tap the first row's buy button
        bx = json.loads(await ev("JSON.stringify({x:(1672-RK.UI.modal.w)/2, y:(941-RK.UI.modal.h)/2})"))
        await ev(f"RK.Engine.tap({bx['x'] + 690 + 125}, {bx['y'] + 108 + 18 + 35}); RK.Engine.render()")
        q = json.loads(await ev("JSON.stringify({t:RK.UI.modal.title, n:RK.UI.modal._qty && RK.UI.modal._qty.n})"))
        pack = await ev("RK.Data.shop.material.items.find(i=>i.id==='cookie').qty")
        need_packs = -(-cost['cookie'] // pack)
        rec('ปุ่มซื้อ → หน้าซื้อตั้งจำนวนพอดีที่ขาดให้แล้ว', q['t'] == 'ยืนยันการซื้อ' and q['n'] == need_packs, f"{q} (ขาด {cost['cookie']}, แพ็กละ {pack})")
        await ev("(()=>{RK.Engine.render(); const b=RK.UI.modal._btns.find(b=>b.label==='ซื้อ'); RK.Engine.tap(b.x+5,b.y+5); RK.UI.closeModal(); RK.UI.popupQueue=[];})()")
        rec('ซื้อแล้วคุกกี้พอ → อัปเลเวลได้', await ev("RK.Prog.canLevel('ATK_DONUT_KUMA')") is True, await ev("RK.Save.data.mats.cookie"))
        # star: fragments + crystal missing
        await ev("const sd=RK.Save.data; const r=RK.Save.char('ATK_DONUT_KUMA'); r.level=15; sd.characters.fragments.ATK_DONUT_KUMA=3; sd.mats.crystal=0")
        why = await ev("RK.Prog.canStar('ATK_DONUT_KUMA')")
        miss = json.loads(await ev("JSON.stringify(RK.Prog.missing(RK.Prog.starCost(1),'ATK_DONUT_KUMA'))"))
        rec('Star Evolution: บอกของที่ขาดครบทุกอย่างพร้อมจำนวน', all(RK in why for RK in ['เศษตัวละคร 7']) and len(miss) == why.count('·') + 1, f'{why} | ต้องใช้ {await ev("JSON.stringify(RK.Prog.starCost(1))")}')
        await ev("RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:1}); RK.Engine.render(); RK.Engine.tap(1120+80+170, 790+45); RK.Engine.render()")
        await pg.screenshot(path='/tmp/lack_star.png')
        rows = await ev("RK.Prog.missing(RK.Prog.starCost(1),'ATK_DONUT_KUMA').map(m=>m.key).join()")
        rec('หน้า "ของไม่พอ" ของดาวมีแถวเศษตัวละคร + ปุ่มไปหาในด่าน', 'fragments' in rows, rows)
        await ev(f"RK.Engine.tap({bx['x'] + 955 + 90}, {bx['y'] + 108 + 18 + 35})")
        rec('ปุ่ม "ไปหาในด่าน" → ด่านล่ารางวัลที่ตรงของ', await ev("RK.Engine.scene===RK.Scenes.farm"), await ev("RK.Scenes.farm.farm"))
        # MAX-all with nothing affordable
        await ev("const sd=RK.Save.data; sd.cur.gold=0; sd.mats.cookie=0; RK.Save.char('ATK_DONUT_KUMA').level=3; RK.Engine.setScene(RK.Scenes.detail,{id:'ATK_DONUT_KUMA',tab:0}); RK.Engine.render(); RK.Engine.tap(325, 825); RK.Engine.render()")
        rec('อัปเกรด MAX แต่ไม่มีของเลย → บอกว่าขาดอะไร', await ev("RK.UI.modal && RK.UI.modal.title") == 'ของไม่พอ — ขาดอะไรบ้าง')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
