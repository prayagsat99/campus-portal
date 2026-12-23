import test from 'node:test';
import assert from 'node:assert/strict';
process.env.PUBLIC_DEMO = 'true';
const { client, base } = await import('./helpers.js');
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
  let last; for (let i = 0; i < 11; i++) last = await send(); assert.equal(last.status, 429);
  const d = await enter('admin'), f = new FormData(); f.append('file', new Blob([new Uint8Array(1.3e6)]), 'x.pdf'); assert.equal((await d.post('/notes/new', f)).status, 413);
  assert.match(await (await fetch(`${base}/robots.txt`)).text(), /Disallow: \//);
});
