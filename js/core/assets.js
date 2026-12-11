// ===== Asset loader (images only; files listed in data/assets.js from the Asset Manifest) =====
(function () {
  const A = RK.Assets = {
    images: {}, failed: [],
    // Loads standalone images (data/assets.js -> assetFiles) and sprites packed in atlas sheets
    // (-> atlas / atlasSheets). Atlas sprites are cut into their own canvases, so the rest of the
    // game can treat every asset as a plain image with width/height.
    load(ids, onProgress) {
      const files = RK.Data.assetFiles || {}, atlas = RK.Data.atlas || {}, sheetsDef = RK.Data.atlasSheets || {};
      const list = ids.filter(id => !this.images[id]);
      const direct = list.filter(id => files[id] && !atlas[id]);
      const fromAtlas = list.filter(id => atlas[id]);
      list.filter(id => !files[id] && !atlas[id]).forEach(id => { this.failed.push(id); console.warn('Unknown asset id', id); });
      const sheetNames = [...new Set(fromAtlas.map(id => atlas[id][0]))];
      const jobs = direct.map(id => ({ id, src: files[id] })).concat(sheetNames.map(n => ({ sheet: n, src: sheetsDef[n] })));
      const sheetImgs = {};
      let done = 0;
      return new Promise(resolve => {
        const finish = () => {
          for (const id of fromAtlas) {
            const [n, x, y, w, h] = atlas[id], img = sheetImgs[n];
            if (!img) { this.failed.push(id); continue; }
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h);
            this.images[id] = c;
          }
          resolve();
        };
        if (!jobs.length) return finish();
        jobs.forEach(j => {
          const img = new Image();
          const want = j.sheet && (RK.Data.atlasSizes || {})[j.sheet], ver = (RK.Data.config && RK.Data.config.version) || '1';
          let retried = false;
          img.onload = () => {
            // an atlas sheet that is not the size data/assets.js expects is an OLD file (browser cache / not uploaded):
            // cutting it with the new map gives broken pictures → fetch it again bypassing every cache, then warn
            if (want && (img.naturalWidth !== want[0] || img.naturalHeight !== want[1])) {
              if (!retried) { retried = true; img.src = j.src + '?v=' + ver + '&r=' + Date.now(); return; }
              this.staleSheets.push(j.sheet); console.warn('Atlas sheet has the wrong size (old file?)', j.src, img.naturalWidth, img.naturalHeight, 'expected', want);
            }
            if (j.sheet) sheetImgs[j.sheet] = img; else this.images[j.id] = img; tick();
          };
          img.onerror = () => { this.failed.push(j.id || j.sheet); console.warn('Asset failed', j.src); tick(); };
          img.src = j.src + '?v=' + ver;   // version tag: an update never mixes new atlas maps with old cached sheets
        });
        function tick() { done++; onProgress && onProgress(done / jobs.length); if (done === jobs.length) finish(); }
      });
    },
    // ---- recolours built with canvas blend modes (no pixel reads, no ctx.filter — works on iPad Safari) ----
    _cache: {}, staleSheets: [],
    TINTS: { choco: ['#6B3A1E', 0.75], red: ['#E8434B', 0.6], green: ['#4FC45A', 0.7], blue: ['#3AA0F0', 0.7], cream: ['#FFE9B0', 0.6], fire: ['#FF6A1A', 0.7], pink: ['#FF7FB8', 0.6],
      ice: ['#9BE3FF', 0.75], purple: ['#A34FE8', 0.75], dark: ['#3A3A44', 0.6], gold: ['#FFC21A', 0.7], rainbow: ['#FF4FD8', 0.55] },
    recolor(id, color, amount, dark) {
      const key = id + '|' + color + '|' + amount + '|' + (dark || 0);
      if (this._cache[key]) return this._cache[key];
      const img = this.images[id]; if (!img) return null;
      const w = img.width, h = img.height, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const out = mk(), o = out.getContext('2d'); o.drawImage(img, 0, 0);
      if (color) {
        const col = mk(), x = col.getContext('2d');
        x.drawImage(img, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = color; x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
        o.globalAlpha = amount; o.drawImage(col, 0, 0); o.globalAlpha = 1;
      }
      if (dark) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = `rgba(0,0,0,${dark})`; o.fillRect(0, 0, w, h); }
      return (this._cache[key] = out);
    },
    skin(id, costume) { const c = costume && RK.Data.costumes[costume]; if (!c || !c.tint) return this.images[id]; return this.recolor(id, c.tint, c.amount, c.dark) || this.images[id]; },
    // special-colour heroes: build their sprite from the base character's art once everything is loaded
    makeVariants() {
      for (const c of Object.values(RK.Data.characters).concat(Object.values(RK.Data.enemies))) {   // heroes + night mutants / shadow bosses
        const v = c.variant; if (!v || this.images[c.asset] || !this.images[v.base]) continue;
        const img = this.recolor(v.base, v.tint, v.amount, v.dark);
        if (img) this.images[c.asset] = img;
      }
    },
    tinted(id, tint) { const t = tint && this.TINTS[tint]; if (!t) return this.images[id]; return this.recolor(id, t[0], t[1]) || this.images[id]; },
    silhouette(id) {
      const key = id + '|sil'; if (this._cache[key]) return this._cache[key];
      const img = this.images[id]; if (!img) return null;
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
      x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(60,40,30,0.55)'; x.fillRect(0, 0, c.width, c.height);
      return (this._cache[key] = c);
    },
    // draw any image/canvas fitted into a box
    fitImg(ctx, img, x, y, w, h, alignBottom) {
      if (!img) return null; const s = Math.min(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
      const dx = x + (w - dw) / 2, dy = alignBottom ? y + h - dh : y + (h - dh) / 2; ctx.drawImage(img, dx, dy, dw, dh); return { x: dx, y: dy, w: dw, h: dh };
    },
    get(id) { return this.images[id]; },
    // Chapter 2 night boards: '<MAP>_NIGHT' / 'BG_SELECT_TOWN_NIGHT' are built from the day picture on first use
    defineNight(ids) {
      ids.forEach(base => { const key = base + '_NIGHT'; let made = null;
        Object.defineProperty(this.images, key, { configurable: true, enumerable: false, get: () => made || (this.images[base] ? (made = this.night(this.images[base])) : undefined), set: v => { made = v; } }); });
    },
    night(img) {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'), W = c.width, H = c.height;
      x.drawImage(img, 0, 0);
      x.globalCompositeOperation = 'multiply'; x.fillStyle = '#5A5CB4'; x.fillRect(0, 0, W, H);   // blue night
      x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(16,10,48,0.26)'; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'screen';   // moonlight from the top right
      let g = x.createRadialGradient(W * 0.82, H * 0.08, 10, W * 0.82, H * 0.08, W * 0.55); g.addColorStop(0, 'rgba(190,200,255,0.55)'); g.addColorStop(0.35, 'rgba(120,130,220,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'multiply';   // darker edges
      g = x.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.7); g.addColorStop(0, 'rgba(225,225,245,1)'); g.addColorStop(1, 'rgba(60,50,110,1)');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'source-over';
      return c;
    },
    // Draw image fitted inside box (keeps aspect ratio — doc 22.2 "ไม่บีบภาพ")
    drawFit(ctx, id, x, y, w, h, alignBottom) {
      const img = this.images[id]; if (!img) return null;
      const s = Math.min(w / img.width, h / img.height);
      const dw = img.width * s, dh = img.height * s;
      const dx = x + (w - dw) / 2, dy = alignBottom ? y + h - dh : y + (h - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
      return { x: dx, y: dy, w: dw, h: dh };
    },
    // Draw sprite anchored at feet (bottom-centre) with given height
    drawAnchored(ctx, id, cx, footY, height) {
      const img = this.images[id]; if (!img) return;
      const s = height / img.height, dw = img.width * s;
      ctx.drawImage(img, cx - dw / 2, footY - height, dw, height);
    }
  };
  // Sprites (PNG / atlas) are loaded at start-up; full-screen JPG boards load in the background after the title shows
  A.allSprites = () => Object.keys(RK.Data.atlas || {}).concat(Object.keys(RK.Data.assetFiles).filter(id => /\.png$/i.test(RK.Data.assetFiles[id]) && !/Unassigned/.test(RK.Data.assetFiles[id])));
  A.allScreens = () => Object.keys(RK.Data.assetFiles).filter(id => /\.jpe?g$/i.test(RK.Data.assetFiles[id]) && !/Unassigned/.test(RK.Data.assetFiles[id]));
  A.BOOT_SCREENS = ['BG_TITLE', 'BG_LOBBY', 'BG_SELECT_TOWN', 'MAP_TOWN1'];
})();
