// ===== Big, bright mouse cursor (desktop / mouse only — iPad touch is unaffected) =====
// 1) The system cursor is replaced by a large arrow (bright fill, thick black + white outline) so it never blends
//    into the colourful backgrounds. Drawn to a PNG at runtime (works in Chrome, Edge, Safari, Firefox).
// 2) A pulsing glow ring follows the tip; while the button is held (dragging / placing) it becomes a filled target.
// Settings → เคอร์เซอร์เมาส์: size ปกติ / ใหญ่ / ใหญ่มาก, colour เหลือง / ชมพู / ฟ้า / เขียว.
(function () {
  const COLORS = { yellow: '#FFE600', pink: '#FF3FA4', cyan: '#00E5FF', green: '#39FF6A' };
  const SIZES = { normal: 0, big: 56, huge: 88 };          // CSS px (browsers cap custom cursors at 128)
  const C = RK.Cursor = {
    COLORS, SIZES, _key: null,
    opts() { const s = (RK.Save && RK.Save.data && RK.Save.data.settings) || {}; return { size: s.cursorSize || 'big', color: s.cursorColor || 'yellow' }; },
    png(px, col) {
      const dpr = 1, cv = document.createElement('canvas'); cv.width = cv.height = px * dpr;
      const ctx = cv.getContext('2d'), k = px * dpr / 32;
      ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const arrow = () => { ctx.beginPath(); ctx.moveTo(3, 2); ctx.lineTo(3, 25); ctx.lineTo(9, 19.5); ctx.lineTo(13, 29); ctx.lineTo(17.5, 27); ctx.lineTo(13.6, 18); ctx.lineTo(21.5, 18); ctx.closePath(); };
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 2; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 1.5;
      arrow(); ctx.lineWidth = 4.2; ctx.strokeStyle = '#000'; ctx.stroke();
      ctx.shadowColor = 'transparent';
      arrow(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#FFF'; ctx.stroke();
      arrow(); ctx.fillStyle = col; ctx.fill();
      // shine
      ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(5, 17); ctx.lineTo(9, 13.5); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
      return cv;
    },
    apply() {
      const E = RK.Engine, cv = E && E.canvas; if (!cv) return;
      const o = this.opts(), px = SIZES[o.size], key = o.size + o.color; if (key === this._key) return; this._key = key;
      if (!px) { cv.style.cursor = ''; return; }
      const img = this.png(px, COLORS[o.color] || COLORS.yellow), url = img.toDataURL('image/png'), hot = Math.round(px * 3 / 32);
      cv.style.cursor = `url("${url}") ${hot} ${hot}, pointer`;
    },
    // glow ring drawn on the game canvas (logical coords) after each frame
    drawOverlay(ctx) {
      const E = RK.Engine, p = E.pointer, o = this.opts(); if (!SIZES[o.size] || p.type !== 'mouse' || !p.inside) return;
      const col = COLORS[o.color] || COLORS.yellow, t = performance.now() / 1000, big = o.size === 'huge' ? 1.35 : 1;
      const r = (p.down ? 20 : 26 + Math.sin(t * 5) * 4) * big;
      ctx.save();
      if (p.down) { ctx.fillStyle = col + '66'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.lineWidth = 7 * big; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 4 * big; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  };
})();
