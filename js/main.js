// ===== Boot =====
(function () {
  const E = RK.Engine;
  const Loading = {
    p: 0,
    render(ctx) {
      if (RK.Assets.images.BG_CB_LOADING && RK.CB) { RK.CB.drawLoading(ctx, this.p); return; }   // Cat Beach loading art (v1.6)
      const bg = RK.Assets.images.BG_ZR_LOADING;
      if (bg) {   // Zombie Rush loading art (v1.4) — live progress drawn inside the painted "Now Loading..." bar
        ctx.drawImage(bg, 0, 0, E.W, E.H);
        ctx.fillStyle = '#3A1550'; RK.UI.roundRect(ctx, 545, 846, 582, 42, 21); ctx.fill();
        ctx.fillStyle = '#FF6FB5'; RK.UI.roundRect(ctx, 549, 850, Math.max(34, 574 * this.p), 34, 17); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; RK.UI.roundRect(ctx, 553, 853, Math.max(26, 566 * this.p), 12, 6); ctx.fill();
        RK.UI.text(ctx, `Now Loading... ${Math.round(this.p * 100)}%`, 836, 868, { size: 26, color: '#fff', outlineColor: '#3A1550' });
        return;
      }
      ctx.fillStyle = '#2A1038'; ctx.fillRect(0, 0, E.W, E.H);
      ctx.fillStyle = '#8B5A2B'; RK.UI.roundRect(ctx, 436, 480, 800, 40, 20); ctx.fill();
      ctx.fillStyle = '#FF7FB0'; RK.UI.roundRect(ctx, 442, 486, Math.max(20, 788 * this.p), 28, 14); ctx.fill();
    }
  };
  window.addEventListener('load', () => {
    RK.Save.load();
    RK.Music.applyVolume();
    E.init();
    E.setScene(Loading);
    RK.Assets.defineNight(['MAP_TOWN1', 'MAP_TOWN2', 'MAP_TOWN3', 'MAP_TOWN4', 'MAP_TOWN5', 'MAP_TOWN6', 'MAP_TOWN7', 'MAP_TOWN8', 'BG_SELECT_TOWN']);   // chapter 2 night boards
    const boot = Array.from(new Set(RK.Assets.allSprites().concat(RK.Assets.BOOT_SCREENS)));
    const minShow = performance.now() + 1200;   // let the loading art be seen even on a fast connection
    RK.Assets.load(['BG_CB_LOADING']).catch(() => {}).then(() => RK.Assets.load(boot, p => Loading.p = p)).then(() => new Promise(r => setTimeout(r, Math.max(0, minShow - performance.now())))).then(() => {
      RK.Assets.makeVariants();
      if (RK.Assets.failed.length) RK.UI.toast('โหลดภาพไม่สำเร็จ ' + RK.Assets.failed.length + ' ไฟล์', 4);
      if (RK.Assets.staleSheets.length) RK.UI.toast('ไฟล์ภาพไม่ตรงเวอร์ชัน: ' + RK.Assets.staleSheets.join(', ') + ' — อัปโหลดโฟลเดอร์ Assets/atlas ใหม่ทั้งหมด', 8);
      E.setScene(RK.Scenes.title);
      // remaining boards / screens stream in while the player is on the title screen
      RK.Assets.load(RK.Assets.allScreens()).then(() => { window.RK_ALL_LOADED = true; });
      window.RK_READY = true;
    });
  });
  // Playtime tracking
  setInterval(() => { if (RK.Save.data && !document.hidden) { RK.Save.data.stats.playTime += 10; RK.Save.saveSoon('playtime'); } }, 10000);
})();
