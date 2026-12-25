import { fileURLToPath } from 'node:url';
// Tiny static server for development and tests: node tools/serve.mjs [port]
// Port 0 takes a free one. The address is printed. If the port is taken, it stops with an error. PREFIX, SITE and RUN are set by the tests.
import { createServer } from 'node:http'; import { createReadStream, statSync } from 'node:fs'; import { join, normalize } from 'node:path';
const root = process.env.SITE || fileURLToPath(new URL('../web/', import.meta.url)), port = +(process.argv[2] || process.env.PORT || 8080), pre = process.env.PREFIX || '', sign = process.env.RUN ? { 'x-openeyes-run': process.env.RUN } : {};
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', wasm: 'application/wasm', onnx: 'application/octet-stream' };
createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (pre && !p.startsWith(pre + '/')) { r.writeHead(302, { location: pre + '/' }).end(); return; } p = p.slice(pre.length);
  let f = p.startsWith('/__test/') ? join(fileURLToPath(new URL('../testdata/images/', import.meta.url)), normalize(p.slice(7))) : join(root, normalize(p)); // test pictures are not part of the site
  try { let s = statSync(f); if (s.isDirectory()) { if (!p.endsWith('/')) { r.writeHead(301, { location: pre + p + '/' }).end(); return; } f = join(f, 'index.html'); s = statSync(f); }
    r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'content-length': s.size, 'cache-control': 'no-cache', ...sign }); createReadStream(f).pipe(r); } catch { r.writeHead(404).end('not found'); }
}).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken by another program. Choose another one, or 0 for a free one.` : e.message); process.exit(1); })
  .listen(port, function () { console.log(`OpenEyes on http://localhost:${this.address().port}${pre}/`); });
