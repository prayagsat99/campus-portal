import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SEED_DEMO = 'false';
const lines = []; const log = console.log; console.log = (...a) => { lines.push(a.join(' ')); };
const { client, store } = await import('./helpers.js');
await new Promise((r) => setTimeout(r, 50)); console.log = log;

test('an empty portal is claimed once, with the link from the console', async () => {
  const key = /setup\?key=(\S+)/.exec(lines.join('\n'))[1], d = { portal: 'P', name: 'A', username: 'first', password: 'some password' };
  assert.equal(store.get('SELECT count(*) AS n FROM users').n, 0); assert.equal((await client().get('/setup')).status, 403); assert.equal((await client().get(`/setup?key=${key}`)).status, 200);
  assert.equal((await client().post('/setup', { ...d, key: 'x' })).status, 403); const c = client(); assert.equal((await c.post('/setup', { ...d, key })).to, '/'); assert.equal((await c.get('/')).status, 200);
  assert.equal((await client().post('/setup', { ...d, key, username: 'second' })).status, 403);
});
