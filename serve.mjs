// node serve.mjs [pasta] [porta]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const raiz = path.resolve(process.argv[2] || '.'), porta = Number(process.argv[3] || 5173);
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp', '.webmanifest':'application/manifest+json' };
// o CRM roda aqui com os mesmos cabeçalhos de segurança do site publicado
let extra = {};
try { for (const h of JSON.parse(fs.readFileSync(path.join(raiz, 'vercel.json'), 'utf8')).headers[0].headers) if (h.key !== 'Strict-Transport-Security') extra[h.key] = h.value; } catch {}
http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(raiz, p);
  if (!f.startsWith(raiz + path.sep) || /[\\/]\./.test(f.slice(raiz.length))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...extra }); res.end(d); });
// 'localhost': só este computador acessa
}).listen(porta, 'localhost', () => console.log(`http://localhost:${porta}`));
