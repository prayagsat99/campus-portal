import test from 'node:test';
import assert from 'node:assert/strict';
process.env.PUBLIC_DEMO = 'true';
const { client, base } = await import('./helpers.js');
const { sweep } = await import('../src/demo.js');
const enter = async (as) => { const c = client(); assert.equal((await c.post('/demo-login', { as })).to, '/'); return c; };

test('public demo: visitors work in separate copies', async () => {
  const a = await enter('admin'), b = await enter('admin');
  const f = new FormData(); f.append('name', 'Defaced'); f.append('accent', '#aa0000');
  assert.equal((await a.post('/settings/identity', f)).status, 303);
  const pa = await a.get('/settings'), pb = await b.get('/settings');
  assert.match(pa.text, /Defaced/); assert.match(pa.text, /--brand:#aa0000/); assert.doesNotMatch(pb.text, /Defaced|#aa0000/);
  assert.doesNotMatch((await client().get('/login')).text, /Defaced/);
  await a.post('/students/bulk', { do: 'delete', ids: /name="ids" value="(\d+)"/.exec((await a.get('/students')).text)[1] });
  assert.match((await a.get('/students')).text, /135 students/); assert.match((await b.get('/students')).text, /136 students/);
});
test('public demo: colours and headers stay matched when copies are served at once', async () => {
  const [a, b] = await Promise.all([enter('admin'), enter('admin')]); const f = new FormData(); f.append('name', 'X'); f.append('accent', '#123456'); await a.post('/settings/identity', f);
  const { createHash } = await import('node:crypto');
  for (const r of await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).get('/')))) assert.ok(r.headers.get('content-security-policy').includes(createHash('sha256').update(/<style>(.*?)<\/style>/.exec(r.text)[1]).digest('base64')));
});
test('public demo: one browser can switch roles, reset, and never touches the master copy', async () => {
  const c = await enter('student'); await c.post('/cart/1', { qty: 2 }); await c.post('/demo-login', { as: 'canteen' }); assert.equal((await c.get('/kitchen')).status, 200);
  await c.post('/demo-login', { as: 'student' }); assert.match((await c.get('/canteen')).text, /View cart/); const n = /\/notes\/\d+/.exec((await c.get('/notes')).text)[0]; assert.equal((await c.get(`${n}/file`)).status, 200);
  assert.match((await c.get('/')).text, /private copy/); assert.equal((await c.post('/demo/reset', {}, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await c.post('/demo/reset')).to, '/login'); assert.match((await c.get('/')).to, /login/);
  assert.equal((await client().get('/login')).headers.getSetCookie().length, 0);
});
test('public demo: uploads are small and limited, crawlers stay out', async () => {
  const c = await enter('admin'); const send = () => { const f = new FormData(); f.append('name', 'X'); f.append('accent', '#123456'); return c.post('/settings/identity', f); };
  // Changing the name or colour is not an upload, however often it is saved.
  for (let i = 0; i < 6; i++) assert.equal((await send()).status, 303);
  const logo = (size = 20) => { const b = new Uint8Array(size); b.set([0x89, 0x50, 0x4e, 0x47]); const f = new FormData(); f.append('name', 'X'); f.append('accent', '#123456'); f.append('logo', new Blob([b]), 'x.png'); return f; };
  for (let i = 0; i < 3; i++) assert.equal((await c.post('/settings/identity', logo())).status, 303);
  const last = await c.post('/settings/identity', logo()); assert.equal(last.status, 429); assert.match(last.text, /3 uploaded files/); assert.equal((await c.get('/settings')).status, 200);
  const d = await enter('admin'), f = new FormData(); f.append('file', new Blob([new Uint8Array(1.3e6)]), 'x.pdf'); assert.equal((await d.post('/notes/new', f)).status, 413);
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \//);
});
test('public demo: all copies together can store 50 MB of files', async () => {
  const big = () => { const b = new Uint8Array(990e3); b.set([0x89, 0x50, 0x4e, 0x47]); const f = new FormData(); f.append('name', 'X'); f.append('accent', '#123456'); f.append('logo', new Blob([b]), 'x.png'); return f; };
  const people = []; for (let i = 0; i < 18; i++) people.push(await enter('admin'));
  const got = []; for (const p of people) for (let i = 0; i < 3; i++) got.push((await p.post('/settings/identity', big())).status);
  assert.equal(got.filter((x) => x === 303).length, 50); assert.equal(got.at(-1), 429);
  assert.equal((await people.at(-1).get('/')).status, 200);
  for (const p of people.slice(0, 2)) await p.post('/demo/reset');
  assert.equal((await people.at(-1).post('/settings/identity', big())).status, 303);
});
test('public demo: a copy that fills up says so and still opens', async () => {
  const c = await enter('student'), body = 'x'.repeat(1900); await c.post('/demo-login', { as: 'admin' });
  const { openStore } = await import('../src/db.js'), { statSync } = await import('node:fs'), { join } = await import('node:path');
  const dir = join(process.env.DATA_DIR, 'demo', c.jar.get('demo')), s = openStore(dir, 500);
  s.db.exec('PRAGMA max_page_count = 256; CREATE TABLE filler (x TEXT)'); try { for (;;) s.db.prepare('INSERT INTO filler VALUES (?)').run(body); } catch (e) { assert.equal(e.errcode, 13); } s.db.close();
  let last; for (let i = 0; i < 200 && last?.status !== 507; i++) last = await c.post('/departments', { name: `Department ${i} ${'y'.repeat(40)}`, code: `D${i}` });
  assert.equal(last.status, 507); assert.match(last.text, /This demo is full/);
  assert.equal((await c.get('/')).status, 200); assert.ok(statSync(join(dir, 'portal.db')).size <= 1024 * 1024);
});
test('public demo: copies end after 30 idle minutes or 3 hours, and the browser forgets them', async () => {
  const MIN = 60e3, c = client(), r = await c.post('/demo-login', { as: 'student' });
  assert.doesNotMatch(r.headers.getSetCookie().find((x) => x.startsWith('demo=')), /Max-Age|Expires/i);
  sweep(Date.now() + 29 * MIN); assert.equal((await c.get('/')).status, 200);
  sweep(Date.now() + 31 * MIN); assert.match((await c.get('/')).to, /login/);
  const d = await enter('student'), real = Date.now;
  try { for (let m = 20; m <= 180; m += 20) { Date.now = () => real() + m * MIN - 1000; sweep(); assert.equal((await d.get('/canteen')).status, 200); } Date.now = () => real() + 181 * MIN; sweep(); } finally { Date.now = real; }
  assert.match((await d.get('/')).to, /login/);
  assert.equal((await d.post('/demo-login', { as: 'student' })).to, '/');
});
