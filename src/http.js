import http from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { brotliCompress, brotliCompressSync, gzip, gzipSync, constants as Z } from 'node:zlib';
import { config } from './config.js';
import { settings, moduleOn } from './db.js';
import { findSession } from './auth.js';
import { demoScope } from './demo.js';
import { isSafe } from './html.js';

export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const notFound = (m = 'We couldn’t find that page.') => { throw new HttpError(404, m); };
export const forbidden = (m = 'Your account doesn’t have access to this page.') => { throw new HttpError(403, m); };

export const TYPES = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf', '.zip': 'application/zip', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.csv': 'text/csv; charset=utf-8',
};

// ---- Static files: read, hashed and compressed once at start-up, then served from memory.
const root = join(import.meta.dirname, '..', 'public');
const files = new Map();
const digest = createHash('sha256');
for (const e of readdirSync(root, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())) {
  const full = join(e.parentPath, e.name), name = full.slice(root.length + 1).replaceAll('\\', '/');
  const body = readFileSync(full), text = /\.(css|js|svg|txt)$/.test(name);
  digest.update(name).update(body);
  files.set(name, { body, type: TYPES[extname(name)] || 'application/octet-stream', br: text && brotliCompressSync(body), gz: text && gzipSync(body) });
}
const build = digest.digest('hex').slice(0, 10);
export const asset = (name) => `/a/${build}/${name}`;

function serveStatic(req, res, path) {
  const [, , hash, ...rest] = path.split('/');
  const f = files.get(rest.join('/'));
  if (!f) { res.writeHead(404).end(); return; }
  const enc = pickEncoding(req), body = f[enc] || f.body;
  const headers = { 'content-type': f.type, 'content-length': body.length, 'cache-control': hash === build ? 'public, max-age=31536000, immutable' : 'no-cache', vary: 'accept-encoding' };
  if (f[enc]) headers['content-encoding'] = enc === 'gz' ? 'gzip' : 'br';
  res.writeHead(200, headers).end(req.method === 'HEAD' ? undefined : body);
}
const pickEncoding = (req) => { const a = String(req.headers['accept-encoding'] || ''); return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gz' : ''; };

// ---- Routing
const routes = new Map();
/**
 * route('GET', '/notes/:id', { roles: ['student'], module: 'printing' }, handler)
 * Every route needs a signed-in user unless it says { open: true }.
 */
export function route(method, path, opts, handler) {
  const keys = [];
  const re = new RegExp(`^${path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)'))}$`);
  const bucket = `${method} ${path.split('/')[1]}`;
  if (!routes.has(bucket)) routes.set(bucket, []);
  routes.get(bucket).push({ re, keys, opts, handler });
}

// ---- Request bodies
async function readBody(req, limit) {
  const chunks = []; let n = 0;
  // When a body is too big, the rest is read and thrown away (within reason): closing
  // the connection early would show the browser's error page instead of our message.
  for await (const c of req) { if ((n += c.length) <= limit) chunks.push(c); else { chunks.length = 0; if (n > limit + 100e6) break; } }
  if (n > limit) throw new HttpError(413, 'That upload is too large.');
  return Buffer.concat(chunks);
}
async function readForm(req, upload) {
  const type = req.headers['content-type'] || '';
  if (type.startsWith('multipart/form-data')) {
    if (!upload) throw new HttpError(415, 'This page doesn’t accept files.');
    const body = await readBody(req, config.maxUpload + 1e5);
    try { return await new Response(body, { headers: { 'content-type': type } }).formData(); } catch { throw new HttpError(400, 'The form could not be read.'); }
  }
  return new URLSearchParams((await readBody(req, 256 * 1024)).toString('utf8'));
}

export const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p.length > 1).map(([k, ...v]) => [k, v.join('=')]));

/** Blocks cross-site form posts. Browsers set these headers themselves; pages cannot forge them. */
function sameSite(req) {
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'same-origin' || site === 'none';
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}

const brotli = promisify(brotliCompress), gz = promisify(gzip);
async function compress(req, body) {
  const enc = body.length > 1000 ? pickEncoding(req) : '';
  if (enc === 'br') return [await brotli(body, { params: { [Z.BROTLI_PARAM_QUALITY]: 4 } }), 'br'];
  if (enc === 'gz') return [await gz(body, { level: 5 }), 'gzip'];
  return [body, ''];
}

const styles = new Map();
/** The only inline CSS on a page: the institution's brand colour. Its hash is allow-listed in the CSP. */
export function brandStyle(accent = settings().accent) {
  let s = styles.get(accent);
  if (!s) {
    const n = parseInt(accent.slice(1), 16);
    const lum = [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
    const css = `:root{--brand:${accent};--on-brand:${lum > 0.32 ? '#101916' : '#fff'}}`;
    if (styles.size > 200) styles.clear();
    styles.set(accent, (s = { css, hash: createHash('sha256').update(css).digest('base64') }));
  }
  return s;
}

/** The visitor's address, as told by the proxy when there is one. */
export const clientIp = (req) => (config.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim()) || req.socket.remoteAddress;
export const isSecure = (req) => config.trustProxy && req.headers['x-forwarded-proto'] === 'https';

export function createServer({ renderError }) {
  const handle = async (req, res) => {
    const secure = isSecure(req);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('x-frame-options', 'DENY');
    res.setHeader('cross-origin-opener-policy', 'same-origin');
    res.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('content-security-policy', `default-src 'none'; style-src 'self' 'sha256-${brandStyle().hash}'; script-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
    if (secure) res.setHeader('strict-transport-security', 'max-age=31536000');

    const jar = cookies(req);
    const ctx = {
      req, res, params: {}, token: jar.sid, user: null, settings: settings(),
      ip: clientIp(req),
      cookie(name, value, maxAge) { res.appendHeader('set-cookie', `${name}=${value}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${maxAge === undefined ? '' : `; Max-Age=${maxAge}`}`); },
      /** Redirects, optionally showing a message on the next page. */
      go(to, message, kind = 'ok') { if (message) ctx.cookie('flash', encodeURIComponent(JSON.stringify([kind, message])), 60); return { redirect: to }; },
    };
    try {
      let path;
      try { ctx.url = new URL(req.url, 'http://x'); path = decodeURIComponent(ctx.url.pathname); } catch { throw new HttpError(400, 'That address isn’t valid.'); }
      ctx.path = path; ctx.query = ctx.url.searchParams;
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      if (method === 'GET' && path.startsWith('/a/')) return serveStatic(req, res, path);
      if (method !== 'GET' && method !== 'POST') throw new HttpError(405, 'That action isn’t supported.');
      if (path === '/healthz') return void res.end('ok');
      if (path === '/robots.txt') { res.setHeader('content-type', 'text/plain'); return void res.end('User-agent: *\nDisallow: /\n'); }

      ctx.user = findSession(ctx.token);
      let hit;
      for (const r of routes.get(`${method} ${path.split('/')[1]}`) || []) {
        const m = r.re.exec(path);
        if (m) { hit = r; r.keys.forEach((k, i) => { ctx.params[k] = m[i + 1]; }); break; }
      }
      if (jar.flash && method === 'GET' && !path.startsWith('/media/')) {
        try { ctx.flash = JSON.parse(decodeURIComponent(jar.flash)); } catch { /* ignore a damaged cookie */ }
        ctx.cookie('flash', '', 0);
      }
      if (!hit) notFound();
      const { opts, handler } = hit;
      if (!opts.open) {
        if (!ctx.user) return send(ctx, method === 'GET' && !path.startsWith('/media/') ? { redirect: path === '/' ? '/login' : `/login?next=${encodeURIComponent(req.url)}` } : ctx.go('/login', 'Please sign in to continue.', 'error'));
        if (ctx.user.must_change && !path.startsWith('/account/password') && !path.startsWith('/media/') && path !== '/logout') return send(ctx, { redirect: '/account/password' });
        if (opts.roles && !opts.roles.includes(ctx.user.role)) forbidden();
      }
      if (opts.module && !moduleOn(opts.module)) notFound(ctx.user?.role === 'admin' ? 'This module is switched off. You can turn it on under Modules.' : 'This part of the portal is switched off.');
      if (method === 'POST') {
        if (!sameSite(req)) throw new HttpError(403, 'That request came from another website, so it was blocked.');
        ctx.form = await readForm(req, opts.upload);
        ctx.f = (k, max = 200) => { const v = ctx.form.get(k); return typeof v === 'string' ? v.trim().slice(0, max) : ''; };
      }
      await send(ctx, await handler(ctx));
    } catch (e) {
      const full = e.errcode === 13, status = full ? 507 : e.status || 500; // 13 is SQLite's “database or disk is full”
      if (status === 500 || (full && !config.publicDemo)) console.error(new Date().toISOString(), req.method, req.url.split('?')[0], e);
      if (res.headersSent) return res.destroy();
      if (status === 413) res.setHeader('connection', 'close');
      await send(ctx, { status, body: renderError(ctx, status, full ? config.publicDemo ? 'This demo is full. Choose Reset demo to start again.' : 'There is no space left to save this. Please tell the administrator.' : status === 500 ? 'Something went wrong on our side. Please try again.' : e.message) });
    }
  };
  return http.createServer(config.publicDemo ? (req, res) => demoScope(req, res, handle) : handle);
}

async function send(ctx, out) {
  const { req, res } = ctx;
  if (isSafe(out)) out = { body: out };
  if (out.redirect) { res.writeHead(303, { location: out.redirect, 'cache-control': 'no-store' }).end(); return; }
  if (out.stream) {
    res.writeHead(200, { 'content-type': out.type, 'content-length': out.size, 'cache-control': out.cache || 'private, no-store', ...out.headers });
    if (req.method === 'HEAD') { out.stream.destroy(); return void res.end(); }
    out.stream.on('error', () => res.destroy()).pipe(res);
    return;
  }
  const [body, enc] = await compress(req, Buffer.from(String(out.body)));
  const headers = { 'content-type': out.type || 'text/html; charset=utf-8', 'content-length': body.length, 'cache-control': 'private, no-store', vary: 'accept-encoding', ...out.headers };
  if (enc) headers['content-encoding'] = enc;
  res.writeHead(out.status || 200, headers).end(req.method === 'HEAD' ? undefined : body);
}
