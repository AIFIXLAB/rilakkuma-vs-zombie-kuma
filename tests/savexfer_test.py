"""Move a save PC → iPad (v1.4.3): 6-digit code (random or the player's own fixed number) over the live link, the
receiving device sees a summary and must confirm; plus save-file download/open. Two separate browser contexts =
two devices with separate storage."""
import asyncio, json, sys
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else '8765'
URL = f'http://localhost:{PORT}/index.html?net=local'
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await br.new_context(viewport={'width': 1672, 'height': 941}, accept_downloads=True)   # BroadcastChannel needs one context; storage separated below
        PC = await ctx.new_page(); errs = []
        PC.on('pageerror', lambda e: errs.append(str(e)))
        await PC.goto(URL); await PC.wait_for_function('window.RK_READY===true', timeout=60000)
        await PC.add_script_tag(path='/home/claude/tests/harness.js')
        await PC.evaluate("TB.setup(5); const sd=RK.Save.data; sd.profile.name='คอมของฉัน'; sd.profile.level=20; sd.cur.gold=133300; sd.cur.gems=480; RK.Save.save('t'); 1")
        pc_sum = await PC.evaluate("JSON.stringify(RK.SaveXfer.summary())")
        # the "iPad": same origin would share localStorage, so it keeps its own save in memory only (we never reload it)
        PAD = await ctx.new_page(); PAD.on('pageerror', lambda e: errs.append(str(e)))
        await PAD.goto(URL); await PAD.wait_for_function('window.RK_READY===true', timeout=60000)
        await PAD.evaluate("RK.Save.save = () => true; RK.Save.data = RK.Save._fresh(); RK.Save.data.profile.name='ไอแพด'; RK.Save.hasSave=false; RK.Engine.setScene(RK.Scenes.title); 1")
        await PAD.wait_for_timeout(300); await PAD.screenshot(path='/tmp/xf_title.png')
        # PC: settings → move save → set own code 246810 → start
        await PC.evaluate("RK.Engine.setScene(RK.Scenes.lobby); RK.Scenes.openSettings(); 1"); await PC.wait_for_timeout(200)
        await PC.screenshot(path='/tmp/xf_settings.png')
        await PC.evaluate("RK.UI.closeModal(); RK.Engine.setScene(RK.Scenes.saveXfer,{tab:1}); 1"); await PC.wait_for_timeout(200)
        rnd = await PC.evaluate("RK.Save.data.settings.xferCode")
        await PC.mouse.click(836, 583); await PC.wait_for_timeout(250)   # ✏️ ตั้งรหัสเอง
        await PC.keyboard.press('Control+A'); await PC.keyboard.type('246810'); await PC.keyboard.press('Enter'); await PC.wait_for_timeout(200)
        own = await PC.evaluate("RK.Save.data.settings.xferCode")
        rec('รหัส 6 หลัก: สุ่มให้อัตโนมัติ และตั้งเลขเองได้ (จำไว้ใช้ครั้งต่อไป)', len(rnd) == 6 and rnd.isdigit() and own == '246810', f'สุ่ม {rnd} → ตั้งเอง {own}')
        await PC.mouse.click(1182, 583); await PC.wait_for_timeout(400)   # ▶ เริ่มส่งเซฟ
        await PC.screenshot(path='/tmp/xf_send.png')
        st = await PC.evaluate("[RK.Net.state, RK.SaveXfer.status]")
        rec('กดเริ่มส่งเซฟ → เปิดรหัสรอเครื่องปลายทาง', st[0] == 'hosting', st)
        # iPad: title button → receive tab → type the code
        await PAD.mouse.click(1475, 59); await PAD.wait_for_timeout(250)
        await PAD.mouse.click(1030, 140); await PAD.wait_for_timeout(250)   # tab "รับตรง"
        sc = await PAD.evaluate("[RK.Engine.scene===RK.Scenes.saveXfer, RK.Scenes.saveXfer.tab]")
        await PAD.mouse.click(836, 380); await PAD.wait_for_timeout(250)
        await PAD.keyboard.type('246810'); await PAD.keyboard.press('Enter'); await PAD.wait_for_timeout(1500)
        got = await PAD.evaluate("JSON.stringify(RK.SaveXfer.got && RK.SaveXfer.got.info)")
        await PAD.screenshot(path='/tmp/xf_recv.png')
        rec('iPad: ปุ่มหน้าแรก → ใส่รหัส → ได้รับเซฟ เห็นสรุปก่อนยืนยัน', sc == [True, 2] and got and json.loads(got) == json.loads(pc_sum), got)
        before = await PAD.evaluate("RK.Save.data.profile.name")
        await PAD.mouse.click(1030, 625); await PAD.wait_for_timeout(1200)   # ✓ โหลดเซฟนี้
        after = await PAD.evaluate("JSON.stringify([RK.Save.data.profile.name, RK.Save.data.profile.level, RK.Save.data.cur.gold, Object.keys(RK.Save.data.characters.owned).length, RK.Engine.scene===RK.Scenes.lobby])")
        a = json.loads(after); ps = json.loads(pc_sum)
        rec('ยืนยันแล้ว iPad ได้เซฟเดียวกับคอมทุกค่า → เข้าเมนูหลัก', before == 'ไอแพด' and a[:4] == [ps['name'], ps['level'], ps['gold'], ps['chars']] and a[4], after)
        await PC.wait_for_timeout(600)
        done = await PC.evaluate("[RK.SaveXfer.done, RK.SaveXfer.status, RK.Net.state]")
        rec('คอมขึ้น "ส่งเซฟสำเร็จ" และปิดการเชื่อมต่อ', done[0] and done[2] == 'idle', done)
        await PC.screenshot(path='/tmp/xf_done.png')
        # wrong code
        await PAD.evaluate("RK.Engine.setScene(RK.Scenes.saveXfer,{tab:2}); RK.SaveXfer.start('recv','999999'); 1"); await PAD.wait_for_timeout(4800)
        wr = await PAD.evaluate("[RK.SaveXfer.err, RK.SaveXfer.status]")
        rec('ใส่รหัสผิด → แจ้งว่าไม่พบ', wr[0] and 'ไม่พบ' in wr[1], wr)
        # file: download on PC, open on iPad
        await PC.bring_to_front()
        await PC.evaluate("RK.Engine.setScene(RK.Scenes.saveXfer,{tab:3}); RK.Engine.render(); 1"); await PC.wait_for_timeout(300)
        async with PC.expect_download() as dl:
            await PC.mouse.click(500, 365)
        d = await dl.value; path = '/tmp/xf_save.txt'; await d.save_as(path)
        await PAD.bring_to_front()
        await PAD.evaluate("RK.Save.data = RK.Save._fresh(); RK.Engine.setScene(RK.Scenes.saveXfer,{tab:3}); RK.Engine.render(); 1"); await PAD.wait_for_timeout(300)
        await PAD.mouse.click(1170, 365); await PAD.wait_for_timeout(300)   # 📂 เปิดไฟล์เซฟ → the game creates its file input (picker opens on release)
        await PAD.set_input_files('input[type=file]', path); await PAD.wait_for_timeout(600)
        await PAD.screenshot(path='/tmp/xf_file.png')
        ok = await PAD.evaluate("(()=>{ const b=(RK.UI.modal&&RK.UI.modal.buttons||[]).find(x=>x.label==='โหลดเซฟนี้'); if(!b) return 'no modal'; b.action(); RK.UI.closeModal(); return 1 })()")
        await PAD.wait_for_timeout(300)
        fl = await PAD.evaluate("[RK.Save.data.profile.name, RK.Save.data.profile.level]")
        rec('บันทึกเซฟเป็นไฟล์ (คอม) → เปิดไฟล์ (iPad) → ยืนยัน → ได้เซฟเดียวกัน', d.suggested_filename.endswith('.txt') and fl == [ps['name'], ps['level']], f'{d.suggested_filename} {ok} {fl}')
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
