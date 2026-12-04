// ===== Cloud save (Vercel Blob, PRIVATE store) — v1.4.4 =====
// GET  /api/cloudsave?code=123456                      → { data, info, savedAt, v }   (load a save by its 6-digit code)
// POST /api/cloudsave { code, key, data, info, v }      → { ok, savedAt }              (store / update the save under that code)
// A code belongs to whoever first saved under it: updating it needs the same secret key (kept inside the save itself,
// so every device that loaded the save can update it too). Only a SHA-256 of the key is stored.
// Setup on Vercel: Storage → Create → Blob → access "Private" → connect to this project → Redeploy.
import crypto from 'node:crypto';

const MAX = 3 * 1024 * 1024;                     // a game save is ~50–300 KB
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const pathOf = code => `rkz-saves/${code}.json`;
const blob = async () => globalThis.__RKZ_BLOB_MOCK || await import('@vercel/blob');   // mock = local tests only

async function readRec(B, code) {
  let r;
  try { r = await B.get(pathOf(code), { access: 'private', useCache: false }); }
  catch (e) { if (/not.?found/i.test(String(e && (e.name + e.message)))) return null; throw e; }
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return JSON.parse(await new Response(r.stream).text());
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const B = await blob();
    if (req.method === 'GET') {
      const code = String((req.query && req.query.code) || new URL(req.url, 'http://x').searchParams.get('code') || '');
      if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'bad-code' });
      const rec = await readRec(B, code);
      if (!rec) return res.status(404).json({ error: 'not-found' });
      return res.status(200).json({ data: rec.data, info: rec.info || null, savedAt: rec.savedAt, v: rec.v || '' });
    }
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body || '{}');
      if (!body || typeof body !== 'object') body = {};
      const { code, key, data, info, v } = body;
      if (!/^\d{6}$/.test(String(code || ''))) return res.status(400).json({ error: 'bad-code' });
      if (typeof key !== 'string' || key.length < 16 || key.length > 128) return res.status(400).json({ error: 'bad-key' });
      if (typeof data !== 'string' || !data.length || data.length > MAX) return res.status(413).json({ error: 'bad-data' });
      const old = await readRec(B, code);
      if (old && old.keyHash !== sha(key)) return res.status(409).json({ error: 'taken' });
      const savedAt = Date.now();
      const safeInfo = info && typeof info === 'object' ? JSON.parse(JSON.stringify(info).slice(0, 2000)) : null;
      await B.put(pathOf(code), JSON.stringify({ keyHash: sha(key), data, info: safeInfo, v: String(v || '').slice(0, 20), savedAt }),
        { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
      return res.status(200).json({ ok: true, savedAt });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    const msg = String((e && e.message) || e);
    const noStore = /token|store|BLOB_|unauthor|forbidden|access/i.test(msg);
    return res.status(noStore ? 503 : 500).json({ error: noStore ? 'no-store' : 'server', msg: msg.slice(0, 200) });
  }
}
