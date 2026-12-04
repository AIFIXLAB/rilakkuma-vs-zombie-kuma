// Local stand-in for Vercel: serves the game's static files + runs the REAL api/cloudsave.js with an in-memory
// replacement for @vercel/blob (same put/get shape: get → { statusCode, stream, blob }). Usage: node cloud_server.mjs <dir> <port> [mode]
// mode "nostore" makes every Blob call throw like a project without a Blob store.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [dir, port, mode] = [process.argv[2], +process.argv[3], process.argv[4] || ''];
const mem = new Map(); let puts = 0;
globalThis.__RKZ_BLOB_MOCK = {
  async put(p, body, o) { if (mode === 'nostore') throw new Error('Vercel Blob: No token found. Either configure the BLOB_READ_WRITE_TOKEN'); if (o.access !== 'private') throw new Error('access');
    if (mem.has(p) && !o.allowOverwrite) throw new Error('This blob already exists'); mem.set(p, String(body)); puts++; return { pathname: p }; },
  async get(p, o) { if (mode === 'nostore') throw new Error('Vercel Blob: No token found'); if (!mem.has(p)) return null;
    return { statusCode: 200, stream: new Response(mem.get(p)).body, blob: { pathname: p, contentType: 'application/json' } }; }
};
const handler = (await import(pathToFileURL(path.resolve(dir, 'api/cloudsave.js')).href)).default;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__mem') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ keys: [...mem.keys()], puts, sample: [...mem.values()][0] ? JSON.parse([...mem.values()][0]).keyHash : null })); }
  if (u.pathname === '/api/cloudsave') {
    let raw = ''; for await (const c of req) raw += c;
    req.query = Object.fromEntries(u.searchParams); try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = raw; }
    res.status = c => { res.statusCode = c; return res; }; res.json = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
    return handler(req, res);
  }
  const f = path.join(dir, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  fs.readFile(f, (e, b) => { if (e) { res.statusCode = 404; return res.end('not found'); } res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(b); });
}).listen(port, () => console.log('listening', port, mode));
