import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';

const dir = mkdtempSync(join(tmpdir(), 'portal-'));
Object.assign(process.env, { PUBLIC_DEMO: process.env.PUBLIC_DEMO ?? 'false', DATA_DIR: dir, PORT: '0', HOST: '127.0.0.1', SEED_DEMO: process.env.SEED_DEMO ?? 'true', TRUST_PROXY: 'false', PUBLIC_URL: '' });
export const { server } = await import('../server.js');
export const store = await import('../src/db.js');
if (!server.listening) await new Promise((r) => server.once('listening', r));
export const base = `http://127.0.0.1:${server.address().port}`;
after(async () => { server.closeAllConnections(); server.close(); await (await import('../src/demo.js')).stopDemo(); store.db.close(); rmSync(dir, { recursive: true, force: true }); });

/** A tiny browser: keeps cookies, does not follow redirects. */
export function client() {
  const jar = new Map();
  const call = async (path, init = {}) => {
    const res = await fetch(base + path, { redirect: 'manual', ...init, headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers } });
    for (const c of res.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split(/=(.*)/s); if (/Max-Age=0/.test(c)) jar.delete(k); else jar.set(k, v); }
    const body = Buffer.from(await res.arrayBuffer());
    const flash = jar.get('flash') && JSON.parse(decodeURIComponent(jar.get('flash')));
    return { status: res.status, headers: res.headers, to: res.headers.get('location'), body, text: body.toString('utf8'), flash };
  };
  return {
    jar, get: (p, h) => call(p, { headers: h }),
    post: (p, data = {}, h) => call(p, { method: 'POST', headers: h, body: data instanceof FormData ? data : new URLSearchParams(data) }),
    async as(username) { const r = await this.post('/login', { username, password: 'demo1234' }); if (r.status !== 303) throw new Error(`login failed for ${username}: ${r.status}`); return this; },
  };
}
export const user = (username) => store.get('SELECT * FROM users WHERE username = ?', username);
