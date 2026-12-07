// Tiny static server emulating vercel.json trailingSlash:true + 404.html
import http from 'node:http'; import {readFile, stat} from 'node:fs/promises'; import {resolve, extname} from 'node:path';
const root = resolve(process.argv[2]); const port = Number(process.argv[3] || 4173);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.ico':'image/x-icon','.txt':'text/plain'};
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
  const f = resolve(root, '.' + p);
  if (!f.startsWith(root)) { res.writeHead(400); return res.end(); }
  try {
    const s = await stat(f);
    if (s.isDirectory()) {
      if (!p.endsWith('/')) { res.writeHead(308, {Location: p + '/' + u.search}); return res.end(); }
      const b = await readFile(resolve(f, 'index.html')); res.writeHead(200, {'content-type': types['.html']}); return res.end(b);
    }
    const b = await readFile(f); res.writeHead(200, {'content-type': types[extname(f)] || 'application/octet-stream'}); return res.end(b);
  } catch {
    try { const s = await stat(f + '.html'); } catch {}
    const b = await readFile(resolve(root, '404.html')); res.writeHead(404, {'content-type': types['.html']}); res.end(b);
  }
}).listen(port, () => console.log('serving', root, 'on', port));
