// ===== EVENT v1.6: แมวซอมบี้บุกชายหาด (Cat Zombie Beach Defense) — art by the user =====
// 15 cat heroes with brand-new attack mechanics, 24 cat zombies with new behaviours, 6 giant bosses that cover
// 3–5 rows, 30 stages of rising difficulty, paw-coin exchange shop (unlimited fragments), hub + loading screen.
// Battle hooks live in entities.js / battle.js / combat.js / view.js and call RK.CB.* (all deterministic: RK.RNG).
(function () {
  const D = RK.Data, UI = RK.UI, A = RK.Assets, E = RK.Engine, U = RK.util;
  const Scenes = RK.Scenes, R = Scenes.R;
  const C = () => RK.Combat;

  // ============================ DATA ============================
  D.currencies.cbPaw = { name: 'เหรียญอุ้งเท้า', icon: 'CB_ICON_PAW' };
  D.maps.MAP_CB = { id: 'MAP_CB', asset: 'MAP_CB', terrain: 'Sand', rows: 5, cols: 10, rowY: [190, 306, 425, 545, 665, 792], topL: 268, topR: 1437, botL: 232, botR: 1478, baseCol: -0.35, spawnCol: 10.7 };
  D.maps.MAP_CB.terrain = 'Normal Ground';

  // ---------- 15 heroes ----------
  const CH = D.characters;
  const br = (a, b, c) => [a, b, c].map(x => ({ name: x[0], desc: x[1], mods: x[2] }));
  const AS = ['Quick Paws', 'โจมตีเร็วขึ้น 25%', { as: 0.75 }], HP = ['Fluffy Body', 'HP ×1.7 DEF +4', { hp: 1.7, def: 4 }], AT = ['Cat Power', 'ATK ×1.5', { atk: 1.5 }], RG = ['Long Reach', 'ระยะ +2', { range: 2 }];
  function hero(id, art, o) {
    CH[id] = Object.assign({ id, asset: art, rarity: 'Legend', role: 'Attacker', def: 4, cooldown: 18, eventOnly: 'CB', cbHero: true, branches: br(AS, HP, AT) }, o);
    CH[id].attack = Object.assign({ projectile: 'DONUT_NORMAL', projectileSpeed: 9, damageType: 'normal' }, o.attack);
  }
  hero('CB_BROOM', 'CB_HERO_BROOM', { name: 'Shark Broom Cat', nameTH: 'แมวฉลามไม้กวาด', glow: '#6FB7FF', cb: 'broom', kind: 'กวาดทั้งแถว 2 ช่อง · ปัดถอย · ครั้งที่ 3 คลื่นยักษ์ · ปัดตกทะเล',
    description: 'กวาดซอมบี้ทุกตัว 2 ช่องหน้าให้ถอยกลับ ทุกครั้งที่ 3 ซัดคลื่นยักษ์ถอยไกล + เปียกช้า 40% ตัวที่ถูกกวาดจนตกขอบสนามจะ "จมทะเล" เสีย 20% HP สูงสุด',
    hp: 1500, atk: 55, def: 6, attackSpeed: 1.3, range: 1.6, cost: 275, attack: { pattern: 'cbBroom', damageType: 'heavy' }, skill: { name: 'Tide Sweep', desc: 'ATK +5%/เลเวล' }, passive: 'Sea Sweep', branches: br(AS, HP, AT) });
  hero('CB_PAN', 'CB_HERO_PAN', { name: 'Frying Pan Parry Cat', nameTH: 'แมวกระทะตีกลับ', role: 'Defender', glow: '#FFC24A', cb: 'pan', kind: 'แทงก์ · ตีกระสุนซอมบี้สะท้อนกลับแรง ×2 (คุม 3 แถว) · ตีมึน',
    description: 'ถือกระทะตั้งรับ HP สูง ลดดาเมจ 20% กระสุน/ของที่ซอมบี้ขว้างมาในแถวตัวเองและแถวข้าง ๆ จะถูกตีสะท้อนกลับไปแรง ×2 ตีประชิดทำให้มึน 0.5 วิ',
    hp: 4600, atk: 40, def: 16, damageReduction: 0.2, attackSpeed: 1.5, range: 1.3, cost: 250, attack: { pattern: 'cbPan', damageType: 'heavy' }, skill: { name: 'Pan Parry', desc: 'ATK +5%/เลเวล' }, passive: 'Projectile Parry', branches: br(HP, AT, AS) });
  hero('CB_ROLLPIN', 'CB_HERO_ROLLPIN', { name: 'Rolling Pin Cat', nameTH: 'แมวไม้นวดแป้ง', glow: '#FFE7B0', cb: 'rollpin', kind: 'ขว้างปลาบูมเมอแรง ทะลุไป-กลับ โดน 2 รอบ',
    description: 'ขว้างปลาหมุนติ้วออกไป 6 ช่อง ทะลุทุกตัว แล้วหมุนกลับมาโดนซ้ำอีกรอบ (ทุกตัวโดน 2 ครั้ง)',
    hp: 850, atk: 46, attackSpeed: 2.0, range: 6, cost: 275, attack: { pattern: 'cbBoomerang', projectileSpeed: 8 }, skill: { name: 'Fish Boomerang', desc: 'ATK +5%/เลเวล' }, passive: 'Return Hit', branches: br(AS, RG, AT) });
  hero('CB_PLUNGER', 'CB_HERO_PLUNGER', { name: 'Plunger Hook Cat', nameTH: 'แมวช่างที่ปั๊มดูด', glow: '#FFD84A', cb: 'plunger', kind: 'ดูดซอมบี้ตัวไกลสุดในแถวมาหน้าตัว + มึน 1.6 วิ',
    description: 'ยิงที่ปั๊มไปดูดซอมบี้ตัวที่อยู่ไกลที่สุดในแถว (ระยะ 8) ลากมาไว้หน้าตัวเองแล้วมึน 1.6 วิ ให้เพื่อนรุมตี บอสลากไม่ได้แต่โดนแรง ×1.5',
    hp: 1000, atk: 60, attackSpeed: 3.2, range: 8, cost: 250, attack: { pattern: 'cbHook' }, skill: { name: 'Suction Pull', desc: 'ATK +5%/เลเวล' }, passive: 'Pull & Stun', branches: br(AS, HP, AT) });
  hero('CB_SPRAY', 'CB_HERO_SPRAY', { name: 'Frog Mist Cat', nameTH: 'แมวกบสเปรย์หมอก', role: 'Support', glow: '#7BE38A', cb: 'spray', kind: 'พ่นหมอก 3×3 ช่อง 4 วิ · ซอมบี้ในหมอกโดนแรงขึ้น +35%',
    description: 'ฉีดสเปรย์เป็นกลุ่มหมอก 3 แถว × 3 ช่อง ค้าง 4 วิ ซอมบี้ที่อยู่ในหมอกรับดาเมจจากทุกอย่างเพิ่ม 35% (เลเวลสกิลเพิ่ม +3%/เลเวล)',
    hp: 850, atk: 18, attackSpeed: 3.5, range: 4, cost: 225, attack: { pattern: 'cbMist', damageType: 'magic' }, skill: { name: 'Weak Mist', desc: 'ดาเมจเพิ่ม +3%/เลเวล' }, passive: 'Vulnerable Zone', branches: br(AS, HP, RG) });
  hero('CB_RACKET', 'CB_HERO_RACKET', { name: 'Chicken Racket Cat', nameTH: 'แมวไก่แร็กเกต', glow: '#FF8A5B', cb: 'racket', kind: 'ตีลูกเด้งซิกแซกข้ามแถวบน-ล่าง ทะลุ 6 ตัว',
    description: 'ตีลูกเปลือกหอยพุ่งเฉียงเด้งไปมาระหว่างแถวบนสุด-ล่างสุด ทะลุได้ 6 ตัว เล็งได้ทุกแถว ระยะ 10',
    hp: 800, atk: 34, attackSpeed: 1.6, range: 10, cost: 275, attack: { pattern: 'cbRicochet', projectileSpeed: 5 }, skill: { name: 'Ricochet Smash', desc: 'ATK +5%/เลเวล' }, passive: 'Zigzag ×6', branches: br(AS, RG, AT) });
  hero('CB_NET', 'CB_HERO_NET', { name: 'Bug Net Cat', nameTH: 'แมวสวิงจับซอมบี้', role: 'Special', glow: '#9AD7FF', cb: 'net', kind: 'จับซอมบี้ HP ต่ำกว่า 35% ทันที +โดนัท 25 · ติดตาข่ายช้า',
    description: 'ตวัดสวิง ถ้าซอมบี้ (ไม่ใช่บอส) เหลือ HP ต่ำกว่า 35% จะจับได้ทันทีและได้โดนัท +25 ถ้ายังไม่ถึงจะติดตาข่ายช้าลง 50% 2.5 วิ',
    hp: 900, atk: 38, attackSpeed: 1.8, range: 4.5, cost: 250, attack: { pattern: 'cbNet' }, skill: { name: 'Catch!', desc: 'เกณฑ์จับ +1%/เลเวล' }, passive: 'Capture', branches: br(AS, RG, AT) });
  hero('CB_BOX', 'CB_HERO_BOX', { name: 'Cardboard Box Cat', nameTH: 'แมวกล่องกระดาษ', role: 'Defender', glow: '#D9A86B', cb: 'box', cbEvery: 12, kind: 'แทงก์ · ทุก 12 วิ วางกล่องล่อ 2 ช่องหน้า · กล่องพังระเบิดมึน',
    description: 'ตั้งรับด้วยกระชอน HP สูง ทุก 12 วิ วางกล่องกระดาษล่อไว้ 2 ช่องหน้า ซอมบี้ต้องหยุดตีกล่อง เมื่อกล่องพังจะเด้งระเบิดทำให้ซอมบี้รอบ ๆ มึน 1.2 วิ',
    hp: 3800, atk: 30, def: 12, attackSpeed: 1.6, range: 1.2, cost: 225, attack: { pattern: 'cbBox', damageType: 'heavy' }, skill: { name: 'Decoy Box', desc: 'HP กล่อง +6%/เลเวล' }, passive: 'Decoy', branches: br(HP, AS, AT) });
  hero('CB_SPATULA', 'CB_HERO_SPATULA', { name: 'Spatula Flip Cat', nameTH: 'แมวตะหลิวพลิกซอมบี้', glow: '#C9D2DC', cb: 'spatula', kind: 'พลิกซอมบี้ลอยกลางอากาศ 1.2 วิ · ลอยอยู่โดนแรง +60% · ตกกระแทก',
    description: 'ใช้ตะหลิวงัดซอมบี้ตีลังกาลอยขึ้นฟ้า 1.2 วิ (ทำอะไรไม่ได้) ระหว่างลอยรับดาเมจจากทุกอย่าง +60% แล้วตกกระแทกพื้นเสียดาเมจเพิ่มและกระเด็นถอย',
    hp: 1300, atk: 50, def: 5, attackSpeed: 1.6, range: 1.5, cost: 250, attack: { pattern: 'cbFlip', damageType: 'heavy' }, skill: { name: 'Pancake Flip', desc: 'ATK +5%/เลเวล' }, passive: 'Airborne +60%', branches: br(AS, HP, AT) });
  hero('CB_CONE', 'CB_HERO_CONE', { name: 'Traffic Cone Cat', nameTH: 'แมวกรวยจราจร', role: 'Support', glow: '#FF8B2E', cb: 'cone', kind: 'โบกแท่งไฟ ซอมบี้ทั้งแถว 4 ช่องเดินถอยหลัง 2.5 วิ',
    description: 'โบกแท่งไฟจราจร ซอมบี้ทุกตัว 4 ช่องหน้ากลับหลังหันเดินย้อนออกไป 2.5 วิ (บอสแค่ช้าลง) เลเวลสกิลเพิ่มเวลา',
    hp: 1000, atk: 20, attackSpeed: 5, range: 4, cost: 250, attack: { pattern: 'cbCone' }, skill: { name: 'U-Turn!', desc: 'เวลา +0.1 วิ/เลเวล' }, passive: 'Reverse Walk', branches: br(AS, HP, RG) });
  hero('CB_WATERGUN', 'CB_HERO_WATERGUN', { name: 'Charge Water Gun Cat', nameTH: 'แมวปืนฉีดน้ำชาร์จ', glow: '#56C8FF', cb: 'watergun', kind: 'ชาร์จพลังตอนรอ (สูงสุด ×3.4) ยิงลำน้ำทะลุทั้งแถว',
    description: 'สะสมแรงดันน้ำตลอดเวลา (ชาร์จ 3 วิเต็ม) ยิงลำน้ำทะลุทุกตัวในแถว ดาเมจ ×1 ถึง ×3.4 ตามที่ชาร์จ ผลักถอยและเปียกช้า',
    hp: 800, atk: 30, attackSpeed: 1.2, range: 8, cost: 300, attack: { pattern: 'cbWater', damageType: 'ice' }, skill: { name: 'Pressure Jet', desc: 'ATK +5%/เลเวล' }, passive: 'Charge Shot', branches: br(AS, RG, AT) });
  hero('CB_COW', 'CB_HERO_COW', { name: 'Cow Dash Cat', nameTH: 'แมววัวพุ่งชน', role: 'Defender', glow: '#FFFFFF', cb: 'cow', cbEvery: 8, kind: 'ทุก 8 วิ พุ่งชนทั้งแถว 5 ช่อง ×2.5 + มึน แล้ววิ่งกลับที่',
    description: 'ใส่ชุดวัวถือฝาหม้อ HP สูง ทุก 8 วิ ถ้ามีซอมบี้ใน 5 ช่อง จะพุ่งชนทั้งแถว ดาเมจ ×2.5 ผลักถอยและมึน 1 วิ แล้ววิ่งกลับที่เดิม',
    hp: 2600, atk: 42, def: 10, attackSpeed: 1.4, range: 1.3, cost: 275, attack: { pattern: 'cbCow', damageType: 'heavy' }, skill: { name: 'Moo Rush', desc: 'ATK +5%/เลเวล' }, passive: 'Dash', branches: br(HP, AS, AT) });
  hero('CB_MOP', 'CB_HERO_MOP', { name: 'Mop Slip Cat', nameTH: 'แมวไม้ถูพื้นลื่น', role: 'Support', glow: '#8EE6FF', cb: 'mop', cbEvery: 6, kind: 'ถูพื้นลื่น 3 ช่อง ซอมบี้ลื่นล้มมึน · ล้างสถานะเพื่อน + ฮีล',
    description: 'ถูพื้นให้ลื่น 3 ช่องหน้า 5 วิ ซอมบี้ที่เดินเข้ามาจะลื่นล้มมึน 1.2 วิและไถลถอย ทุก 6 วิ ล้างสถานะไม่ดี (มึน/ช้า/พิษ/หลงเสน่ห์) ของเพื่อนรอบตัวและฮีล 6%',
    hp: 1100, atk: 26, attackSpeed: 6, range: 3.5, cost: 225, attack: { pattern: 'cbMop' }, skill: { name: 'Slippery Floor', desc: 'ฮีล +6%/เลเวล' }, passive: 'Cleanse', branches: br(AS, HP, RG) });
  hero('CB_FLASH', 'CB_HERO_FLASH', { name: 'Flashlight Cat', nameTH: 'แมวไฟฉายแสบตา', role: 'Special', glow: '#FFF27A', cb: 'flash', kind: 'ฉายไฟ 3 แถว 5 ช่อง ตาพร่า 3 วิ: ตีพลาด 60% · ขว้างของไม่ได้',
    description: 'ส่องไฟฉายแรงสูงเป็นกรวย 3 แถว ระยะ 5 ช่อง ซอมบี้ตาพร่า 3 วิ: โจมตีพลาด 60% และซอมบี้ระยะไกลขว้างของไม่ได้เลย',
    hp: 900, atk: 28, attackSpeed: 3, range: 5, cost: 250, attack: { pattern: 'cbFlash', damageType: 'magic' }, skill: { name: 'Blinding Light', desc: 'ATK +5%/เลเวล' }, passive: 'Blind', branches: br(AS, RG, HP) });
  hero('CB_SLING', 'CB_HERO_SLING', { name: 'Slingshot Sniper Cat', nameTH: 'แมวหนังสติ๊กสไนเปอร์', glow: '#B8E986', cb: 'sling', kind: 'ยิงตัว HP มากสุดทั้งสนาม +4% HP สูงสุด (บอส 1.2%)',
    description: 'เล็งยิงซอมบี้ตัวที่ HP เหลือมากที่สุดบนสนามไม่ว่าอยู่แถวไหน ดาเมจ ATK + 4% ของ HP สูงสุด (บอส 1.2%) เจาะเกราะ',
    hp: 750, atk: 55, attackSpeed: 2.2, range: 99, cost: 300, attack: { pattern: 'cbSnipe', ignoreDef: true }, skill: { name: 'Big Game Hunter', desc: 'ATK +5%/เลเวล' }, passive: 'Max-HP Snipe', branches: br(AS, AT, HP) });
  D.cbHeroes = ['CB_BROOM', 'CB_PAN', 'CB_ROLLPIN', 'CB_PLUNGER', 'CB_SPRAY', 'CB_RACKET', 'CB_NET', 'CB_BOX', 'CB_SPATULA', 'CB_CONE', 'CB_WATERGUN', 'CB_COW', 'CB_MOP', 'CB_FLASH', 'CB_SLING'];
  const DECOY = { id: 'CB_DECOY', name: 'Decoy Box', nameTH: 'กล่องล่อ', asset: 'CB_BOX', role: 'Special', rarity: 'Common', hp: 1000, atk: 0, def: 6, attackSpeed: 1, range: 0, cost: 0, attack: { pattern: 'none' }, branches: [], cb: 'decoy' };

  // ---------- 24 zombies + helpers + 6 giant bosses ----------
  const EN = D.enemies;
  const Z = (id, o) => { EN[id] = Object.assign({ id, def: 0, range: 0, attackSpeed: 1.0, scale: 1.2, reward: { gold: 4 }, event: 'CB' }, o); };
  Z('CB_ZIGZAG', { name: 'Zigzag Cat Zombie', nameTH: 'แมวซอมบี้เดินซิกแซก', asset: 'CB_Z_ZIGZAG', role: 'Fast', hp: 280, atk: 24, speed: 0.26, cb: 'zigzag', desc: 'สลับแถวขึ้น-ลงไปเรื่อย ๆ ทุก 2 วิ เล็งยาก' });
  Z('CB_MUMMY', { name: 'Mummy Cat', nameTH: 'แมวมัมมี่', asset: 'CB_Z_MUMMY', role: 'Special', hp: 380, armorHp: 150, armorReduction: 0.15, atk: 22, speed: 0.2, cb: 'mummy', desc: 'ทุก 7 วิ ขว้างผ้าพันแผลมัดตัวละครหน้าสุดในแถว (4 ช่อง) ขยับไม่ได้ 2.5 วิ' });
  Z('CB_BRIDE', { name: 'Bride Cat', nameTH: 'แมวเจ้าสาวซอมบี้', asset: 'CB_Z_BRIDE', role: 'Special', hp: 320, atk: 20, speed: 0.22, cb: 'bride', desc: 'ทุก 9 วิ ส่งเสน่ห์ให้ตัวละครใกล้สุดหลงรัก หันหลังยิงผิดทาง 4 วิ' });
  Z('CB_VAMP', { name: 'Vampire Cat', nameTH: 'แมวแวมไพร์', asset: 'CB_Z_VAMP', role: 'Melee', hp: 420, atk: 30, speed: 0.26, lifesteal: 0.25, cb: 'vamp', desc: 'HP เหลือครึ่งจะกลายร่างค้างคาวหายตัว บินพุ่งไปข้างหน้า 2.5 วิ แล้วฟื้น 20%' });
  Z('CB_NURSE', { name: 'Nurse Cat', nameTH: 'แมวพยาบาลซอมบี้', asset: 'CB_Z_NURSE', role: 'Support', hp: 300, atk: 16, speed: 0.22, cb: 'nurse', desc: 'ชุบชีวิตซอมบี้ที่ตายใกล้ ๆ ให้ลุกขึ้นมาพร้อม HP 40% (ทุก 8 วิ)' });
  Z('CB_POLICE', { name: 'Police Cat', nameTH: 'แมวตำรวจซอมบี้', asset: 'CB_Z_POLICE', role: 'Special', hp: 400, armorHp: 200, armorReduction: 0.2, atk: 26, speed: 0.22, cb: 'police', desc: 'ทุก 8 วิ เป่านกหวีด "หยุด!" ตัวละครทุกตัว 3.5 ช่องหน้าในแถวหยุดนิ่ง 1.2 วิ' });
  Z('CB_CHEF', { name: 'Chef Cat', nameTH: 'แมวเชฟซอมบี้', asset: 'CB_Z_CHEF', role: 'Ranged', hp: 300, atk: 30, speed: 0.2, range: 9, attackSpeed: 3, backline: true, projectile: { asset: 'CB_ONIGIRI', speed: 5, damageType: 'heavy', status: { type: 'burn', strength: 6, duration: 3 } }, desc: 'โยนข้าวปั้นร้อนข้ามหัวแถวหน้า ไปโดนตัวละครแถวหลังสุด ติดไฟ' });
  Z('CB_RAINCOAT', { name: 'Raincoat Cat', nameTH: 'แมวเสื้อกันฝน', asset: 'CB_Z_RAINCOAT', role: 'Tank', hp: 420, atk: 24, speed: 0.24, absorb: true, desc: 'สถานะไม่ดีทุกอย่าง (ช้า/มึน/แช่แข็ง/พิษ/ไฟ) ใช้ไม่ได้ กลับกลายเป็นโล่ +เร็วขึ้นแทน' });
  Z('CB_FRANK', { name: 'Franken Cat', nameTH: 'แมวแฟรงเกนสไตน์', asset: 'CB_Z_FRANK', role: 'Tank', hp: 650, atk: 34, def: 4, speed: 0.16, cb: 'frank', reward: { gold: 6 }, desc: 'ตายครั้งแรกจะโดนฟ้าผ่าฟื้นคืนชีพ HP 50% (ชาร์จไฟ 1.5 วิ)' });
  Z('CB_WIZARD', { name: 'Wizard Cat', nameTH: 'แมวพ่อมดซอมบี้', asset: 'CB_Z_WIZARD', role: 'Special', hp: 320, atk: 24, speed: 0.2, cb: 'wizard', desc: 'ทุก 6 วิ วาร์ปพุ่งไปข้างหน้า 2 ช่อง ไปโผล่ประชิดหน้าตัวละคร' });
  Z('CB_REAPER', { name: 'Reaper Cat', nameTH: 'แมวยมทูต', asset: 'CB_Z_REAPER', role: 'Melee', hp: 600, atk: 44, speed: 0.2, cleave: true, cb: 'reaper', reward: { gold: 7 }, desc: 'เคียวฟัน 3 แถวพร้อมกัน ตัวละคร HP ต่ำกว่า 25% ถูกเก็บวิญญาณทันที' });
  Z('CB_BUILDER', { name: 'Builder Cat', nameTH: 'แมวช่างก่อสร้าง', asset: 'CB_Z_BUILDER', role: 'Special', hp: 380, armorHp: 220, armorReduction: 0.2, atk: 22, speed: 0.2, cb: 'builder', desc: 'ทุก 9 วิ ก่อปราสาททรายบังกระสุนไว้ข้างหน้า (อยู่ 12 วิ)' });
  Z('CB_SHARK', { name: 'Shark Hood Cat', nameTH: 'แมวฮู้ดฉลาม', asset: 'CB_Z_SHARK', role: 'Special', hp: 520, atk: 36, speed: 0.24, cb: 'shark', reward: { gold: 6 }, desc: 'HP ต่ำกว่า 60% ดำลงทราย 3 วิ ว่ายเร็ว ×2.5 ยิงไม่โดน' });
  Z('CB_BUNNY', { name: 'Bunny Cat', nameTH: 'แมวกระต่ายกระโดด', asset: 'CB_Z_BUNNY', role: 'Fast', hp: 300, atk: 22, speed: 0.22, cb: 'bunny', desc: 'ทุก 2.6 วิ กระโดดเฉียง 1 ช่อง + เปลี่ยนแถว (ข้ามหัวตัวละครได้ 1 ครั้ง)' });
  Z('CB_PANDA', { name: 'Panda Cat', nameTH: 'แมวแพนด้ากลิ้ง', asset: 'CB_Z_PANDA', role: 'Tank', hp: 800, atk: 40, def: 4, speed: 0.15, cb: 'panda', reward: { gold: 7 }, desc: 'ขดตัวกลิ้งเร็ว ×4 ชนตัวแรก ดาเมจ ×3 + มึน (กลิ้งใหม่ทุก 10 วิ)' });
  Z('CB_LION', { name: 'Lion Cat', nameTH: 'แมวสิงโต', asset: 'CB_Z_LION', role: 'Melee', hp: 600, atk: 34, speed: 0.2, cb: 'lion', reward: { gold: 6 }, desc: 'ทุก 9 วิ คำรามขู่ ตัวละคร 4 ช่องหน้ากลัว ตีช้า 50% · ซอมบี้รอบตัวคึก' });
  Z('CB_DINO', { name: 'Dino Cat', nameTH: 'แมวไดโนเสาร์', asset: 'CB_Z_DINO', role: 'Tank', hp: 950, atk: 42, def: 5, speed: 0.14, scale: 1.4, cb: 'dino', reward: { gold: 8 }, desc: 'ทุก 7 วิ กระทืบแผ่นดินไหว 3 แถว × 3 ช่อง มึน + ทำลายกับดัก' });
  Z('CB_BEE', { name: 'Bee Cat', nameTH: 'แมวผึ้งบิน', asset: 'CB_Z_BEE', role: 'Flying', hp: 260, atk: 16, speed: 0.3, fly: true, cb: 'bee', desc: 'บินข้ามตัวละคร ต่อยพิษสะสม (ซ้อนได้ 5 ชั้น)' });
  Z('CB_FARMER', { name: 'Farmer Cat', nameTH: 'แมวชาวนาซอมบี้', asset: 'CB_Z_FARMER', role: 'Support', hp: 380, atk: 20, speed: 0.2, cb: 'farmer', desc: 'ทุก 8 วิ ฝังเม่นทะเล ถ้าไม่ทำลายภายใน 6 วิ จะงอกเป็นซอมบี้ตัวใหม่' });
  Z('CB_SAMURAI', { name: 'Samurai Cat', nameTH: 'แมวซามูไร', asset: 'CB_Z_SAMURAI', role: 'Melee', hp: 620, atk: 40, def: 6, speed: 0.22, cb: 'samurai', reward: { gold: 7 }, desc: 'ทุก 6 วิ ตั้งท่าปัด 2 วิ ลดดาเมจด้านหน้า 90% และสวนกลับคนตีใกล้' });
  Z('CB_JIANGSHI', { name: 'Jiangshi Cat', nameTH: 'แมวผีกระโดดจีน', asset: 'CB_Z_JIANGSHI', role: 'Special', hp: 520, atk: 32, speed: 0, noKnock: true, statusImmune: ['slow', 'wet', 'freeze'], cb: 'jiangshi', reward: { gold: 6 }, desc: 'กระโดดทีละ 0.7 ช่อง ทำให้ช้า/แช่แข็ง/ผลักถอยไม่ได้' });
  Z('CB_PRISONER', { name: 'Prisoner Cat', nameTH: 'แมวนักโทษลูกตุ้ม', asset: 'CB_Z_PRISONER', role: 'Tank', hp: 700, atk: 40, speed: 0.17, noKnock: true, cb: 'prisoner', reward: { gold: 7 }, desc: 'เหวี่ยงลูกตุ้มโดน 2 ช่อง (ตัวหน้า+ตัวหลัง) ผลักถอยไม่ได้' });
  Z('CB_KITSUNE', { name: 'Kitsune Cat', nameTH: 'แมวจิ้งจอกมายา', asset: 'CB_Z_KITSUNE', role: 'Special', hp: 420, atk: 28, speed: 0.24, cb: 'kitsune', reward: { gold: 6 }, desc: 'ทุก 10 วิ แยกร่างมายา 2 ตัวไปแถวข้าง ๆ (บังกระสุน 8 วิ)' });
  Z('CB_ANGEL', { name: 'Angel Cat', nameTH: 'แมวนางฟ้าซอมบี้', asset: 'CB_Z_ANGEL', role: 'Support', hp: 380, atk: 18, speed: 0.22, cb: 'angel', desc: 'ออร่าปีก: ซอมบี้รอบตัวลดดาเมจ 30% · ตายแล้วฟื้น HP ซอมบี้รอบ ๆ 25%' });
  Z('CB_SANDWALL', { name: 'Sand Castle', nameTH: 'ปราสาททรายบังกระสุน', asset: 'CB_SANDCASTLE', role: 'Special', hp: 350, atk: 0, speed: 0, noKnock: true, noRevive: true, cb: 'wall', cbLife: 12, reward: { gold: 0 }, helper: true, desc: 'บังกระสุน' });
  Z('CB_SEED', { name: 'Urchin Seed', nameTH: 'เม่นทะเลงอก', asset: 'CB_URCHIN', role: 'Special', hp: 140, atk: 0, speed: 0, noKnock: true, noRevive: true, cb: 'seed', cbLife: 6, scale: 0.7, reward: { gold: 0 }, helper: true, desc: 'งอกเป็นซอมบี้' });
  Z('CB_FOXFAKE', { name: 'Fox Illusion', nameTH: 'ร่างมายาจิ้งจอก', asset: 'CB_Z_KITSUNE', role: 'Special', hp: 110, atk: 6, speed: 0.24, noRevive: true, cbGhost: true, cbLife: 8, reward: { gold: 0 }, helper: true, desc: 'ร่างมายา' });
  D.cbZombies = ['CB_ZIGZAG', 'CB_BEE', 'CB_MUMMY', 'CB_BUNNY', 'CB_NURSE', 'CB_CHEF', 'CB_POLICE', 'CB_RAINCOAT', 'CB_VAMP', 'CB_WIZARD', 'CB_BRIDE', 'CB_BUILDER', 'CB_FRANK', 'CB_SHARK',
    'CB_LION', 'CB_FARMER', 'CB_PANDA', 'CB_KITSUNE', 'CB_JIANGSHI', 'CB_ANGEL', 'CB_SAMURAI', 'CB_PRISONER', 'CB_DINO', 'CB_REAPER'];
  const BOSS = (id, o) => Z(id, Object.assign({ role: 'Boss', isBoss: true, cb: 'boss', attackSpeed: 2, reward: { gold: 120 } }, o));
  BOSS('CB_BOSS_EGG', { name: 'Egg Chick Boss', nameTH: 'บอสไข่ลูกเจี๊ยบยักษ์', asset: 'CB_BOSS_EGG', span: 3, scale: 2.85, hp: 4200, armorHp: 3600, armorReduction: 0.5, atk: 70, def: 6, speed: 0.1, egg: true,
    boss: { skillInterval: 7, phases: [{ at: 1, speed: 1, skills: ['eggRoll', 'yolk'] }, { at: 0.5, speed: 1.2, skills: ['eggRoll', 'yolk', 'summon'] }], summon: 'CB_ZIGZAG' },
    desc: 'ตัวใหญ่ 3 แถว เปลือกไข่หนา (ลดดาเมจ 50%) กลิ้งเปลี่ยนแถว ไข่แดงทำให้ช้า เปลือกแตก → ฟักลูกแมว 6 ตัวแล้ววิ่งเร็ว ×2' });
  BOSS('CB_BOSS_CHEF', { name: 'Chef Cat Boss', nameTH: 'บอสแมวเชฟกระทะเหล็ก', asset: 'CB_BOSS_CHEF', span: 3, scale: 2.85, hp: 9000, atk: 80, def: 6, speed: 0.1,
    boss: { skillInterval: 7, phases: [{ at: 1, speed: 1, skills: ['foodRain', 'steal'] }, { at: 0.5, speed: 1.2, skills: ['foodRain', 'steal', 'feast'] }] },
    desc: 'ตัวใหญ่ 3 แถว โปรยอาหารร้อนใส่ตัวละครทั่วสนาม ขโมยโดนัท 25% มาฟื้น HP เปิดงานเลี้ยงให้ซอมบี้' });
  BOSS('CB_BOSS_NURSE', { name: 'Nurse Bear Boss', nameTH: 'บอสหมีพยาบาลเข็มยักษ์', asset: 'CB_BOSS_NURSE', span: 3, scale: 2.85, hp: 11000, atk: 70, def: 7, speed: 0.1,
    boss: { skillInterval: 6.5, phases: [{ at: 1, speed: 1, skills: ['massHeal', 'sleep'] }, { at: 0.5, speed: 1.2, skills: ['massHeal', 'sleep', 'revive'] }] },
    desc: 'ตัวใหญ่ 3 แถว ฮีลซอมบี้ทั้งสนาม 18% ฉีดยานอนหลับตัวละคร 3 ตัว 4 วิ ชุบชีวิตซอมบี้ที่ตายไปแล้ว' });
  BOSS('CB_BOSS_SHARK', { name: 'Shark Cat Boss', nameTH: 'บอสแมวฉลามคลื่นยักษ์', asset: 'CB_BOSS_SHARK', span: 3, scale: 2.85, hp: 13000, atk: 100, def: 8, speed: 0.11,
    boss: { skillInterval: 6.5, phases: [{ at: 1, speed: 1, skills: ['tidal', 'bite'] }, { at: 0.6, speed: 1.2, skills: ['tidal', 'dive', 'bite'] }, { at: 0.3, speed: 1.4, skills: ['tidal', 'dive', 'dive', 'bite'] }] },
    desc: 'ตัวใหญ่ 3 แถว คลื่นยักษ์ซัด 3 แถวมึน ดำทรายหายตัวโผล่แถวใหม่ งับทั้งคอลัมน์ ×3' });
  BOSS('CB_BOSS_VAMP', { name: 'Vampire Bear Boss', nameTH: 'บอสหมีแวมไพร์ราตรี', asset: 'CB_BOSS_VAMP', span: 5, scale: 4.5, hp: 17000, atk: 110, def: 9, speed: 0.09, lifesteal: 0.35,
    boss: { skillInterval: 7, phases: [{ at: 1, speed: 1, skills: ['night', 'bats'] }, { at: 0.5, speed: 1.2, skills: ['night', 'bats', 'drain'] }] },
    desc: 'ใหญ่ครอบทั้ง 5 แถว ราตรีมืดทำให้ระยะยิงทุกตัวลด 40% เรียกแมวแวมไพร์ ดูดเลือดทุกตัวละคร' });
  BOSS('CB_BOSS_KING', { name: 'King Teddy Boss', nameTH: 'บอสราชาหมีตุ๊กตาโซ่ทอง', asset: 'CB_BOSS_KING', span: 5, scale: 4.5, hp: 24000, atk: 140, def: 10, speed: 0.085, reward: { gold: 250 },
    boss: { skillInterval: 6.5, phases: [{ at: 1, speed: 1, skills: ['chain', 'chicks'] }, { at: 0.66, speed: 1.15, skills: ['chain', 'chicks', 'royal'] }, { at: 0.33, speed: 1.35, skills: ['chain', 'quake', 'royal', 'chicks'] }] },
    desc: 'ใหญ่ครอบทั้ง 5 แถว เหวี่ยงโซ่ลากตัวละครที่แรงที่สุดออกจากสนาม เรียกลูกน้อง คำสั่งราชา แผ่นดินไหวทั้งสนาม' });
  D.cbBosses = ['CB_BOSS_EGG', 'CB_BOSS_CHEF', 'CB_BOSS_NURSE', 'CB_BOSS_SHARK', 'CB_BOSS_VAMP', 'CB_BOSS_KING'];

  // ---------- 30 stages ----------
  const BOSS_AT = { 5: 'CB_BOSS_EGG', 10: 'CB_BOSS_CHEF', 15: 'CB_BOSS_NURSE', 20: 'CB_BOSS_SHARK', 25: 'CB_BOSS_VAMP', 30: 'CB_BOSS_KING' };
  const HERO_AT = { 5: 'CB_NET', 10: 'CB_SPATULA', 15: 'CB_MOP', 20: 'CB_WATERGUN', 25: 'CB_FLASH', 30: 'CB_SLING' };
  D.cbHeroReward = HERO_AT;
  const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  D.cbD = n => Math.round(70 + (n - 1) * 5.85);   // difficulty 70 → 240 (chapter 2 ended at ~213)
  D.cbStages = [];
  for (let n = 1; n <= 30; n++) {
    const d = D.cbD(n), r = rng(7700 + n * 31), pool = D.cbZombies.slice(0, Math.min(24, 4 + Math.floor((n - 1) * 0.75))), boss = BOSS_AT[n];
    const fresh = pool.slice(-4), nW = 4 + Math.floor(n / 6) + (boss ? 0 : 0), per = 4 + Math.floor(n / 3) + Math.floor(d / 60);
    const waves = [];
    for (let w = 0; w < nW; w++) {
      const last = w === nW - 1, cnt = Math.max(3, Math.round(per * (0.45 + 0.85 * w / Math.max(1, nW - 1)))), spawns = [];
      const kinds = 2 + Math.min(2, Math.floor(w / 2));
      const wp = pool.slice(0, Math.max(4, Math.round(pool.length * (0.4 + 0.6 * w / Math.max(1, nW - 1)))));   // early waves: lighter zombies, heavy ones later
      for (let k = 0; k < kinds; k++) {
        const id = (k === 0 && w > 0 && r() < 0.6) ? fresh[Math.floor(r() * fresh.length)] : wp[Math.floor(r() * wp.length)];
        spawns.push({ enemy: id, count: Math.max(1, Math.round(cnt / kinds)), interval: Math.max(1.6, 5.5 - w * 0.5 - n * 0.06), lanes: 'random', at: k * 2.5 });
      }
      if (last && boss) {
        spawns.push({ enemy: boss, count: 1, interval: 0, lanes: [3], at: 10, boss: true });
        if (n === 30) spawns.push({ enemy: 'CB_BOSS_EGG', count: 1, interval: 0, lanes: [2], at: 40 });
      }
      waves.push({ delay: w === 0 ? 30 : 12, timeout: 40 + w * 8 + (last && boss ? 90 : 0), final: last, spawns, difficultyMultiplier: 1 });
    }
    const id = 'CB-' + n;
    D.stages[id] = { id, mode: 'cb', event: 'CB', number: n, name: boss ? `บอส: ${EN[boss].nameTH}` : `ชายหาดแมวซอมบี้ ${n}`, map: 'MAP_CB', d, scale: D.difficulty(d),
      startingDonut: 250 + Math.round(d * 2.6), baseHP: Math.round(1000 * D.difficulty(d).atk / 50) * 50, recommendedPower: Math.round(100 * Math.pow(1.03, d - 1)), waves, terrain: [],
      stars: [{ type: 'clear', text: 'ผ่านด่าน' }, { type: 'baseHpAbove', value: 0.7, text: 'ฐานเหลือ HP ≥ 70%' }, n % 3 === 0 ? { type: 'maxUnitsLost', value: 3, text: 'เสียตัวละครไม่เกิน 3 ตัว' } : n % 3 === 1 ? { type: 'collectDonuts', value: 20 + n, text: `เก็บโดนัท ${20 + n} ชิ้น` } : { type: 'timeUnder', value: 420 + n * 10, text: `ผ่านภายใน ${Math.round((420 + n * 10) / 60)} นาที` }],
      reward: { gold: 600 + n * 70, exp: 40 + n * 3, gems: boss ? 150 : 30, cbPaw: 40 + n * 4 + (boss ? 80 : 0), fragments: 4 + Math.floor(n / 4), materials: { cookie: 3 + Math.floor(n / 5), honey: n % 5 === 0 ? 3 : 1, crystal: boss ? 2 : 0, rainbow: n === 30 ? 2 : 0 }, unlock: HERO_AT[n] ? [HERO_AT[n]] : [] } };
    if (boss) D.stages[id].boss = boss;
    D.cbStages.push(id);
  }
  D.cbUnlocked = n => n <= 1 || !!(RK.Save.data.stages['CB-' + (n - 1)] || {}).cleared;

  // ---------- exchange shop ----------
  const CB_PRICE = 400, CB_FRAG = { qty: 20, paw: 40 };
  D.cbShop = [
    { key: 'FRAG_CBRAND', label: 'เศษฮีโร่แมวสุ่ม ×10', icon: 'CB_DECO_SHARK', paw: 30, give: () => { const own = D.cbHeroes.filter(id => RK.Save.isOwned(id)), pool = own.length ? own : D.cbHeroes; return { ['FRAG_' + pool[Math.floor(Math.random() * pool.length)]]: 10 }; } },
    { key: 'frag30', label: 'เศษตัวละครสุ่ม ×30', icon: 'UI_ICON_FRAGMENT', paw: 25, give: () => ({ fragments: 30 }) },
    { key: 'goldfrag', label: 'เศษตัวละครสุ่ม ×30', icon: 'UI_ICON_FRAGMENT', gold: 8000, give: () => ({ fragments: 30 }) },
    { key: 'cookie', label: 'คุกกี้ ×20', icon: (D.materials.cookie || {}).icon, paw: 15, give: () => ({ cookie: 20 }) },
    { key: 'honey', label: 'น้ำผึ้ง ×8', icon: (D.materials.honey || {}).icon, paw: 20, give: () => ({ honey: 8 }) },
    { key: 'crystal', label: 'คริสตัล ×4', icon: (D.materials.crystal || {}).icon, paw: 35, give: () => ({ crystal: 4 }) },
    { key: 'gold', label: 'ทอง ×20,000', icon: 'UI_ICON_COIN', paw: 30, give: () => ({ gold: 20000 }) },
    { key: 'gems', label: 'เพชร ×100', icon: 'UI_ICON_GEM', paw: 60, give: () => ({ gems: 100 }) }
  ];

  // ============================ BATTLE MECHANICS ============================
  const ok = z => z && !z.dying && !z.dead;
  const say = (b, e, txt, col) => b.addDmgText(b.ux(e), b.uy(e) - 70, txt, col || '#FFE14D', 24);
  const hurt = (b, u, z, dmg, extra) => C().applyDamage(b, z, dmg, u.dmgOpts(extra));
  const ahead = (u, z, cells) => { const dx = (z.x - u.x) * u.facing; return dx > -0.25 && dx <= cells + 0.35; };
  const inBand = (z, r) => z.row === r || (z.spanK && Math.abs(z.row - r) <= z.spanK);
  const rowDist = (z, r) => z.spanK ? Math.max(0, Math.abs(z.row - r) - z.spanK) : Math.abs(z.row - r);
  const BAD = ['slow', 'wet', 'stun', 'freeze', 'poison', 'burn', 'bleed'];

  const CB = RK.CB = {
    atk: {}, pick: {},
    // ---------------- hero attacks ----------------
    backline(b, z) {   // chef zombie: throws over the front line at the back-most unit in its row
      let best = null;
      for (const u of b.units) { if (u.row !== z.row || u.dying || u.isDecoy) continue; const d = z.x - (u.col + 0.5); if (d > 0 && d <= z.data.range && z.x <= b.boardMax && (!best || u.col < best.col)) best = u; }
      return best;
    }
  };
  const A_ = CB.atk, P_ = CB.pick;
  A_.cbBroom = (u, b) => {
    u.cbN = (u.cbN || 0) + 1; const big = u.cbN % 3 === 0, d = u.data;
    const hits = b.zombies.filter(z => ok(z) && z.targetable && !z.flying && inBand(z, u.row) && ahead(u, z, d.range));
    hits.forEach(z => {
      hurt(b, u, z, d.atk * (big ? 1.5 : 1));
      if (z.isBoss || z.data.noKnock) return;
      b.knock(z, (big ? 2.6 : 1.4) * u.facing);
      if (big) C().addStatus(z, { type: 'wet', strength: 0.4, duration: 3 });
      if (u.facing > 0 && z.x >= b.map.spawnCol - 0.05 && !z.dying) { C().applyDamage(b, z, z.maxHp * 0.2, { type: 'ice', ignoreDef: true, source: u }); say(b, z, 'จมทะเล!', '#56C8FF'); }
    });
    b.fx(big ? 'spray' : 'wind', u); if (big) b.fx('freeze', { row: u.row, x: u.x + 1.5 * u.facing, side: 'zombie' });
  };
  A_.cbPan = (u, b, t) => { hurt(b, u, t, u.data.atk); if (!t.isBoss) C().addStatus(t, { type: 'stun', strength: 1, duration: 0.5 }); b.fx('slash', t); };
  A_.cbBoomerang = (u, b) => {
    const a = u.data.attack;
    b.spawnProjectile({ side: 'bear', row: u.row, x: u.x + 0.35 * u.facing, speed: (a.projectileSpeed || 8) * u.facing, damage: u.data.atk, type: 'normal', pattern: 'piercing', boomerang: true, img: 'CB_FISH', scale: 1.4,
      range: u.data.range + 0.6, startX: u.x, crit: u.crit, hitsAir: true, source: u, lifetime: 8 });
    RK.Audio.play('projectile');
  };
  P_.cbHook = (u, b) => {   // the FARTHEST zombie in its lane within range
    let best = null;
    for (const z of b.zombiesInRow(u.row)) if (z.targetable && !z.flying && z.x <= b.boardMax && ahead(u, z, u.data.range * (b.cbNight > 0 ? 0.6 : 1)) && (!best || (z.x - best.x) * u.facing > 0)) best = z;
    return best;
  };
  A_.cbHook = (u, b, t) => {
    b.fxLine(u, t);
    if (t.isBoss) { hurt(b, u, t, u.data.atk * 1.5); return; }
    hurt(b, u, t, u.data.atk);
    if (ok(t) && !t.data.noKnock && (t.x - u.x) * u.facing > 1.2) { t.x = u.x + 1.15 * u.facing; b.fx('jump', t); }
    if (ok(t)) { C().addStatus(t, { type: 'stun', strength: 1, duration: 1.6 }); say(b, t, 'ดูด!', '#FFD84A'); }
  };
  A_.cbMist = (u, b) => {
    const x0 = u.facing > 0 ? u.x + 0.5 : u.x - 3.5, amt = 0.35 + 0.03 * ((u.data.skillLv || 1) - 1);
    b.cbZones.push({ type: 'mist', row: u.row, rows: 1, x0, x1: x0 + 3, t: 4, max: 4, amt });
    b.zombies.filter(z => ok(z) && z.targetable && rowDist(z, u.row) <= 1 && z.x >= x0 && z.x <= x0 + 3).forEach(z => hurt(b, u, z, u.data.atk, { type: 'magic' }));
    b.fx('spray', u);
  };
  P_.cbRicochet = (u, b) => u.findAreaTarget(b, { rows: 4, slope: 3 });
  P_.cbMist = (u, b) => u.findAreaTarget(b, { rows: 1, slope: 3 });
  A_.cbRicochet = (u, b, t) => {
    const R = b.grid.rows - 1, dir = t && t.row !== u.row ? Math.sign(t.row - u.row) : (u.row >= R / 2 ? -1 : 1);
    b.spawnProjectile({ side: 'bear', row: u.row, rowf: u.row, zig: dir * 3.5, vrow: dir * 3.5, x: u.x + 0.35 * u.facing, speed: (u.data.attack.projectileSpeed || 7) * u.facing, damage: u.data.atk, type: 'normal', pattern: 'piercing', maxHits: 6,
      img: 'CB_SHELL', scale: 1.1, range: u.data.range + 0.6, startX: u.x, crit: u.crit, hitsAir: true, source: u });
    RK.Audio.play('projectile');
  };
  A_.cbNet = (u, b, t) => {
    const k = 0.35 + 0.01 * ((u.data.skillLv || 1) - 1);
    if (!t.isBoss && !t.isMini && !t.data.helper && t.hp / t.maxHp <= k) {
      say(b, t, 'จับได้!', '#9AD7FF'); b.fx('collect', t); b.kill(t, u); b.donuts += 25; b.addDmgText(b.ux(u), b.uy(u) - 90, '+25 🍩', '#FFE14D', 26); return;
    }
    hurt(b, u, t, u.data.atk); if (ok(t)) C().addStatus(t, { type: 'slow', strength: 0.5, duration: 2.5 }); b.fxLine(u, t);
  };
  A_.cbBox = (u, b, t) => { hurt(b, u, t, u.data.atk); b.knock(t, 0.4 * u.facing); b.fx('slash', t); };
  A_.cbFlip = (u, b, t) => {
    if (t.isBoss || t.flying || t.data.helper) { hurt(b, u, t, u.data.atk * 1.4); b.fx('slash', t); return; }
    hurt(b, u, t, u.data.atk);
    if (ok(t) && !(t.cbAir > 0)) { t.cbAir = 1.2; t.cbLand = u.data.atk * 1.5; t.cbLandSrc = u; say(b, t, 'พลิก!', '#C9D2DC'); }
  };
  A_.cbCone = (u, b) => {
    const dur = 2.5 + 0.1 * ((u.data.skillLv || 1) - 1);
    b.zombies.filter(z => ok(z) && z.targetable && inBand(z, u.row) && ahead(u, z, u.data.range)).forEach(z => {
      hurt(b, u, z, u.data.atk);
      if (z.isBoss || z.data.helper) C().addStatus(z, { type: 'slow', strength: 0.3, duration: 2 });
      else if (ok(z)) { z.cbRev = dur; say(b, z, 'กลับหลังหัน!', '#FF8B2E'); }
    });
    b.fx('wind', u);
  };
  A_.cbWater = (u, b) => {
    const ch = Math.min(3, u.cbCharge || 0), mul = 1 + ch * 0.8;
    b.zombies.filter(z => ok(z) && z.targetable && inBand(z, u.row) && ahead(u, z, u.data.range * (b.cbNight > 0 ? 0.6 : 1))).forEach(z => {
      hurt(b, u, z, u.data.atk * mul, { type: 'ice' }); if (!ok(z)) return;
      C().addStatus(z, { type: 'wet', strength: 0.3, duration: 2 }); if (ch >= 1) b.knock(z, 0.25 * ch * u.facing);
    });
    if (ch >= 2.5) say(b, u, 'ฉีดเต็มแรง!', '#56C8FF');
    u.cbCharge = 0; b.fx('beam', u);
  };
  A_.cbCow = (u, b, t) => { hurt(b, u, t, u.data.atk); b.knock(t, 0.6 * u.facing); b.fx('slash', t); };
  A_.cbMop = (u, b) => {
    const x0 = u.facing > 0 ? u.x + 0.5 : u.x - 3.5;
    b.cbZones.push({ type: 'slick', row: u.row, rows: 0, x0, x1: x0 + 3, t: 5, max: 5, done: {} });
    b.zombies.filter(z => ok(z) && z.targetable && inBand(z, u.row) && z.x >= x0 && z.x <= x0 + 3).forEach(z => hurt(b, u, z, u.data.atk));
    b.fx('spray', u);
  };
  P_.cbFlash = (u, b) => u.findAreaTarget(b, { rows: 1, slope: 3 });
  A_.cbFlash = (u, b) => {
    b.zombies.filter(z => ok(z) && z.targetable && rowDist(z, u.row) <= 1 && ahead(u, z, u.data.range)).forEach(z => { hurt(b, u, z, u.data.atk, { type: 'magic' }); if (ok(z)) z.cbBlind = 3; });
    for (const dr of [-1, 0, 1]) if (u.row + dr >= 0 && u.row + dr < b.grid.rows) b.fx('beam', { row: u.row + dr, x: u.x, side: 'zombie', facing: u.facing });
  };
  P_.cbSnipe = (u, b) => {
    let best = null;
    for (const z of b.zombies) if (ok(z) && z.targetable && z.x <= b.boardMax && !z.data.helper && (!best || z.hp > best.hp)) best = z;
    return best;
  };
  A_.cbSnipe = (u, b, t) => { hurt(b, u, t, u.data.atk + t.maxHp * (t.isBoss ? 0.012 : 0.04), { ignoreDef: true }); b.fxLine(u, t); b.fx('hit', t); };

  // per-tick hero logic (charge, decoys, dash, cleanse). return true = skip the normal attack this tick
  CB.uTick = (u, b, dt) => {
    const d = u.data;
    switch (d.cb) {
      case 'decoy': u.cbLife = (u.cbLife == null ? 15 : u.cbLife) - dt; if (u.cbLife <= 0) b.kill(u); return true;
      case 'watergun': u.cbCharge = Math.min(3, (u.cbCharge || 0) + dt * C().attackRateMult(u)); return false;
      case 'box': {
        u.cbT = (u.cbT == null ? 4 : u.cbT) - dt; if (u.cbT > 0) return false;
        const c = u.col + 2 * u.facing, cell = b.grid.cells[u.row] && b.grid.cells[u.row][c];
        if (!cell || cell.occupied || !b.zombies.some(z => ok(z) && inBand(z, u.row) && ahead(u, z, 7))) { u.cbT = 1; return false; }
        u.cbT = d.cbEvery || 12;
        const def = Object.assign({}, DECOY, { hp: Math.round(u.maxHp * 0.55 * (1 + 0.06 * ((d.skillLv || 1) - 1))), boom: d.atk * 2 });
        const dec = new RK.Unit(b, def, u.row, c, u.owner); dec.isDecoy = true; dec.facing = u.facing; b.units.push(dec); cell.occupied = true; cell.unitId = dec.uid;
        b.fx('place', dec); say(b, dec, 'กล่องล่อ!', '#D9A86B'); return false;
      }
      case 'mop': {
        u.cbT = (u.cbT == null ? 3 : u.cbT) - dt; if (u.cbT > 0) return false; u.cbT = d.cbEvery || 6;
        const heal = 0.06 * (1 + 0.06 * ((d.skillLv || 1) - 1));
        u.neighbors(b, 1).concat([u]).forEach(o => { let c = 0; for (const k of BAD) if (o.status[k]) { delete o.status[k]; c++; } if (o.cbCharm > 0) { o.cbCharm = 0.01; c++; }
          if (o.hp < o.maxHp) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * heal); c++; } if (c) b.fx('heal', o); });
        return false;
      }
      case 'cow': {
        if (u.cbDash > 0) {
          u.cbDash -= dt; const k = 1 - Math.max(0, u.cbDash) / 0.8; u.cbDx = Math.sin(k * Math.PI) * 3.2 * u.facing;
          if (k >= 0.5 && !u.cbDashHit) {
            u.cbDashHit = true; b.shake = Math.max(b.shake || 0, 0.25);
            b.zombies.filter(z => ok(z) && z.targetable && !z.flying && inBand(z, u.row) && ahead(u, z, 5)).forEach(z => {
              hurt(b, u, z, d.atk * 2.5, { type: 'heavy' }); if (!ok(z)) return; b.knock(z, 1 * u.facing); C().addStatus(z, { type: 'stun', strength: 1, duration: 1 }); });
            say(b, u, 'มอ~ พุ่งชน!', '#FFFFFF');
          }
          if (u.cbDash <= 0) u.cbDx = 0;
          return true;
        }
        u.cbT = (u.cbT == null ? 3 : u.cbT) - dt;
        if (u.cbT <= 0 && C().attackRateMult(u) > 0) {
          if (b.zombies.some(z => ok(z) && z.targetable && !z.flying && inBand(z, u.row) && ahead(u, z, 5))) { u.cbT = d.cbEvery || 8; u.cbDash = 0.8; u.cbDashHit = false; return true; }
          u.cbT = 0.5;
        }
        return false;
      }
    }
    return false;
  };

  // ---------------- zombies ----------------
  const spawnAt = (b, id, row, x, scale) => { const z = b.spawnZombie(id, Math.max(0, Math.min(b.grid.rows - 1, row)), { x, minion: true, scale: scale || b.scale }); return z; };
  const unitsAhead = (b, z, cells, rows) => b.units.filter(u => !u.dying && Math.abs(u.row - z.row) <= (rows || 0) + (z.spanK || 0) && z.x - (u.col + 0.5) > -0.3 && z.x - (u.col + 0.5) <= cells);
  CB.zTick = (z, b, dt) => {
    const d = z.data;
    if (!z.cbInit) {
      z.cbInit = 1; if (d.statusImmune) z.statusImmune = d.statusImmune; if (d.cbGhost) z.cbGhost = true; if (d.cbLife) z.cbLife = d.cbLife;
      z.cbT = { mummy: 4, bride: 5, police: 4, wizard: 4, builder: 5, bunny: 2.6, panda: 0.5, lion: 5, dino: 5, farmer: 4, samurai: 3, kitsune: 4, zigzag: 2.2 }[d.cb] || 3;
      if (d.cb === 'jiangshi') z.cbHop = RK.RNG.range(0, 0.6);
    }
    if (z.cbLife != null) { z.cbLife -= dt; if (z.cbLife <= 0) {
      if (d.cb === 'seed') { const n = spawnAt(b, 'CB_ZIGZAG', z.row, z.x); if (n) { n.anim.spawn = 0.5; say(b, n, 'งอก!', '#7CF06B'); } }
      z.cbQuiet = true; b.kill(z); return true; } }
    if (z.cbBlind > 0) z.cbBlind -= dt;
    if (z.cbParry > 0) z.cbParry -= dt;
    if (d.cb === 'wall' || d.cb === 'seed') return true;
    // ---- statuses from cat heroes (work on every zombie) ----
    if (z.cbAir > 0) { z.cbAir -= dt; if (z.cbAir <= 0) { z.cbAir = 0; C().applyDamage(b, z, z.cbLand || 0, { type: 'heavy', ignoreDef: true, source: z.cbLandSrc }); if (ok(z)) { b.knock(z, 0.6); b.fx('dirt', z); } } return true; }
    if (z.cbDive > 0) {
      z.cbDive -= dt; z.hidden = true; z.x = Math.max(b.map.baseCol + 0.6, z.x - (z.isBoss ? 0.5 : (d.speed || 0.2) * 2.5) * dt);
      if (z.cbDive <= 0) { z.hidden = false; if (z.cbDiveRow != null) { z.row = z.cbDiveRow; z.cbDiveRow = null; } b.fx('dirt', z); say(b, z, 'โผล่!', '#56C8FF'); }
      return true;
    }
    if (z.cbBat > 0) {
      z.cbBat -= dt; z.hidden = true; z.x = Math.max(b.map.baseCol + 0.6, z.x - 0.9 * dt);
      if (z.cbBat <= 0) { z.hidden = false; z.hp = Math.min(z.maxHp, z.hp + z.maxHp * 0.2); b.fx('heal', z); }
      return true;
    }
    if (z.cbRev > 0) {
      z.cbRev -= dt; const sm = C().speedMult(z);
      if (sm > 0) { z.state = 'walk'; z.x = Math.min(b.map.spawnCol, z.x + Math.max(0.15, d.speed || 0.2) * sm * dt); z.anim.phase += dt * 6; }
      return true;
    }
    if (z.anim.jump > 0) return false;
    // ---- own behaviours ----
    const onBoard = z.x <= b.boardMax;
    if (z.cbT != null && onBoard) z.cbT -= dt;
    switch (d.cb) {
      case 'zigzag': if (z.cbT <= 0 && z.state === 'walk') { z.cbT = 2.2; const R = b.grid.rows - 1; z.cbDir = z.cbDir || (RK.RNG.next() < 0.5 ? 1 : -1); if (z.row + z.cbDir < 0 || z.row + z.cbDir > R) z.cbDir = -z.cbDir; z.row += z.cbDir; b.fx('jump', z); } break;
      case 'mummy': if (z.cbT <= 0) { const t = unitsAhead(b, z, 4).sort((p, q) => q.col - p.col)[0]; z.cbT = t ? 7 : 1; if (t) { C().addStatus(t, { type: 'stun', strength: 1, duration: 2.5 }); b.fxLine(z, t); say(b, t, 'โดนมัด!', '#E8E0D0'); } } break;
      case 'bride': if (z.cbT <= 0) { const t = unitsAhead(b, z, 3.5).filter(u => !u.isFactory && !u.isDecoy && !(u.cbCharm > 0)).sort((p, q) => q.col - p.col)[0]; z.cbT = t ? 9 : 1;
        if (t) { t.cbFacing0 = t.facing; t.facing = -t.facing; t.cbCharm = 4; b.fxLine(z, t); say(b, t, 'หลงเสน่ห์ 💗', '#FF7FB0'); } } break;
      case 'vamp': if (!z.cbBatUsed && z.hp < z.maxHp * 0.5) { z.cbBatUsed = true; z.cbBat = 2.5; say(b, z, 'ร่างค้างคาว!', '#B07CFF'); return true; } break;
      case 'police': if (z.cbT <= 0) { const ts = unitsAhead(b, z, 3.5); z.cbT = ts.length ? 8 : 1; if (ts.length) { ts.forEach(u => C().addStatus(u, { type: 'stun', strength: 1, duration: 1.2 })); say(b, z, 'ปี๊ด! หยุด!', '#5AA0FF'); b.fx('roar', z); } } break;
      case 'wizard': if (z.cbT <= 0) {   // warp up to 2 cells, but never past the first character in its lane (lands right in front of it)
        if (b.blockerFor(z)) { z.cbT = 0.5; break; } z.cbT = 7;
        let to = z.x - 2; for (const u of b.units) if (!u.dying && u.row === z.row && u.col + 0.5 < z.x) to = Math.max(to, u.col + 1.05);
        if (to < z.x - 0.3) { z.x = Math.max(b.map.baseCol + 0.5, to); b.fx('summon', z); say(b, z, 'วาร์ป!', '#B07CFF'); } } break;
      case 'builder': if (z.cbT <= 0) { z.cbT = 9; if (!b.zombies.some(o => o.data.cb === 'wall' && ok(o) && o.row === z.row && Math.abs(o.x - (z.x - 0.7)) < 0.8)) { const w = spawnAt(b, 'CB_SANDWALL', z.row, z.x - 0.7); if (w) say(b, w, 'ก่อปราสาท!', '#E6C27A'); } } break;
      case 'shark': if (!z.cbDiveUsed && z.hp < z.maxHp * 0.6) { z.cbDiveUsed = true; z.cbDive = 3; say(b, z, 'ดำทราย!', '#56C8FF'); return true; } break;
      case 'bunny': if (z.cbT <= 0) { if (b.blockerFor(z) && z.cbOver) { z.cbT = 0.5; break; } if (b.blockerFor(z)) z.cbOver = true; z.cbT = 2.6; const R = b.grid.rows - 1; let nr = z.row + (RK.RNG.next() < 0.5 ? -1 : 1); if (nr < 0 || nr > R) nr = z.row * 2 - nr; z.row = U.clamp(nr, 0, R); z.anim.jump = 0.6; z.jumpSpeed = 1.1 / 0.6; z.jumped = true; return false; } break;
      case 'panda':
        if (z.cbRolling) {
          if (C().speedMult(z) === 0) break;
          const bl = b.blockerFor(z); z.anim.phase += dt * 20;
          if (bl) { z.cbRolling = false; C().applyDamage(b, bl, z.atk * 3, { type: 'heavy', source: z }); C().addStatus(bl, { type: 'stun', strength: 1, duration: 1 }); C().addStatus(z, { type: 'stun', strength: 1, duration: 1.5 }); b.shake = 0.2; say(b, bl, 'ชนเต็ม ๆ!', '#FF5A5A'); return true; }
          z.x -= (d.speed || 0.15) * 6 * dt; z.state = 'walk';
          if (z.x <= b.map.baseCol + 0.45) { z.cbRolling = false; b.damageBase(z.atk * 2, z); }
          return true;
        }
        if (z.cbT <= 0 && !b.blockerFor(z)) { z.cbT = 10; z.cbRolling = true; say(b, z, 'กลิ้ง!', '#FFFFFF'); return true; }
        break;
      case 'lion': if (z.cbT <= 0) { const ts = unitsAhead(b, z, 4); z.cbT = ts.length ? 9 : 1; if (ts.length) { ts.forEach(u => C().addStatus(u, { type: 'slow', strength: 0.5, duration: 4 })); b.zombies.forEach(o => { if (ok(o) && Math.abs(o.row - z.row) <= 1 && Math.abs(o.x - z.x) <= 2) o.speedBuff = 3; }); b.fx('roar', z); say(b, z, 'โฮก!!', '#FFB347'); } } break;
      case 'dino': if (z.cbT <= 0 && z.state !== 'walk') { z.cbT = 7;
        b.units.filter(u => !u.dying && Math.abs(u.row - z.row) <= 1 && Math.abs(u.col + 0.5 - z.x) <= 1.6).forEach(u => { C().applyDamage(b, u, z.atk * 1.2, { type: 'heavy', source: z }); C().addStatus(u, { type: 'stun', strength: 1, duration: 0.7 }); });
        b.traps.forEach(t => { if (t.alive && Math.abs(t.row - z.row) <= 1 && Math.abs(t.x - z.x) <= 2) { t.alive = false; b.fx('death', t); } }); b.shake = 0.35; say(b, z, 'ตึง!!', '#FF8A5B'); }
        else if (z.cbT <= 0) z.cbT = 0.5; break;
      case 'farmer': if (z.cbT <= 0 && z.state === 'walk') { z.cbT = 8; const s = spawnAt(b, 'CB_SEED', z.row, z.x + 0.2); if (s) say(b, s, 'ปลูก!', '#7CF06B'); } break;
      case 'samurai': if (z.cbT <= 0) { z.cbT = 6; z.cbParry = 2; say(b, z, 'ตั้งท่า!', '#FFD54A'); } break;
      case 'jiangshi':
        if (C().speedMult(z) === 0 || z.state !== 'walk' && b.blockerFor(z)) break;
        z.cbHop -= dt; if (z.cbHop <= 0 && !b.blockerFor(z)) { z.cbHop = 1.0; z.anim.jump = 0.45; z.jumpSpeed = 0.7 / 0.45; z.jumped = true; } break;
      case 'kitsune': if (z.cbT <= 0) { z.cbT = 10; for (const dr of [-1, 1]) { const r = z.row + dr; if (r < 0 || r >= b.grid.rows) continue; const f = spawnAt(b, 'CB_FOXFAKE', r, z.x + 0.1); if (f) f.anim.spawn = 0.5; } b.fx('summon', z); } break;
    }
    return false;
  };
  // zombie melee hit add-ons. return true = skip the default damage
  CB.zHit = (z, b, target, hits) => {
    const d = z.data;
    if (d.cb === 'reaper') hits.forEach(u => { if (!u.dying && u.hp / u.maxHp < 0.25) { say(b, u, 'เก็บวิญญาณ!', '#B07CFF'); C().applyDamage(b, u, u.hp + (u.armorHp || 0) + (u.shieldHp || 0) + 9999, { type: 'magic', ignoreDef: true, source: z }); } });
    if (d.cb === 'bee') { const s = target.status.poison; if (s) { s.strength = Math.min(5 * 8, s.strength + 8); s.t = 5; } else C().addStatus(target, { type: 'poison', strength: 8, duration: 5 }); }
    if (d.cb === 'prisoner') { const back = b.units.find(u => !u.dying && u.row === target.row && u.col === target.col - 1); if (back) C().applyDamage(b, back, z.atk * 0.7, { type: 'heavy', source: z, melee: true }); }
    return false;
  };
  CB.absorb = (z, s) => {
    if (!BAD.includes(s.type)) return false;
    z.speedBuff = Math.max(z.speedBuff, 1.5); z.shieldHp = Math.min(z.maxHp * 0.6, (z.shieldHp || 0) + z.maxHp * 0.05); z.maxShield = Math.max(z.maxShield || 0, z.shieldHp);
    return true;
  };
  // kill hook. return true = the death is cancelled / handled here
  CB.onKill = (b, e, src) => {
    if (e.isDecoy) {
      e.dying = 0.4; e.hp = 0; const cell = b.grid.cells[e.row][e.col]; if (cell.unitId === e.uid) { cell.occupied = false; cell.unitId = null; }
      b.zombies.filter(z => ok(z) && inBand(z, e.row) && Math.abs(z.x - e.x) <= 1.3).forEach(z => { C().applyDamage(b, z, e.data.boom || 60, { type: 'heavy', ignoreDef: true }); if (ok(z)) C().addStatus(z, { type: 'stun', strength: 1, duration: 1.2 }); });
      b.fx('explode', e); return true;
    }
    if (e.side !== 'zombie') return false;
    const d = e.data;
    if (d.cb === 'frank' && !e.cbRevived) { e.cbRevived = true; e.hp = Math.round(e.maxHp * 0.5); e.status = {}; C().addStatus(e, { type: 'stun', strength: 1, duration: 1.5 }); b.fx('summon', e); say(b, e, '⚡ ฟื้นคืนชีพ!', '#FFE14D'); return true; }
    if (!e.isBoss && !e.cbRevived && !d.noRevive && !e.cbQuiet) {
      const n = b.zombies.find(o => o !== e && ok(o) && o.data.cb === 'nurse' && !(o.cbRevCd > b.t) && Math.abs(o.row - e.row) <= 1 && Math.abs(o.x - e.x) <= 2.5);
      if (n) { n.cbRevCd = b.t + 8; e.cbRevived = true; e.hp = Math.round(e.maxHp * 0.4); e.status = {}; e.armorHp = 0; b.fx('heal', e); b.fxLine(n, e); say(b, e, 'พยาบาลชุบชีวิต!', '#FF9ECF'); return true; }
    }
    if (d.cb === 'angel') b.zombies.forEach(o => { if (o !== e && ok(o) && Math.abs(o.row - e.row) <= 1 && Math.abs(o.x - e.x) <= 2) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.25); b.fx('heal', o); } });
    if (!e.isBoss && !d.helper && !e.cbQuiet) { const L = b.cbDead || (b.cbDead = []); L.push(d.id); if (L.length > 8) L.shift(); }
    return false;
  };
  // damage multiplier (0 = miss)
  CB.dmgMod = (b, t, o) => {
    const s = o.source;
    if (s && s.side === 'zombie' && s.cbBlind > 0 && RK.RNG.next() < 0.6) { b.addDmgText(b.ux(t), b.uy(t) - 60, 'พลาด!', '#FFFFFF', 22); return 0; }
    if (t.side !== 'zombie') return 1;
    let m = 1;
    if (t.cbVuln) m *= 1 + t.cbVuln;
    if (t.cbAir > 0) m *= 1.6;
    if (t.cbDR) m *= 1 - t.cbDR;
    if (t.cbParry > 0 && o.fromFront !== false && s && s.side === 'bear') {
      m *= 0.1;
      if (!s.dying && s.row === t.row && Math.abs(s.x - t.x) <= 1.6 && !(t.cbCounter > b.t)) { t.cbCounter = b.t + 0.5; C().applyDamage(b, s, t.atk * 1.5, { type: 'heavy', source: t }); say(b, t, 'สวนกลับ!', '#FFD54A'); }
    }
    return m;
  };
  // world tick: zones, auras, parry, charm, night, food drops
  CB.tick = (b, dt) => {
    if (!b.cbZones) { b.cbZones = []; b.cbNight = 0; b.cbDrops = []; }
    if (b.cbNight > 0) b.cbNight -= dt;
    for (const f of b.cbDrops) f.t += dt; if (b.cbDrops.length) b.cbDrops = b.cbDrops.filter(f => f.t < f.max);
    for (const z of b.zombies) { z.cbVuln = 0; z.cbDR = 0; }
    for (const zn of b.cbZones) {
      zn.t -= dt;
      for (const z of b.zombies) {
        if (!ok(z) || z.x < zn.x0 || z.x > zn.x1 || rowDist(z, zn.row) > zn.rows) continue;
        if (zn.type === 'mist') z.cbVuln = Math.max(z.cbVuln, zn.amt);
        else if (zn.type === 'slick' && !zn.done[z.uid] && !z.flying && !z.isBoss && !z.hidden) { zn.done[z.uid] = 1; C().addStatus(z, { type: 'stun', strength: 1, duration: 1.2 }); b.knock(z, 0.5); say(b, z, 'ลื่น!', '#8EE6FF'); }
      }
    }
    if (b.cbZones.length) b.cbZones = b.cbZones.filter(z => z.t > 0);
    for (const a of b.zombies) if (a.data.cb === 'angel' && ok(a)) for (const z of b.zombies) if (z !== a && ok(z) && rowDist(z, a.row) <= 1 && Math.abs(z.x - a.x) <= 1.5) z.cbDR = 0.3;
    for (const u of b.units) {
      if (u.cbCharm > 0) { u.cbCharm -= dt; if (u.cbCharm <= 0) { u.facing = u.cbFacing0 || 1; u.cbCharm = 0; } }
      if (u.data.cb === 'pan' && !u.dying && C().attackRateMult(u) > 0) {
        for (const p of b.projectiles) {
          if (!p.alive || p.side !== 'zombie' || Math.abs(p.row - u.row) > 1 || p.x < u.x - 0.2 || p.x > u.x + 1.1) continue;
          Object.assign(p, { side: 'bear', speed: Math.abs(p.speed) * 1.4, damage: p.damage * 2 + u.data.atk, startX: p.x, range: 12, hit: new Set(), pattern: 'single', arc: false, toBase: false, source: u, hitsAir: true, status: null });
          b.fx('shield', u); say(b, u, 'ตีกลับ!', '#FFC24A');
        }
      }
    }
  };

  // ---------------- giant boss skills ----------------
  const band = (z, b) => { const lo = z.row - (z.spanK || 0), hi = z.row + (z.spanK || 0); return b.units.filter(u => !u.dying && u.row >= lo && u.row <= hi); };
  const randUnits = (b, n) => { const L = b.units.filter(u => !u.dying && !u.isDecoy); const out = []; while (L.length && out.length < n) out.push(L.splice(Math.floor(RK.RNG.next() * L.length), 1)[0]); return out; };
  const FOOD = ['CB_ONIGIRI', 'CB_TAIYAKI', 'CB_CAKE', 'CB_PUDDING'];
  CB.bossSkill = (b, z, sk) => {
    const rows = b.grid.rows, k = z.spanK || 0, cx = z.x;
    const ban = (t, s) => { b.banner = { text: t, sub: s || z.data.nameTH, t: 1.6, final: true }; };
    switch (sk) {
      case 'eggRoll': { const nr = U.clamp(z.row + (RK.RNG.next() < 0.5 ? -1 : 1), k, rows - 1 - k); if (nr !== z.row) { z.row = nr; b.fx('dirt', z); } z.speedBuff = 2; break; }
      case 'yolk': band(z, b).filter(u => cx - (u.col + 0.5) <= 4).forEach(u => { C().applyDamage(b, u, z.atk * 0.5, { source: z }); C().addStatus(u, { type: 'slow', strength: 0.5, duration: 4 }); }); ban('ไข่แดงสาด!', 'ตัวละครช้าลง 50%'); break;
      case 'foodRain': randUnits(b, 6).forEach((u, i) => { b.cbDrops.push({ img: FOOD[i % 4], x: b.ux(u), y: b.uy(u), t: -i * 0.08, max: 0.7 }); C().applyDamage(b, u, z.atk * 0.8, { type: 'heavy', source: z }); C().addStatus(u, { type: 'burn', strength: 8, duration: 3 }); }); ban('ฝนอาหารร้อน!'); break;
      case 'steal': { const n = Math.floor(b.donuts * 0.25); if (n > 0) { b.donuts -= n; z.hp = Math.min(z.maxHp, z.hp + n * 20); b.fx('heal', z); ban(`ขโมยโดนัท ${n}!`, 'บอสเอาไปฟื้น HP'); } break; }
      case 'feast': b.zombies.forEach(o => { if (ok(o) && o !== z) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15); o.speedBuff = 3; } }); ban('งานเลี้ยงซอมบี้!', 'ซอมบี้ทั้งหมดฟื้น 15% + เร็วขึ้น'); break;
      case 'massHeal': b.zombies.forEach(o => { if (ok(o)) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o === z ? 0.05 : 0.18)); b.fx('heal', o); } }); ban('ฮีลหมู่!', 'ซอมบี้ทุกตัวฟื้น HP'); break;
      case 'sleep': randUnits(b, 3).forEach(u => { C().addStatus(u, { type: 'stun', strength: 1, duration: 4 }); b.fxLine(z, u); say(b, u, 'Zzz', '#B9C8FF'); }); ban('เข็มยานอนหลับ!'); break;
      case 'revive': { const L = (b.cbDead || []).splice(-3); L.forEach((id, i) => { const n = spawnAt(b, id, U.clamp(z.row + i - 1, 0, rows - 1), cx + 0.6); if (n) b.fx('heal', n); }); if (L.length) ban('ชุบชีวิต!', `ซอมบี้ฟื้น ${L.length} ตัว`); break; }
      case 'tidal': { band(z, b).forEach(u => { C().applyDamage(b, u, z.atk * 0.7, { type: 'ice', source: z }); C().addStatus(u, { type: 'stun', strength: 1, duration: 1.5 }); });
        for (let r = z.row - k; r <= z.row + k; r++) for (let c = 0; c < b.cols; c += 2) b.cbDrops.push({ img: 'CB_WAVE', x: b.grid.colToX(r, c + 0.5), y: b.grid.footY(r) - 40, t: -c * 0.03, max: 0.7, rise: true });
        ban('คลื่นยักษ์!', 'ตัวละคร 3 แถวมึน 1.5 วิ'); b.shake = 0.3; break; }
      case 'dive': z.cbDive = 2.5; z.cbDiveRow = U.clamp(Math.floor(RK.RNG.next() * rows), k, rows - 1 - k); ban('ดำทราย!', 'บอสหายตัว จะโผล่แถวใหม่'); break;
      case 'bite': { const L = band(z, b).filter(u => cx - (u.col + 0.5) <= 2.2 && cx - (u.col + 0.5) > -0.5); const col = L.length ? Math.max(...L.map(u => u.col)) : null;
        L.filter(u => u.col === col).forEach(u => { C().applyDamage(b, u, z.atk * 3, { type: 'heavy', source: z }); b.fx('slash', u); }); if (L.length) ban('งับ!!'); break; }
      case 'night': b.cbNight = 7; ban('ราตรีมืดมิด!', 'ระยะยิงของทุกตัวลด 40% 7 วิ'); break;
      case 'bats': for (let i = 0; i < 3; i++) spawnAt(b, 'CB_VAMP', Math.floor(RK.RNG.next() * rows), cx + 0.6 + i * 0.3); ban('ฝูงค้างคาว!'); break;
      case 'drain': { let sum = 0; b.units.forEach(u => { if (u.dying || u.isFactory) return; sum += C().applyDamage(b, u, u.maxHp * 0.07, { type: 'magic', ignoreDef: true, source: z }); }); z.hp = Math.min(z.maxHp, z.hp + sum); b.fx('heal', z); ban('ดูดเลือดทั้งสนาม!'); break; }
      case 'chain': {
        const t = b.units.filter(u => !u.dying && !u.isFactory && !u.isDecoy).sort((p, q) => (q.data.atk || 0) - (p.data.atk || 0))[0]; if (!t) break;
        b.fxLine(z, t); t.dying = 0.35; t.sold = true; const cell = b.grid.cells[t.row][t.col]; cell.occupied = false; cell.unitId = null;
        const p = b.players.find(q => q.id === t.owner) || b.players[0]; if (p && p.cd) p.cd[t.data.id] = 0; b.donuts += Math.floor(t.spent * 0.5);
        ban('โซ่ราชา!', `${t.data.nameTH} ถูกลากออกจากสนาม (คืนการ์ด + โดนัทครึ่งหนึ่ง)`); break;
      }
      case 'chicks': for (let i = 0; i < 4; i++) spawnAt(b, i % 2 ? 'CB_BUNNY' : 'CB_ZIGZAG', i + (rows > 4 ? 0 : -1) + (i >= 2 ? 1 : 0), cx + 0.6); ban('ทหารราชา!'); break;
      case 'royal': b.zombies.forEach(o => { if (ok(o)) { o.speedBuff = 6; if (!o.cbRoyal && o !== z) { o.cbRoyal = 1; o.atk *= 1.15; } } }); ban('คำสั่งราชา!', 'ซอมบี้ทุกตัวเร็วและแรงขึ้น'); break;
      case 'quake': b.units.forEach(u => { if (!u.dying) C().addStatus(u, { type: 'stun', strength: 1, duration: 1.2 }); }); b.shake = 0.5; ban('แผ่นดินไหว!', 'ตัวละครทั้งสนามมึน 1.2 วิ'); break;
    }
  };
  // egg boss: shell breaks → hatch 6 kittens + run fast
  const _zt = CB.zTick;
  CB.zTick = (z, b, dt) => {
    if (z.data.egg && !z.cbHatched && z.maxArmor > 0 && z.armorHp <= 0) {
      z.cbHatched = true; z.boss.speedMul *= 2; z.armorReduction = 0;
      for (let i = 0; i < 6; i++) spawnAt(b, i % 3 === 2 ? 'CB_BUNNY' : 'CB_ZIGZAG', i % b.grid.rows, z.x + 0.4 + (i % 2) * 0.4);
      b.banner = { text: 'ไข่แตก!', sub: 'ฟักลูกแมวซอมบี้ 6 ตัว · บอสวิ่งเร็ว ×2', t: 2, final: true }; b.shake = 0.4;
    }
    return _zt(z, b, dt);
  };

  CB.onWin = (st, first) => { const sd = RK.Save.data, s = sd.cbEvent || (sd.cbEvent = { best: 0 }); s.best = Math.max(s.best || 0, st.number); };

  // ---------------- drawing ----------------
  CB.drawUnder = (b, ctx) => {
    if (!b.cbZones) return;
    const g = b.grid;
    for (const zn of b.cbZones) {
      const a = Math.min(1, zn.t / 0.6) * (zn.type === 'mist' ? 0.32 : 0.38);
      for (let r = Math.max(0, zn.row - zn.rows); r <= Math.min(g.rows - 1, zn.row + zn.rows); r++) for (let c = Math.max(0, Math.floor(zn.x0)); c < Math.min(g.cols, Math.ceil(zn.x1)); c++)
        RK.BattleView.poly(ctx, g.cellPoly(r, c), zn.type === 'mist' ? `rgba(120,240,150,${a})` : `rgba(140,220,255,${a})`, zn.type === 'slick' ? `rgba(255,255,255,${a + 0.2})` : null);
    }
  };
  CB.drawOver = (b, ctx) => {
    if (b.cbNight > 0) { ctx.fillStyle = `rgba(20,10,60,${0.42 * Math.min(1, b.cbNight / 0.6)})`; ctx.fillRect(0, 0, E.W, E.H); }
    for (const z of b.zombies) {
      if (z.dying) continue;
      if (z.cbParry > 0) { const x = b.ux(z), y = b.uy(z); ctx.strokeStyle = 'rgba(255,215,90,0.9)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x - 30, y, 46, Math.PI * 0.6, Math.PI * 1.4); ctx.stroke(); }
      if (z.cbBlind > 0) UI.text(ctx, '✦', b.ux(z) + 18, b.uy(z) - 58, { size: 26, color: '#FFF27A' });
      if (z.cbRev > 0) UI.text(ctx, '↻', b.ux(z), b.uy(z) - 62, { size: 30, color: '#FF8B2E' });
      if (z.cbBat > 0) A.drawFit(ctx, 'CB_Z_VAMP', b.ux(z) - 30, b.uy(z) - 110 + Math.sin(b.t * 12) * 8, 60, 50);
    }
    for (const u of b.units) if (u.cbCharm > 0 && !u.dying) UI.text(ctx, '💗', b.ux(u), b.uy(u) - 70 + Math.sin(b.t * 6) * 4, { size: 26, outline: false });
    for (const f of b.cbDrops || []) {
      if (f.t < 0) continue; const k = f.t / f.max;
      ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      if (f.rise) A.drawFit(ctx, f.img, f.x - 50, f.y - 40 - Math.sin(k * Math.PI) * 40, 100, 80); else A.drawFit(ctx, f.img, f.x - 34, f.y - 380 * (1 - Math.min(1, k * 1.6)) - 30, 68, 60);
      ctx.restore();
    }
  };

  // ============================ SCENES ============================
  // loading screen (user art) shown when entering the event
  Scenes.cbLoading = Scenes.make({   // kind 'cb' = Cat Beach art, 'zr' = Zombie Rush art (both user art)
    init(a) { this.p = 0; this.next = a.next; this.kind = a.kind || 'cb'; const ids = this.kind === 'zr' ? ['MAP_ZR', 'BG_ZR_LOADING'] : ['MAP_CB', 'BG_CB_LOADING']; this.ready = false; A.load(ids).catch(() => {}).then(() => { this.ready = true; }); },
    update(dt) { this.t += dt; this.p = Math.min(this.ready ? 1 : 0.9, this.p + dt * (this.ready ? 1.3 : 0.5)); if (this.p >= 1 && this.t > 1.2) E.setScene(this.kind === 'zr' ? Scenes.zrush : Scenes.catbeach, this.next || {}); },
    draw(ctx) { if (this.kind === 'zr') CB.drawZrLoading(ctx, this.p); else CB.drawLoading(ctx, this.p); }
  });
  CB.drawZrLoading = (ctx, p) => {
    const bg = A.images.BG_ZR_LOADING;
    if (bg) ctx.drawImage(bg, 0, 0, E.W, E.H); else { ctx.fillStyle = '#2A1038'; ctx.fillRect(0, 0, E.W, E.H); }
    ctx.fillStyle = '#3A1550'; UI.roundRect(ctx, 545, 846, 582, 42, 21); ctx.fill();
    ctx.fillStyle = '#FF6FB5'; UI.roundRect(ctx, 549, 850, Math.max(34, 574 * p), 34, 17); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; UI.roundRect(ctx, 553, 853, Math.max(26, 566 * p), 12, 6); ctx.fill();
    UI.text(ctx, `Now Loading... ${Math.round(p * 100)}%`, 836, 868, { size: 26, color: '#fff', outlineColor: '#3A1550' });
  };
  CB.drawLoading = (ctx, p) => {
    const bg = A.images.BG_CB_LOADING;
    if (bg) ctx.drawImage(bg, 0, 0, E.W, E.H); else { ctx.fillStyle = '#BFE8FF'; ctx.fillRect(0, 0, E.W, E.H); }
    ctx.fillStyle = '#FFF8EE'; UI.roundRect(ctx, 372, 826, 920, 84, 30); ctx.fill();
    ctx.fillStyle = '#E9D3BC'; UI.roundRect(ctx, 384, 853, 896, 40, 20); ctx.fill();
    const w = Math.max(40, 896 * p); ctx.fillStyle = '#FF8FC0'; UI.roundRect(ctx, 384, 853, w, 40, 20); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; UI.roundRect(ctx, 392, 857, Math.max(24, w - 16), 12, 6); ctx.fill();
    A.drawFit(ctx, 'CB_ICON_PAW', 384 + w - 34, 840, 68, 62);
    UI.text(ctx, `${Math.round(p * 100)}%`, 830, 874, { size: 26, color: '#fff', outlineColor: '#B5457A' });
  };
  const PAW = () => RK.Eco.get('cbPaw');
  Scenes.catbeach = Scenes.make({
    init(a) {
      this.tab = a.tab || 0; this.page = a.page || 0;
      const sd = RK.Save.data;
      if (!sd.cbGift) { sd.cbGift = 1; const got = RK.Eco.grant({ cbPaw: 150, gems: 150, CB_BROOM: 1 }); RK.Save.save('cb-gift'); setTimeout(() => UI.showRewards('ของขวัญเปิดอีเว้นท์แมวซอมบี้บุกชายหาด!', got), 200); }
    },
    draw(ctx) {
      const sd = RK.Save.data;
      Scenes.frame(ctx, { title: 'แมวซอมบี้บุกชายหาด', bg: 'MAP_CB', back: () => E.setScene(Scenes.lobby), cur: ['gold', 'gems', 'cbPaw'] });
      UI.tabs(ctx, ['ด่าน 30 ด่าน', 'ฮีโร่แมว 15 ตัว', 'ซอมบี้แมว + บอส', 'ร้านแลกเหรียญ 🐾'], this.tab, 40, 110, 1600, 62, i => { this.tab = i; this.page = 0; });
      if (this.tab === 0) this.drawStages(ctx, sd);
      else if (this.tab === 1) this.drawHeroes(ctx, sd);
      else if (this.tab === 2) this.drawZombies(ctx);
      else this.drawShop(ctx, sd);
    },
    drawStages(ctx, sd) {
      UI.panel(ctx, 40, 186, 520, 730, {});
      ctx.save(); UI.roundRect(ctx, 56, 200, 488, 163, 16); ctx.clip(); A.drawFit(ctx, 'CB_BANNER', 56, 200, 488, 163); ctx.restore();
      const best = (sd.cbEvent || {}).best || 0;
      UI.text(ctx, `ผ่านแล้ว ${best} / 30 ด่าน`, 300, 392, { size: 26, color: '#2477B8', outline: false });
      Scenes.progressBar(ctx, 80, 414, 440, 24, best / 30, '#56C8FF');
      UI.para(ctx, 'ด่านยากขึ้นเรื่อย ๆ ทุกด่าน · ซอมบี้แมว 24 แบบท่าแปลกใหม่ · บอสยักษ์คลุม 3–5 แถวทุก 5 ด่าน · ชนะบอสได้ฮีโร่แมวทันที!', 70, 452, 460, { size: 19 });
      A.drawFit(ctx, 'CB_ICON_PAW', 70, 560, 60, 56);
      UI.text(ctx, `เหรียญอุ้งเท้า ${RK.Eco.fmt(PAW())}`, 140, 588, { size: 26, color: '#6B3F1C', outline: false, align: 'left' });
      UI.text(ctx, 'ได้จากทุกด่าน (ครั้งแรกเต็ม · เล่นซ้ำ 60%)', 300, 628, { size: 18, color: '#9A6A3A', outline: false });
      UI.btn(ctx, { x: 70, y: 660, w: 460, h: 96, label: '🐾 ร้านแลกเหรียญ', color: 'pink', forcePill: true, size: 32 }, () => { this.tab = 3; this.page = 0; });
      UI.btn(ctx, { x: 70, y: 776, w: 460, h: 96, label: 'ดูฮีโร่แมว 15 ตัว', color: 'blue', forcePill: true, size: 30 }, () => { this.tab = 1; });
      // 30 nodes: 6 × 5
      UI.panel(ctx, 580, 186, 1060, 730, {});
      for (let i = 0; i < 30; i++) {
        const n = i + 1, col = i % 6, row = Math.floor(i / 6), x = 600 + col * 172, y = 202 + row * 142, st = D.stages['CB-' + n], rec = sd.stages[st.id], open = D.cbUnlocked(n), boss = st.boss;
        UI.box(ctx, x, y, 160, 130, !open ? '#D8D0C4' : rec && rec.cleared ? '#E3F7E0' : boss ? '#FFE3E3' : '#FFF9EE', boss ? '#FF6B6B' : '#D9B98C', 16);
        if (boss) A.fitImg(ctx, A.get(EN[boss].asset), x + 82, y + 4, 76, 80, true);
        else { const ic = st.waves[st.waves.length - 1].spawns[0].enemy; A.fitImg(ctx, A.get(EN[ic].asset), x + 92, y + 10, 62, 66, true); }
        UI.text(ctx, String(n), x + 42, y + 40, { size: 40, color: boss ? '#D33' : '#6B3F1C', outlineColor: '#fff' });
        if (D.cbHeroReward[n] && !(rec && rec.cleared)) A.fitImg(ctx, A.get(CH[D.cbHeroReward[n]].asset), x + 6, y + 62, 46, 44, true);
        const stars = rec ? rec.stars.filter(Boolean).length : 0;
        UI.text(ctx, open ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '🔒', x + 80, y + 108, { size: 22, color: '#F0A81A', outline: false });
        UI.text(ctx, `Lv ${st.d}`, x + 130, y + 86, { size: 14, color: '#9A6A3A', outline: false });
        UI.area(R(x, y, 160, 130), () => open ? Scenes.prebattle(st.id, { back: () => E.setScene(Scenes.catbeach, { tab: 0 }) }) : UI.toast(`ต้องผ่านด่าน ${n - 1} ก่อน`));
      }
    },
    drawHeroes(ctx, sd) {
      const H = D.cbHeroes, per = 8, pages = Math.ceil(H.length / per);
      H.slice(this.page * per, this.page * per + per).forEach((id, i) => {
        const c = CH[id], own = RK.Save.isOwned(id), r = R(40 + (i % 4) * 402, 186 + Math.floor(i / 4) * 340, 388, 328);
        UI.rarityFrame(ctx, r.x, r.y, r.w, r.h, 'Legend');
        ctx.fillStyle = (c.glow || '#FFD54A') + '44'; ctx.beginPath(); ctx.ellipse(r.x + 105, r.y + 118, 96, 100, 0, 0, Math.PI * 2); ctx.fill();
        A.fitImg(ctx, own ? A.get(c.asset) : A.silhouette(c.asset), r.x + 10, r.y + 18, 190, 200, true);
        UI.text(ctx, c.nameTH, r.x + 300, r.y + 34, { size: 19, color: '#6B3F1C', outline: false, maxW: 175 });
        UI.para(ctx, c.kind, r.x + 210, r.y + 60, 164, { size: 14 });
        const hr = Object.keys(D.cbHeroReward).find(k => D.cbHeroReward[k] === id);
        UI.text(ctx, hr ? `ฟรี! ชนะบอสด่าน ${hr}` : `${c.role} · ${c.cost} 🍩`, r.x + 300, r.y + 214, { size: 15, color: hr ? '#D33' : '#9A6A3A', outline: false, maxW: 175 });
        UI.text(ctx, own ? `มีแล้ว ✓ · เศษ ${sd.characters.fragments[id] || 0}` : 'ยังไม่มี', r.x + r.w / 2, r.y + 240, { size: 18, color: own ? '#3E9A2B' : '#B05050', outline: false });
        const price = own ? CB_FRAG.paw : CB_PRICE, can = PAW() >= price;
        UI.btn(ctx, { x: r.x + 14, y: r.y + 256, w: 236, h: 50, label: own ? `เศษ ×${CB_FRAG.qty} · ${price} 🐾` : `แลก ${price} 🐾`, color: can ? (own ? 'blue' : 'pink') : 'gray', forcePill: true, size: 20, disabled: !can, tapDisabled: true }, () => {
          if (!can) return UI.toast('เหรียญอุ้งเท้าไม่พอ — เล่นด่านอีเว้นท์เพื่อสะสม');
          if (!RK.Eco.spend('cbPaw', price)) return;
          const got = own ? RK.Eco.grant({ ['FRAG_' + id]: CB_FRAG.qty }) : RK.Eco.giveCharacter(id);
          RK.Save.save('cb-exchange'); UI.showRewards('แลกสำเร็จ!', got);
        });
        UI.btn(ctx, { x: r.x + 258, y: r.y + 256, w: 116, h: 50, label: 'ดู', color: 'yellow', forcePill: true, size: 20 }, () => E.setScene(Scenes.detail, { id, list: H, back: { scene: Scenes.catbeach, args: { tab: 1, page: this.page } } }));
      });
      UI.pager(ctx, this.page, pages, 840, 868, p => this.page = p);
    },
    drawZombies(ctx) {
      const all = D.cbZombies.concat(D.cbBosses), per = 15, pages = Math.ceil(all.length / per);
      all.slice(this.page * per, this.page * per + per).forEach((id, i) => {
        const z = EN[id], r = R(40 + (i % 5) * 322, 186 + Math.floor(i / 5) * 226, 310, 214), boss = z.isBoss;
        UI.box(ctx, r.x, r.y, r.w, r.h, '#FFF9EE', boss ? '#FF6B6B' : '#7FC3E8', 18);
        A.fitImg(ctx, A.get(z.asset), r.x + 6, r.y + 8, 120, 140, true);
        UI.text(ctx, z.nameTH + (boss ? ` (${z.span} แถว)` : ''), r.x + r.w / 2, r.y + 168, { size: 17, color: boss ? '#D33' : '#6B3F1C', outline: false, maxW: r.w - 14 });
        UI.para(ctx, z.desc || '', r.x + 128, r.y + 10, 176, { size: 13 });
        UI.text(ctx, `HP ${z.hp}${z.armorHp ? '+' + z.armorHp : ''} · ATK ${z.atk}`, r.x + r.w / 2, r.y + 196, { size: 15, color: '#9A6A3A', outline: false });
        UI.area(r, () => Scenes.zombieInfo && Scenes.zombieInfo(id));
      });
      UI.pager(ctx, this.page, pages, 840, 868, p => this.page = p);
    },
    drawShop(ctx, sd) {
      UI.panel(ctx, 40, 186, 1600, 300, {});
      UI.text(ctx, 'ร้านแลกเหรียญอุ้งเท้า — ซื้อได้ไม่จำกัด!', 840, 214, { size: 26, color: '#2477B8', outline: false });
      D.cbShop.forEach((it, i) => {
        const x = 60 + i * 196, y = 236, cost = it.paw ? `${it.paw} 🐾` : `${RK.Eco.fmt(it.gold)} ทอง`, can = it.paw ? PAW() >= it.paw : RK.Eco.get('gold') >= it.gold;
        UI.box(ctx, x, y, 184, 236, '#FFF9EE', '#D9B98C', 16);
        A.fitImg(ctx, A.get(it.icon), x + 42, y + 8, 100, 90, true);
        UI.para(ctx, it.label, x + 92, y + 104, 164, { size: 17, align: 'center' });
        UI.btn(ctx, { x: x + 12, y: y + 170, w: 160, h: 54, label: cost, color: can ? (it.paw ? 'pink' : 'yellow') : 'gray', forcePill: true, size: 20, disabled: !can, tapDisabled: true }, () => {
          if (!can) return UI.toast(it.paw ? 'เหรียญอุ้งเท้าไม่พอ' : 'ทองไม่พอ');
          if (!RK.Eco.spend(it.paw ? 'cbPaw' : 'gold', it.paw || it.gold)) return;
          const got = RK.Eco.grant(it.give()); RK.Save.save('cb-shop'); UI.showRewards('ซื้อสำเร็จ!', got);
        });
      });
      // choose-your-own fragments for every owned character
      const own = Object.keys(CH).filter(id => id !== 'FACTORY' && RK.Save.isOwned(id)), per = 12, pages = Math.max(1, Math.ceil(own.length / per));
      UI.panel(ctx, 40, 500, 1600, 420, {});
      UI.text(ctx, `เลือกซื้อเศษตัวละครที่มี (${own.length} ตัว) — อัปดาวได้ไว ๆ`, 840, 528, { size: 24, color: '#6B3F1C', outline: false });
      own.slice(this.page * per, this.page * per + per).forEach((id, i) => {
        const c = CH[id], x = 56 + (i % 6) * 264, y = 552 + Math.floor(i / 6) * 160, ev = !!c.eventOnly;
        const pp = ev ? 30 : 15, gp = ev ? 12000 : 5000;
        UI.box(ctx, x, y, 252, 150, '#FFF9EE', '#D9B98C', 14);
        A.fitImg(ctx, A.get(c.asset), x + 6, y + 6, 86, 92, true);
        UI.text(ctx, c.nameTH, x + 170, y + 22, { size: 15, color: '#6B3F1C', outline: false, maxW: 156 });
        UI.text(ctx, `มีเศษ ${sd.characters.fragments[id] || 0}`, x + 170, y + 50, { size: 15, color: '#9A6A3A', outline: false });
        const buy = (cur, n) => { if (!RK.Eco.spend(cur, n)) return UI.toast(cur === 'cbPaw' ? 'เหรียญอุ้งเท้าไม่พอ' : 'ทองไม่พอ'); const got = RK.Eco.grant({ ['FRAG_' + id]: 10 }); RK.Save.save('cb-frag'); UI.showRewards('ได้เศษตัวละคร!', got); };
        UI.btn(ctx, { x: x + 96, y: y + 66, w: 148, h: 36, label: `×10 · ${pp} 🐾`, color: PAW() >= pp ? 'pink' : 'gray', forcePill: true, size: 16 }, () => buy('cbPaw', pp));
        UI.btn(ctx, { x: x + 96, y: y + 106, w: 148, h: 36, label: `×10 · ${RK.Eco.fmt(gp)} ทอง`, color: RK.Eco.get('gold') >= gp ? 'yellow' : 'gray', forcePill: true, size: 15 }, () => buy('gold', gp));
      });
      UI.pager(ctx, this.page, pages, 840, 864, p => this.page = p);
    }
  });
  Scenes.openCatBeach = (a) => E.setScene(Scenes.cbLoading, { next: a || {} });
  Scenes.openZRush = (a) => E.setScene(Scenes.cbLoading, { kind: 'zr', next: a || {} });
})();
