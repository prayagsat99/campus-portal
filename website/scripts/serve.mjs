// Previews website/dist at http://localhost:4000
import http from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs'; import { join, extname, normalize } from 'node:path';
const dist = join(import.meta.dirname, '../dist'), port = Number(process.env.PORT || 4000), types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.zip': 'application/zip' };
// The same content policy that dist/_headers sets on a live host, so problems show up here first.
const policy = /Content-Security-Policy: (.*)/.exec(readFileSync(join(dist, '_headers'), 'utf8'))[1];
http.createServer((req, res) => {
  let p = join(dist, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))); if (!p.startsWith(dist)) return res.writeHead(400).end();
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  const ok = existsSync(p); if (!ok) p = join(dist, '404.html');
  res.writeHead(ok ? 200 : 404, { 'content-security-policy': policy, 'content-type': types[extname(p)] || 'application/octet-stream' }).end(readFileSync(p));
}).listen(port, '127.0.0.1', () => console.log(`Website preview: http://localhost:${port}`));
