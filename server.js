// EstateHub server: serves the site and saves viewing requests to json/requests.json. No packages needed.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000, PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const ROOT = __dirname, FILE = path.join(ROOT, 'json', 'requests.json');
const PUBLIC = /^\/(index\.html|admin\.html|style\.css|script\.js|admin\.js|images\/[\w.-]+)$/;
const TYPES = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml'};

const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } };
const write = d => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(d, null, 2)); fs.renameSync(FILE + '.tmp', FILE); };
const send = (res, code, obj) => { res.writeHead(code, {'Content-Type':'application/json'}); res.end(JSON.stringify(obj)); };
const authed = req => { const a = Buffer.from(req.headers['x-admin-key'] || ''), b = Buffer.from(PASSWORD); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const clean = (s, n) => String(s ?? '').trim().replace(/\s+/g, ' ').slice(0, n);

function validate(b){
  const r = { name: clean(b.name, 80), email: clean(b.email, 120), country: 'Kenya', phone: String(b.phone ?? ''),
    propertyId: +b.propertyId, property: clean(b.property, 160), date: clean(b.date, 10), message: clean(b.message, 500) };
  if(r.name.split(' ').length < 2) return 'Enter your full names.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email)) return 'Enter a valid email address.';
  if(!/^(07|01)\d{8}$/.test(r.phone)) return 'Phone must be a Kenyan number of exactly 10 digits starting with 07 or 01.';
  if(!/^\d{4}-\d\d-\d\d$/.test(r.date) || !r.property) return 'Choose a property and a date.';
  return r;
}
function body(req){ return new Promise((ok, no) => { let s = ''; req.on('data', c => { s += c; if(s.length > 20000){ no(); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch { no(); } }); }); }

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
  try{
    if(p === '/api/requests' && req.method === 'POST'){
      const v = validate(await body(req)); if(typeof v === 'string') return send(res, 400, {error: v});
      const all = read(); all.push({...v, id: crypto.randomBytes(6).toString('hex'), created: new Date().toISOString(), status: 'New'}); write(all);
      return send(res, 201, {ok: true});
    }
    if(p.startsWith('/api/requests')){
      if(!authed(req)) return send(res, 401, {error: 'Unauthorized'});
      const id = p.split('/')[3], all = read();
      if(req.method === 'GET' && !id) return send(res, 200, all);
      const i = all.findIndex(r => r.id === id); if(i < 0) return send(res, 404, {error: 'Not found'});
      if(req.method === 'DELETE'){ all.splice(i, 1); write(all); return send(res, 200, {ok: true}); }
      if(req.method === 'PATCH'){ const s = (await body(req)).status; if(!['New','Contacted','Completed','Cancelled'].includes(s)) return send(res, 400, {error: 'Bad status'}); all[i].status = s; write(all); return send(res, 200, {ok: true}); }
      return send(res, 405, {error: 'Method not allowed'});
    }
    const f = p === '/' ? '/index.html' : p;
    if(!PUBLIC.test(f)){ res.writeHead(404); return res.end('Not found'); }
    fs.readFile(path.join(ROOT, f), (e, d) => { if(e){ res.writeHead(404); return res.end('Not found'); } res.writeHead(200, {'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream'}); res.end(d); });
  }catch{ send(res, 400, {error: 'Bad request'}); }
}).listen(PORT, () => console.log(`EstateHub running at http://localhost:${PORT}  (admin: /admin.html, password: ${process.env.ADMIN_PASSWORD ? '[from ADMIN_PASSWORD]' : 'admin123'})`));
