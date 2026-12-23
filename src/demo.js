// Public demo mode (PUBLIC_DEMO=true). Each visitor works in a private copy of the demo
// dataset, so nobody can deface the demo or read what someone else typed into it.
import { randomBytes } from 'node:crypto';
import { rmSync } from 'node:fs';
import { cp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from './config.js';
import { openStore, withStore } from './db.js';
import { limiter } from './auth.js';
import { cookies, clientIp, isSecure } from './http.js';

const IDLE = 60 * 60e3, REFRESH = 6 * 60 * 60e3, MAX = 150, MAX_FILES = 10;
const root = join(config.dataDir, 'demo'), copies = new Map(), perIp = limiter(60, 60 * 60e3);
let template, made = 0;

/** The dataset uses dates relative to today, so the master copy is rebuilt every few hours. */
async function buildTemplate() {
  const { seed } = await import('./seed.js');
  const old = template, dir = join(root, `master-${++made}`), s = openStore(dir, 2000);
  await withStore(s, seed);
  s.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  template = s;
  // Copies being made from the old master finish long before this runs.
  if (old) setTimeout(() => discard(old), 60e3).unref();
}
const discard = (s) => { s.db.close(); return rm(s.dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {}); };
function drop(key) { const c = copies.get(key); if (c) { copies.delete(key); discard(c.store); } }

export async function startDemo() {
  rmSync(root, { recursive: true, force: true });
  await buildTemplate();
  setInterval(() => buildTemplate().catch(console.error), REFRESH).unref();
  setInterval(() => { for (const [k, c] of copies) if (!c.busy && Date.now() - c.used > IDLE) drop(k); }, 60e3).unref();
}

/** Closes every copy, so the files can be removed. */
export async function stopDemo() { await Promise.all([...copies.values()].map((c) => c.store && discard(c.store))); copies.clear(); if (template) await discard(template); }

async function create() {
  if (copies.size >= MAX) {
    const [key, c] = [...copies].filter(([, c]) => !c.busy).sort((a, b) => a[1].used - b[1].used)[0] ?? [];
    if (!c || Date.now() - c.used < 10 * 60e3) return null;
    drop(key);
  }
  const key = randomBytes(24).toString('base64url'), dir = join(root, key), entry = { used: Date.now(), busy: 1, files: 0 };
  copies.set(key, entry);
  try { await cp(template.dir, dir, { recursive: true, filter: (f) => !/-(wal|shm)$/.test(f) }); entry.store = openStore(dir, 500); } catch (e) { copies.delete(key); throw e; }
  entry.busy--;
  return key;
}
const refuse = (req, res, status, text) => { req.resume(); res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(text); };

/** Runs one request inside the visitor's copy. A copy is made the first time they submit something. */
export async function demoScope(req, res, handle) {
  try {
    const path = req.url.split('?')[0], cookie = (v, age) => res.appendHeader('set-cookie', `demo=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${isSecure(req) ? '; Secure' : ''}`);
    let key = cookies(req).demo, c = copies.get(key);
    if (path === '/demo/reset' && req.method === 'POST') {
      const site = req.headers['sec-fetch-site'];
      if (site && site !== 'same-origin') return refuse(req, res, 403, 'That request came from another website.');
      if (c?.store && !c.busy) drop(key);
      cookie('', 0); res.writeHead(303, { location: '/login', 'cache-control': 'no-store' }).end(); return;
    }
    if (!c?.store && req.method === 'POST') {
      const ip = clientIp(req);
      if (perIp.blocked(ip)) return refuse(req, res, 429, 'Too many demos were started from your network. Please try again in an hour.');
      perIp.hit(ip);
      if (!(key = await create())) return refuse(req, res, 503, 'The demo is very busy right now. Please try again in a few minutes.');
      c = copies.get(key); cookie(key, 86400);
    }
    if (!c?.store) return await withStore(template, () => handle(req, res));
    if (String(req.headers['content-type']).startsWith('multipart/') && ++c.files > MAX_FILES) return refuse(req, res, 429, 'This demo has reached its upload limit. Go back and choose Reset demo to start again.');
    c.used = Date.now(); c.busy++;
    try { await withStore(c.store, () => handle(req, res)); } finally { c.busy--; }
  } catch (e) { console.error(e); if (!res.headersSent) refuse(req, res, 500, 'Something went wrong. Please try again.'); }
}
