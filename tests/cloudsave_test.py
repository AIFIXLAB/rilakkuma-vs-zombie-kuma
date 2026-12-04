"""Cloud save with Vercel Blob (v1.4.4): PC saves under its 6-digit code → a fresh iPad (separate browser storage) types
the code on the title screen → summary → confirm → same save. The iPad can then update the same code (same key comes
with the save); a stranger cannot overwrite it; clear messages when Blob is not set up / not on the Vercel site.
Server: tests/cloud_server.mjs runs the real api/cloudsave.js with an in-memory Blob stand-in."""
import asyncio, json, sys, urllib.request
from playwright.async_api import async_playwright
PORT, NOSTORE, STATIC = (sys.argv[1:4] + ['8770', '8771', '8765'][len(sys.argv[1:4]):])
R = []
def rec(n, ok, d=''): R.append(bool(ok)); print('PASS' if ok else 'FAIL', n, '—', d, flush=True)
async def open_game(br, port, setup):
    ctx = await br.new_context(viewport={'width': 1672, 'height': 941}); pg = await ctx.new_page(); pg._errs = []
    pg.on('pageerror', lambda e: pg._errs.append(str(e)))
    await pg.goto(f'http://localhost:{port}/index.html'); await pg.wait_for_function('window.RK_READY===true', timeout=60000)
    if setup: await pg.add_script_tag(path='/home/claude/tests/harness.js'); await pg.evaluate(setup)
    return pg
async def wait_cloud(pg):
    for _ in range(50):
        if not await pg.evaluate('RK.Cloud.busy'): return
        await pg.wait_for_timeout(100)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        PC = await open_game(br, PORT, "TB.setup(5); const sd=RK.Save.data; sd.profile.name='คอมของฉัน'; sd.profile.level=20; sd.cur.gold=133300; sd.cur.gems=480; RK.Save.save('t'); 1")
        await PC.evaluate("RK.Engine.setScene(RK.Scenes.saveXfer,{}); 1"); await PC.wait_for_timeout(200)
        await PC.mouse.click(836, 505); await PC.wait_for_timeout(250)   # ✏️ ตั้งรหัสเอง
        await PC.keyboard.press('Control+A'); await PC.keyboard.type('520520'); await PC.keyboard.press('Enter'); await PC.wait_for_timeout(150)
        await PC.mouse.click(1182, 505); await PC.wait_for_timeout(200); await wait_cloud(PC)   # ☁ บันทึกเซฟขึ้นเว็บ
        await PC.screenshot(path='/tmp/cs_pc.png')
        st = await PC.evaluate("[RK.Save.data.settings.xferCode, RK.Cloud.status, !!RK.Save.data.settings.cloudSavedAt]")
        mem = json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/__mem').read())
        rec('คอม: ตั้งรหัสเอง 520520 → บันทึกเซฟขึ้นเว็บ (Blob แบบ private)', st[0] == '520520' and st[1].startswith('✅') and st[2] and 'rkz-saves/520520.json' in mem['keys'], f'{st[1]} · {mem["keys"]}')
        pc_sum = json.loads(await PC.evaluate("JSON.stringify(RK.SaveXfer.summary())"))
        # a brand-new iPad (own storage): title screen button → type the code → confirm
        PAD = await open_game(br, PORT, None)
        await PAD.evaluate("RK.Engine.setScene(RK.Scenes.title); 1"); await PAD.wait_for_timeout(300)
        fresh = await PAD.evaluate("RK.Save.data.profile.level")
        await PAD.mouse.click(1475, 59); await PAD.wait_for_timeout(250)
        await PAD.mouse.click(836, 648); await PAD.wait_for_timeout(250)   # ⬇ โหลดเซฟด้วยรหัส
        await PAD.keyboard.type('520520'); await PAD.keyboard.press('Enter'); await PAD.wait_for_timeout(300); await wait_cloud(PAD)
        got = await PAD.evaluate("JSON.stringify(RK.Cloud.got && RK.Cloud.got.info)")
        await PAD.screenshot(path='/tmp/cs_pad.png')
        rec('iPad เครื่องใหม่: หน้าแรก → ใส่รหัส → เห็นสรุปเซฟก่อนยืนยัน', fresh == 1 and got and json.loads(got) == pc_sum, got)
        await PAD.mouse.click(1030, 630); await PAD.wait_for_timeout(500)   # ✓ โหลดเซฟนี้
        a = json.loads(await PAD.evaluate("JSON.stringify([RK.Save.data.profile.name, RK.Save.data.profile.level, RK.Save.data.cur.gold, Object.keys(RK.Save.data.characters.owned).length, RK.Engine.scene===RK.Scenes.lobby])"))
        rec('ยืนยัน → iPad ได้เซฟเดียวกับคอมทุกค่า → เข้าเมนู', a[:4] == [pc_sum['name'], pc_sum['level'], pc_sum['gold'], pc_sum['chars']] and a[4], a)
        await PAD.reload(); await PAD.wait_for_function('window.RK_READY===true', timeout=60000)
        kept = await PAD.evaluate("[RK.Save.data.profile.name, RK.Save.data.profile.level]")
        rec('ปิด/เปิดเว็บใหม่บน iPad เซฟยังอยู่', kept == [pc_sum['name'], pc_sum['level']], kept)
        # iPad plays on, then saves back under the same code (key travelled with the save) → PC loads the newer save
        await PAD.evaluate("RK.Save.data.cur.gold = 222222; RK.Save.save('t'); RK.Engine.setScene(RK.Scenes.saveXfer,{}); RK.Cloud.upload(RK.Save.data.settings.xferCode); 1"); await PAD.wait_for_timeout(200); await wait_cloud(PAD)
        up = await PAD.evaluate("[RK.Save.data.settings.xferCode, RK.Cloud.status]")
        await PC.evaluate("RK.Cloud.load('520520'); 1"); await PC.wait_for_timeout(200); await wait_cloud(PC)
        back = await PC.evaluate("RK.Cloud.got && RK.Cloud.got.info.gold")
        rec('iPad บันทึกทับรหัสเดิมได้ → คอมโหลดเซฟล่าสุดกลับได้ (ซิงค์ไปกลับ)', up[0] == '520520' and up[1].startswith('✅') and back == 222222, f'{up} → คอมเห็นทอง {back}')
        await PC.evaluate("RK.Cloud.got=null; 1")
        # a stranger tries the same code
        X3 = await open_game(br, PORT, None)
        await X3.evaluate("RK.Engine.setScene(RK.Scenes.saveXfer,{}); RK.Cloud.upload('520520'); 1"); await X3.wait_for_timeout(200); await wait_cloud(X3)
        t = await X3.evaluate("RK.Cloud.status"); still = json.loads(urllib.request.urlopen(f'http://localhost:{PORT}/api/cloudsave?code=520520').read())['info']['gold']
        rec('คนอื่นใช้รหัสเดียวกันเขียนทับไม่ได้ (เซฟเดิมไม่เสีย)', 'มีคนใช้แล้ว' in t and still == 222222, t)
        await X3.evaluate("RK.Cloud.load('000001'); 1"); await X3.wait_for_timeout(200); await wait_cloud(X3)
        rec('รหัสที่ไม่มี → แจ้งไม่พบ', 'ไม่พบ' in await X3.evaluate('RK.Cloud.status'), await X3.evaluate('RK.Cloud.status'))
        # Blob not connected yet / played somewhere without the API
        N = await open_game(br, NOSTORE, None); await N.evaluate("RK.Cloud.upload('111111'); 1"); await N.wait_for_timeout(200); await wait_cloud(N)
        ns = await N.evaluate('RK.Cloud.status')
        S = await open_game(br, STATIC, None); await S.evaluate("RK.Cloud.load('111111'); 1"); await S.wait_for_timeout(200); await wait_cloud(S)
        ss = await S.evaluate('RK.Cloud.status')
        rec('ยังไม่เปิด Blob / เปิดเกมนอกเว็บ Vercel → บอกวิธีแก้ชัดเจน', 'Blob' in ns and 'Vercel' in ss, f'{ns} | {ss}')
        errs = PC._errs + PAD._errs + X3._errs + N._errs + S._errs
        rec('ไม่มี JS error', not errs, errs[:3])
        await br.close(); print(f'\n{sum(R)}/{len(R)} passed'); sys.exit(0 if all(R) else 1)
asyncio.run(main())
