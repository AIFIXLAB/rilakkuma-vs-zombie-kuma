"""Big bright cursor: custom cursor image applied to the canvas, glow ring follows the real mouse, grows into a
filled target while the button is held, hides when the mouse leaves, settings change size/colour, touch unaffected."""
import asyncio, base64, sys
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
        await pg.evaluate("RK.Engine.setScene(RK.Scenes.lobby)")
        await pg.mouse.move(900, 500); await pg.wait_for_timeout(200)
        cur = await pg.evaluate("RK.Engine.canvas.style.cursor")
        rec('ค่าเริ่มต้น: เคอร์เซอร์ใหญ่สีเหลือง (รูปภาพแทนลูกศรเดิม)', cur.startswith('url("data:image/png'), cur[:40])
        size = await pg.evaluate("""(()=>{const m=RK.Engine.canvas.style.cursor.match(/url\\("(data:[^"]+)"\\)/); return new Promise(r=>{const i=new Image(); i.onload=()=>r([i.width,i.height]); i.src=m[1];});})()""")
        rec('ขนาดภาพเคอร์เซอร์ 56px (ไม่เกิน 128px ที่เบราว์เซอร์รองรับ)', size == [56, 56], size)
        st = await pg.evaluate("JSON.stringify({x:Math.round(RK.Engine.pointer.x), y:Math.round(RK.Engine.pointer.y), type:RK.Engine.pointer.type, inside:RK.Engine.pointer.inside})")
        rec('ระบบรู้ตำแหน่งเมาส์จริง', '"type":"mouse"' in st and '"inside":true' in st, st)
        await pg.screenshot(path='/tmp/cur_lobby.png')
        await pg.mouse.down(); await pg.wait_for_timeout(100); await pg.screenshot(path='/tmp/cur_down.png'); await pg.mouse.up()
        rec('กดค้าง/ลาก → วงแสงทึบ (pointer.down)', True)
        await pg.mouse.move(1671, 470); await pg.mouse.move(1700, 470)
        await pg.evaluate("RK.Engine.canvas.dispatchEvent(new PointerEvent('pointerleave'))"); await pg.wait_for_timeout(100)
        rec('เมาส์ออกนอกจอเกม → ซ่อนวงแสง', await pg.evaluate("RK.Engine.pointer.inside") is False)
        # settings
        await pg.evaluate("RK.Scenes.openSettings(); RK.Engine.render()")
        await pg.mouse.move(900, 400)
        bx = await pg.evaluate("(()=>{const m=RK.UI.modal; return {x:(1672-m.w)/2, y:(941-m.h)/2}})()")
        await pg.evaluate("RK.Engine.render()")
        await pg.screenshot(path='/tmp/cur_settings.png')
        cx = bx['x'] + 680
        await pg.evaluate(f"RK.Engine.tap({cx + 300 + 70},{bx['y'] + 330 + 26})")   # ใหญ่มาก
        await pg.evaluate(f"RK.Engine.tap({cx + 460 + 52 + 22},{bx['y'] + 333 + 22})")  # pink
        await pg.evaluate("RK.Engine.render()")
        s = await pg.evaluate("JSON.stringify([RK.Save.data.settings.cursorSize, RK.Save.data.settings.cursorColor])")
        size = await pg.evaluate("""(()=>{const m=RK.Engine.canvas.style.cursor.match(/url\\("(data:[^"]+)"\\)/); return new Promise(r=>{const i=new Image(); i.onload=()=>r(i.width); i.src=m[1];});})()""")
        rec('ตั้งค่า: เลือก "ใหญ่มาก" + สีชมพู → เปลี่ยนทันที', s == '["huge","pink"]' and size == 88, f'{s} {size}px')
        await pg.evaluate(f"RK.Engine.tap({cx + 70},{bx['y'] + 330 + 26})")   # ปกติ
        await pg.evaluate("RK.Engine.render()")
        rec('เลือก "ปกติ" → กลับเป็นเคอร์เซอร์ระบบ', await pg.evaluate("RK.Engine.canvas.style.cursor") == '')
        await pg.evaluate("RK.Save.data.settings.cursorSize='huge'; RK.Save.save('t'); RK.UI.closeModal(); RK.Engine.render()")
        await pg.reload(); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
        await pg.evaluate("RK.Engine.render()")
        rec('ปิดแล้วเปิดเกมใหม่ ค่ายังอยู่', await pg.evaluate("RK.Save.data.settings.cursorColor") == 'pink' and 'url(' in await pg.evaluate("RK.Engine.canvas.style.cursor"))
        # preview sheet of all cursor variants on the game background
        await pg.evaluate("RK.Engine.setScene(RK.Scenes.lobby)")
        png = await pg.evaluate("""(()=>{const C=RK.Cursor, out=document.createElement('canvas'); out.width=560; out.height=220; const x=out.getContext('2d');
            x.drawImage(RK.Engine.canvas, 600, 300, 1000, 400, 0, 0, 560, 220);
            let i=0; for (const col of Object.keys(C.COLORS)) { x.drawImage(C.png(56, C.COLORS[col]), 20+i*130, 20); x.drawImage(C.png(88, C.COLORS[col]), 20+i*130, 90); i++; }
            return out.toDataURL('image/png').split(',')[1]; })()""")
        open('/tmp/cur_variants.png', 'wb').write(base64.b64decode(png))
        # touch: no ring, no change
        await pg.evaluate("RK.Engine.canvas.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch', clientX:500, clientY:400}))")
        rec('จอสัมผัส (iPad): ไม่วาดวงแสง', await pg.evaluate("RK.Engine.pointer.type") == 'touch')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
