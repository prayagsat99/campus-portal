import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, deflateSync } from 'node:zlib';
import { client, store, user, base } from './helpers.js';
import { countPages, makePdf } from '../src/pdf.js';
import { readSheet, writeCsv, parseDate } from '../src/sheet.js';
import { fromLocal, toLocal } from '../src/format.js';
import { printPrice } from '../src/routes/notes.js';

const { get, all, run, saveSettings } = store;
const ROLES = ['admin', 'principal', 'hod', 'lecturer', 'facilities', 'student', 'canteen', 'print'];
const people = Object.fromEntries(await Promise.all(ROLES.map(async (r) => [r, await client().as(r)])));
const { admin, hod, lecturer, student, canteen, print, facilities, principal } = people;
const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, ...(Array.isArray(v) ? v : [v])); return f; };
const pdf = (n) => new Blob([makePdf('T', Array.from({ length: n }, () => ['x']))]);

test('every page reachable by links works for every role', async () => {
  for (const [role, c] of Object.entries(people)) {
    const seen = new Set(['/']), queue = ['/']; let n = 0;
    while (queue.length && n < 140) {
      const path = queue.shift(), r = await c.get(path); n++;
      assert.ok([200, 303].includes(r.status), `${role} ${path} gave ${r.status}`);
      if (r.to && !seen.has(r.to)) { seen.add(r.to); queue.push(r.to); }
      if (!/text\/html/.test(r.headers.get('content-type') || '')) continue;
      const shown = r.text.replace(/<[^>]*>/g, ' ');
      assert.doesNotMatch(shown, /undefined|NaN|\[object|\bnull\b|=>/, `${role} ${path}`);
      const ids = [...r.text.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(new Set(ids).size, ids.length, `duplicate ids on ${path}`);
      for (const [, href] of r.text.matchAll(/ href="([^"#]+)"/g)) {
        const h = href.replaceAll('&amp;', '&'); if (!/^[/?]/.test(h) || h.startsWith('/a/')) continue;
        const u = new URL(h, base + path), key = u.pathname.replace(/\/(\d+|[A-Z0-9]{6})(?=\/|$)/g, '/#') + [...u.searchParams.keys()];
        if (!seen.has(key)) { seen.add(key); queue.push(u.pathname + u.search); }
      }
    }
    assert.ok(n > 2, role);
  }
});

test('nothing but sign-in pages is open to strangers', async () => {
  const c = client();
  for (const p of ['/', '/students', '/students/1', '/students/export', '/staff', '/notes', '/notes/1/file', '/kitchen', '/settings', '/complaints']) { const r = await c.get(p); assert.equal(r.status, 303, p); assert.match(r.to, /^\/login/); }
  const before = get('SELECT count(*) AS n FROM users').n;
  await c.post('/students/bulk', { ids: user('student').id, do: 'delete' }); await c.post('/staff/new', { name: 'X', username: 'intruder', type: 'admin' });
  assert.equal(get('SELECT count(*) AS n FROM users').n, before);
  assert.equal((await c.get('/setup?key=guess')).status, 403);
});

test('roles cannot reach each other’s pages', async () => {
  for (const [c, paths] of [[student, ['/students', '/staff', '/settings', '/kitchen', '/menu', '/print-desk', '/notes/new']], [canteen, ['/students', '/notes', '/settings', '/print-desk']], [print, ['/students', '/kitchen', '/settings']], [lecturer, ['/staff', '/settings', '/classes/new', '/kitchen', '/complaints']]]) for (const p of paths) assert.equal((await c.get(p)).status, 403, p);
});

test('login: injection, wrong password, open redirect and rate limit', async () => {
  const c = client();
  for (const u of ["x' or 1=1 -- -", "admin' --", '" or ""="']) assert.equal((await c.post('/login', { username: u, password: 'x' })).status, 422);
  for (const next of ['//evil.example', '/\\evil.example', 'https://evil.example']) assert.equal((await client().post('/login', { username: 'hod', password: 'demo1234', next })).to, '/');
  assert.equal((await client().post('/login', { username: 'hod', password: 'demo1234', next: '/notes' })).to, '/notes');
  let last; for (let i = 0; i < 9; i++) last = await c.post('/login', { username: 'principal', password: 'wrong' });
  assert.equal(last.status, 429);
});

test('cross-site posts are blocked', async () => {
  assert.equal((await student.post('/cart/1', { qty: 1 }, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await student.post('/cart/1', { qty: 1 }, { origin: 'https://evil.example' })).status, 403);
});

test('passwords are hashed, sessions are not stored in the clear, headers are set', async () => {
  for (const u of all('SELECT password_hash AS h FROM users WHERE password_hash IS NOT NULL')) assert.match(u.h, /^scrypt\$/);
  assert.equal(get('SELECT 1 FROM sessions WHERE token_hash = ?', student.jar.get('sid')), undefined);
  const r = await student.get('/');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'.*script-src 'self'/); assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.match(r.headers.get('cache-control'), /no-store/);
});

test('canteen: price comes from the menu, order moves through the kitchen once', async () => {
  const item = get("SELECT * FROM menu_items WHERE name = 'Coffee'");
  await student.post(`/cart/${item.id}`, { qty: 2, price: 1 });
  assert.match((await student.get('/canteen')).text, /View cart/);
  const cheat = await student.post('/checkout', { pay: 'cash', total: 1 }); assert.equal(cheat.to, '/cart'); assert.match(cheat.flash[1], /Prices changed/);
  const ok = await student.post('/checkout', { pay: 'cash', total: item.price * 2 }), code = ok.to.split('/')[2], order = get('SELECT * FROM food_orders WHERE code = ?', code);
  assert.equal(order.amount, item.price * 2); assert.equal(order.status, 'queued'); assert.equal(order.paid, 0);
  assert.equal((await student.post('/checkout', { pay: 'cash', total: item.price * 2 })).flash[0], 'error');
  assert.match((await student.get(`/orders/${code}`)).text, /QR code for order/);
  assert.equal((await lecturer.get(`/orders/${code}`)).status, 404);
  assert.equal((await canteen.get(`/orders/${code}`)).to, `/kitchen?code=${code}`);
  assert.equal((await canteen.post(`/kitchen/${order.id}`, { to: 'collected' })).flash[0], 'error');
  await canteen.post(`/kitchen/${order.id}`, { to: 'ready' }); await student.post(`/orders/${code}/cancel`); assert.equal(get('SELECT status FROM food_orders WHERE id = ?', order.id).status, 'ready');
  await canteen.post(`/kitchen/${order.id}`, { to: 'collected' }); assert.deepEqual({ ...get('SELECT status, paid FROM food_orders WHERE id = ?', order.id) }, { status: 'collected', paid: 1 });
  for (const qty of [-1, 11, 1.5, 'x']) assert.equal((await student.post(`/cart/${item.id}`, { qty })).flash[0], 'error');
  const off = get('SELECT id FROM menu_items WHERE available = 0'); assert.match((await student.post(`/cart/${off.id}`, { qty: 1 })).flash[1], /sold out/);
});

test('demo payment: clear notice, failure, success, no replay, private', async () => {
  const item = get("SELECT * FROM menu_items WHERE name = 'Black tea'"); await student.post(`/cart/${item.id}`, { qty: 1 });
  const { to } = await student.post('/checkout', { pay: 'online', total: item.price }); assert.match(to, /^\/pay\//);
  const p = await student.get(to); assert.match(p.text, /demo payment/i); assert.match(p.text, /isn’t connected to a real payment gateway/); assert.match(p.text, /must be replaced with a proper payment integration/); assert.doesNotMatch(p.text, /card number/i);
  assert.equal((await lecturer.get(to)).status, 404); assert.equal((await lecturer.post(to, { result: 'ok' })).status, 404);
  await student.post(to, { result: 'fail' }); assert.match((await student.get(to)).text, /simulated payment failed/);
  const done = await student.post(to, { result: 'ok' }); assert.equal(done.flash[0], 'ok'); const code = done.to.split('/')[2]; assert.deepEqual({ ...get('SELECT status, paid FROM food_orders WHERE code = ?', code) }, { status: 'queued', paid: 1 });
  assert.equal((await student.post(to, { result: 'ok' })).flash[0], 'error');
  saveSettings({ online_payments: 'off' }); await student.post(`/cart/${item.id}`, { qty: 1 });
  assert.match((await student.post('/checkout', { pay: 'online', total: item.price })).flash[1], /switched off/); saveSettings({ online_payments: 'demo' });
});

test('notes and printing: upload, class privacy, price, batch, handover', async () => {
  const sub = get("SELECT s.id FROM subjects s JOIN users u ON u.id = s.staff_id WHERE u.username = 'lecturer' AND s.class_id = ?", user('student').class_id), closes = toLocal(Date.now() + 864e5);
  const bad = await lecturer.post('/notes/new', form({ subject_id: sub.id, title: 'Bad', closes, file: [new Blob(['<?php echo 1;']), 'shell.pdf'] })); assert.equal(bad.status, 422); assert.match(bad.text, /Choose a PDF/);
  const other = get('SELECT id FROM subjects WHERE staff_id <> ? LIMIT 1', user('lecturer').id); assert.equal((await lecturer.post('/notes/new', form({ subject_id: other.id, title: 'x', closes, file: [pdf(1), 'a.pdf'] }))).status, 422);
  const up = await lecturer.post('/notes/new', form({ subject_id: sub.id, title: '<b>Unit</b>', closes, comment: '<script>1</script>', file: [pdf(5), '../../evil "name".pdf'] })); assert.equal(up.status, 303, up.text); const id = +up.to.split('/')[2], n = get('SELECT * FROM notes WHERE id = ?', id);
  assert.equal(n.pages, 5); assert.match(n.file_key, /^[a-f0-9]{32}\.pdf$/);
  const view = await student.get(up.to); assert.match(view.text, /&lt;script&gt;/); assert.doesNotMatch(view.text, /<script>1/);
  const dl = await student.get(`${up.to}/file`); assert.equal(dl.body.subarray(0, 5).toString(), '%PDF-'); assert.match(dl.headers.get('content-disposition'), /^attachment/); assert.equal(get('SELECT downloads AS d FROM notes WHERE id = ?', id).d, 1);
  const outsider = await client().as(get("SELECT username FROM users WHERE role = 'student' AND username IS NOT NULL AND class_id <> ?", user('student').class_id).username);
  assert.equal((await outsider.get(`${up.to}/file`)).status, 403); assert.equal((await outsider.post(`${up.to}/print`, { spec: '0-single', copies: 1 })).status, 403); assert.equal((await student.get(`/media/${n.file_key}`)).status, 403);
  await student.post(`${up.to}/print`, { spec: '0-double', copies: 2, pay: 'cash', amount: 1 }); const o = get('SELECT * FROM print_orders WHERE note_id = ?', id); assert.equal(o.amount, 3 * 200 * 2);
  assert.equal((await student.post(`${up.to}/print`, { spec: '0-double', copies: 99, pay: 'cash' })).flash[0], 'error');
  assert.equal((await lecturer.post(`${up.to}/delete`)).flash[0], 'error');
  await print.post(`/print-desk/${id}`, { upto: o.id }); assert.match((await print.get(`/print-desk?code=${o.code.toLowerCase()}`)).text, /hand over/); await print.post(`/print-desk/collect/${o.id}`); assert.equal(get('SELECT status FROM print_orders WHERE id = ?', o.id).status, 'collected');
  run('UPDATE notes SET closes_at = ? WHERE id = ?', Date.now() - 1, id); assert.match((await student.post(`${up.to}/print`, { spec: '0-double', copies: 1, pay: 'cash' })).flash[1], /closed/);
  assert.equal((await lecturer.post(`${up.to}/delete`)).flash[0], 'ok');
  const twin = get('SELECT file_key AS k FROM notes GROUP BY file_key HAVING count(*) > 1'), [a, b] = all('SELECT id FROM notes WHERE file_key = ?', twin.k); run("UPDATE print_orders SET status = 'collected' WHERE note_id = ?", a.id);
  await admin.post(`/notes/${a.id}/delete`); assert.equal((await admin.get(`/notes/${b.id}/file`)).status, 200);
});

test('activation code creates an account exactly once', async () => {
  const c = client(), data = { regno: 'demo100', code: 'try-campus', username: 'robin', password: 'long enough', confirm: 'long enough' };
  assert.equal((await c.post('/register', { ...data, code: 'success' })).status, 422); assert.equal((await c.post('/register', { ...data, username: 'admin' })).status, 422); assert.equal((await c.post('/register', { ...data, password: 'short', confirm: 'short' })).status, 422);
  assert.equal((await c.post('/register', data)).to, '/'); assert.equal((await c.get('/')).status, 200); assert.equal((await client().post('/register', { ...data, username: 'robin2' })).status, 422);
  const s = get("SELECT id FROM users WHERE role = 'student' AND password_hash IS NULL"), page = await admin.post('/students/bulk', { ids: s.id, do: 'codes' }), code = /class="code">([A-Z0-9]{4}-[A-Z0-9]{4})/.exec(page.text)[1];
  assert.equal((await client().post('/register', { ...data, regno: get('SELECT regno FROM users WHERE id = ?', s.id).regno, code, username: 'fresh1' })).to, '/');
});

test('staff only edit students they are responsible for', async () => {
  const mine = user('student'), theirs = get("SELECT u.* FROM users u JOIN classes c ON c.id = u.class_id JOIN departments d ON d.id = c.department_id WHERE d.code = 'BIO' LIMIT 1");
  assert.equal((await lecturer.get(`/students/${mine.id}/edit`)).status, 200); assert.equal((await lecturer.get(`/students/${theirs.id}`)).status, 403); assert.equal((await lecturer.post(`/users/${theirs.id}/reset`)).status, 403); assert.equal((await hod.post(`/users/${user('admin').id}/reset`)).status, 403);
  assert.equal((await principal.get(`/students/${mine.id}/edit`)).status, 403);
  await lecturer.post('/students/bulk', { ids: theirs.id, do: 'delete' }); assert.ok(get('SELECT 1 FROM users WHERE id = ?', theirs.id));
  const v = { name: 'New', regno: 'T-1', class_id: theirs.class_id }; assert.equal((await lecturer.post('/students/new', v)).status, 422); assert.equal((await lecturer.post('/students/new', { ...v, class_id: mine.class_id })).status, 303);
  saveSettings({ staff_edit_students: '0' }); assert.equal((await lecturer.get(`/students/${mine.id}/edit`)).status, 403); saveSettings({ staff_edit_students: '1' });
});

test('temporary passwords must be changed; reset ends sessions', async () => {
  const r = await admin.post('/staff/new', { name: 'Temp Person', username: 'temp.person', type: 'lecturer', department_id: 1 }), pw = /class="code">([A-Z0-9-]{14})</.exec(r.text)[1], c = client();
  assert.equal((await c.post('/login', { username: 'temp.person', password: pw })).status, 303); assert.equal((await c.get('/notes')).to, '/account/password');
  assert.equal((await c.post('/account/password', { current: pw, password: 'my new pass', confirm: 'my new pass' })).to, '/account'); assert.equal((await c.get('/notes')).status, 200);
  await admin.post(`/users/${user('temp.person').id}/reset`); assert.match((await c.get('/notes')).to, /^\/login/);
  assert.equal((await admin.post(`/staff/${user('admin').id}`, { name: 'Alex', username: 'admin', type: 'lecturer', department_id: 1, active: 1 })).status, 422);
});

test('spreadsheets: CSV, XLSX, all-or-nothing, formula-safe export', async () => {
  const cls = user('student').class_id, imp = (body, name) => admin.post('/students/import', form({ class_id: cls, file: [new Blob([body]), name] }));
  const bad = await imp('Register number,Name,DOB\nI1,Ok One,2005-02-30\nI1,Twin,\n', 'a.csv'); assert.equal(bad.status, 422); assert.match(bad.text, /Row 2: the date/); assert.match(bad.text, /appears twice/); assert.equal(get("SELECT 1 FROM users WHERE regno = 'I1'"), undefined);
  assert.equal((await imp('Reg No;Name;DOB;Sex\nI1;"Lee; Ann";21/08/2004;F\n', 'a.csv')).status, 303); assert.deepEqual({ ...get("SELECT name, dob, gender FROM users WHERE regno = 'I1'") }, { name: 'Lee; Ann', dob: '2004-08-21', gender: 'female' });
  assert.equal((await imp(xlsx('<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>DOB</t></is></c></row><row r="2"><c r="A2"><v>777</v></c><c r="B2" t="s"><v>2</v></c><c r="D2"><v>38220</v></c></row>', ['Register number', 'Name', 'Tom &amp; Co']), 'b.xlsx')).status, 303);
  assert.deepEqual({ ...get("SELECT name, dob FROM users WHERE regno = '777'") }, { name: 'Tom & Co', dob: '2004-08-21' });
  assert.equal((await imp('garbage', 'c.xlsx')).status, 422); assert.match(writeCsv([['=1+1', 'a"b']]), /'=1\+1,"a""b"/);
  const out = readSheet((await admin.get('/students/export')).body); assert.equal(out.length - 1, get("SELECT count(*) AS n FROM users WHERE role = 'student'").n);
});
function xlsx(rows, strings) {
  const files = { 'xl/sharedStrings.xml': `<sst>${strings.map((s) => `<si><t>${s}</t></si>`).join('')}</sst>`, 'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${rows}</sheetData></worksheet>` }, local = [], central = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(text), l = Buffer.alloc(30), c = Buffer.alloc(46); l.write('PK\x03\x04', 'latin1'); l.writeUInt16LE(8, 8); l.writeUInt32LE(data.length, 18); l.writeUInt16LE(name.length, 26);
    c.write('PK\x01\x02', 'latin1'); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42); local.push(l, Buffer.from(name), data); central.push(c, Buffer.from(name)); at += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22); end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(2, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); return Buffer.concat([...local, dir, end]);
}

test('complaints reach the right people and nobody else', async () => {
  const me = user('student'), hodId = user('hod').id; run('UPDATE subjects SET staff_id = ? WHERE id = (SELECT id FROM subjects WHERE class_id = ? LIMIT 1)', hodId, me.class_id);
  const send = async (d) => (await student.post('/complaints/new', { subject: 'S', body: '<img src=x onerror=1> long enough', ...d })).to, lec = await send({ type: 'staff', staff_id: user('lecturer').id, anonymous: 1 }), own = await send({ type: 'staff', staff_id: hodId }), fac = await send({ type: 'facilities' });
  const page = await hod.get(lec); assert.equal(page.status, 200); assert.match(page.text, /Anonymous/); assert.doesNotMatch(page.text, /Meera Lawson|<img src=x/);
  assert.equal((await hod.get(own)).status, 404); assert.equal((await principal.get(own)).status, 200); assert.equal((await lecturer.get(lec)).status, 403); assert.equal((await facilities.get(lec)).status, 404); assert.equal((await facilities.get(fac)).status, 200);
  assert.equal((await student.post(lec, { status: 'resolved' })).status, 403); assert.equal((await hod.post(lec, { status: 'resolved', response: '' })).status, 422);
  await hod.post(lec, { status: 'resolved', response: 'Sorted' }); assert.match((await student.get(lec)).text, /Sorted/);
});

test('elections: one secret vote, only in time, only for approved candidates', async () => {
  const e = get('SELECT * FROM elections WHERE class_id = ? AND ends_at > ?', user('student').class_id, Date.now()), k = get('SELECT * FROM candidates WHERE election_id = ? AND approved = 1', e.id), vote = () => student.post(`/elections/${e.id}/vote`, { candidate: k.id });
  assert.doesNotMatch((await student.get(`/elections/${e.id}`)).text, /\d votes?,/);
  assert.equal((await student.post(`/elections/${e.id}/vote`, { candidate: 999999 })).flash[0], 'error'); const both = await Promise.all([vote(), vote()]); assert.equal(both.filter((r) => r.headers.getSetCookie().some((c) => c.includes('%22ok%22'))).length, 1);
  assert.equal(get('SELECT votes FROM candidates WHERE id = ?', k.id).votes, k.votes + 1);
  const over = get('SELECT id FROM elections WHERE class_id = ? AND ends_at < ?', user('student').class_id, Date.now()); assert.equal((await student.post(`/elections/${over.id}/vote`, { candidate: 1 })).flash[0], 'error');
  const at = (d) => toLocal(Date.now() + d * 864e5), made = await lecturer.post('/elections/new', { title: 'New', class_id: e.class_id, starts: at(1), ends: at(2) }), id = made.to; await student.post(`${id}/stand`, { statement: 'Me' });
  const c = get('SELECT id FROM candidates WHERE election_id = ?', +id.split('/')[2]).id; assert.equal((await student.post(`${id}/candidates/${c}`, { do: 'yes' })).status, 403); await lecturer.post(`${id}/candidates/${c}`, { do: 'yes' }); assert.equal(get('SELECT approved AS a FROM candidates WHERE id = ?', c).a, 1);
});

test('settings: branding, feature switches, invalid input', async () => {
  const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')]);
  assert.equal((await admin.post('/settings/identity', form({ name: 'Oak <College>', tagline: 'T', contact_email: 'a@b.co', accent: '#7a1f3d', logo: [png, 'l.png'] }))).status, 303);
  const p = await client().get('/login'); assert.match(p.text, /Oak &lt;College&gt;/); assert.match(p.text, /--brand:#7a1f3d/); assert.equal((await client().get(/src="(\/media\/[^"]+)"/.exec(p.text)[1])).status, 200);
  assert.equal((await admin.post('/settings/identity', form({ name: 'X', accent: 'red}</style>', contact_email: '' }))).status, 422); assert.equal((await admin.post('/settings/region', { timezone: 'Mars/One', locale: 'en-GB', currency: 'EUR' })).status, 422); assert.equal((await admin.post('/settings/rates', { mono_single: 'x' })).status, 422); assert.equal((await admin.post('/settings/constructor', {})).status, 404);
  const menu = await canteen.post('/menu/new', form({ name: 'Cake', category: 'Desserts', price: '45.5', veg: 1, available: 1, image: [png, 'x.png'] })); assert.equal(menu.status, 303); assert.equal(get("SELECT price FROM menu_items WHERE name = 'Cake'").price, 4550); assert.equal((await canteen.post('/menu/new', form({ name: 'Bad', category: 'D', price: '5', image: [new Blob(['<svg onload=1>']), 'x.png'] }))).status, 422);
});

test('modules: switch off, hide, block, keep the data, switch back on', async () => {
  const PAGES = { notes: [student, '/notes'], printing: [student, '/prints'], canteen: [student, '/canteen'], complaints: [student, '/complaints'], elections: [student, '/elections'] };
  assert.equal((await hod.get('/modules')).status, 403); assert.equal((await hod.post('/modules/canteen', { to: 'off' })).status, 403); assert.equal((await admin.post('/modules/constructor', { to: 'off' })).status, 404);
  for (const [m, [c, path]] of Object.entries(PAGES)) {
    const before = get('SELECT (SELECT count(*) FROM notes) + (SELECT count(*) FROM print_orders) + (SELECT count(*) FROM food_orders) + (SELECT count(*) FROM complaints) + (SELECT count(*) FROM elections) AS n').n;
    assert.equal((await admin.post(`/modules/${m}`, { to: 'off' })).to, '/modules'); assert.equal((await c.get(path)).status, 404, m);
    for (const [role, p] of Object.entries(people)) { const home = await p.get('/'); assert.ok([200, 303].includes(home.status), `${role} home without ${m}`); assert.doesNotMatch(home.text, new RegExp(`href="${path}["/]`), `${role} still links to ${path}`); }
    assert.equal(get('SELECT (SELECT count(*) FROM notes) + (SELECT count(*) FROM print_orders) + (SELECT count(*) FROM food_orders) + (SELECT count(*) FROM complaints) + (SELECT count(*) FROM elections) AS n').n, before);
    if (m === 'notes') { assert.equal((await print.get('/print-desk')).status, 404); assert.match((await admin.get('/modules')).text, /Needs Notes/); }
    await admin.post(`/modules/${m}`, { to: 'on' }); assert.equal((await c.get(path)).status, 200, m);
  }
  for (const m of Object.keys(PAGES)) await admin.post(`/modules/${m}`, { to: 'off' });
  for (const [role, p] of Object.entries(people)) { const r = await p.get('/'); assert.equal(r.status, 200, role); assert.doesNotMatch(r.text.replace(/<[^>]*>/g, ' '), /undefined|null|false/, role); }
  for (const m of Object.keys(PAGES)) await admin.post(`/modules/${m}`, { to: 'on' });
});

test('odd requests are handled', async () => {
  for (const [p, s] of [['/nope', 404], ['/notes/abc', 404], ['/notes/99999', 404], ['/%E0%A4%A', 400], ['/media/..%2Fportal.db', 404], ['/a/x/../../server.js', 404], ['/students?page=99999999999&q=%25_%5C%27', 200]]) assert.equal((await admin.get(p)).status, s, p);
  assert.equal((await student.post('/complaints/new', { body: 'x'.repeat(400000) })).status, 413); assert.equal((await fetch(base, { method: 'DELETE' })).status, 405);
});

test('helpers', () => {
  assert.equal(countPages(makePdf('x', [['a'], ['b'], ['c']])), 3); const z = deflateSync('<</Type/Page/P 1>> <</Type /Page>> <</Type/Pages>>'); assert.equal(countPages(Buffer.concat([Buffer.from('%PDF-1.5\n1 0 obj<</Type/ObjStm/N 3>>stream\n'), z, Buffer.from('\nendstream')])), 2);
  assert.equal(parseDate('31/02/2004'), null); assert.equal(parseDate('1/2/2004'), '2004-02-01');
  const s = { mono_single: 100, mono_double: 200, color_single: 1000, color_double: 1500 }; assert.deepEqual([printPrice(s, 5, 0, 'single'), printPrice(s, 5, 0, 'double'), printPrice(s, 5, 1, 'compact')], [500, 600, 3000]);
  for (const tz of ['Asia/Kolkata', 'America/New_York', 'UTC']) { saveSettings({ timezone: tz }); assert.equal(toLocal(fromLocal('2026-07-14T09:30')), '2026-07-14T09:30'); } assert.ok(Number.isNaN(fromLocal('2026-13-40')));
});

test('start fresh leaves nothing behind', async () => {
  const d = { portal: 'Real College', name: 'Real Admin', username: 'boss', password: 'a real password' }; assert.equal((await admin.post('/settings/start-fresh', { ...d, sure: 'delete' })).status, 422); assert.equal((await admin.post('/settings/start-fresh', { ...d, sure: 'DELETE' })).to, '/');
  assert.equal(get('SELECT count(*) AS n FROM users').n, 1); for (const t of ['classes', 'notes', 'menu_items', 'food_orders', 'payments', 'complaints', 'elections', 'ballots']) assert.equal(get(`SELECT count(*) AS n FROM ${t}`).n, 0, t);
  assert.equal(store.settings().online_payments, 'off'); assert.match((await admin.get('/')).text, /Set up your college/); for (const p of ['/students', '/staff', '/classes', '/notes', '/print-desk', '/kitchen', '/menu', '/complaints', '/elections', '/settings']) assert.equal((await admin.get(p)).status, 200, p);
  assert.match((await student.get('/')).to, /^\/login/); assert.doesNotMatch((await client().get('/login')).text, /demo/i); assert.equal((await client().post('/demo-login', { as: 'admin' })).status, 403);
  await admin.post('/departments', { name: 'Arts', code: 'art' }); const made = await admin.post('/classes/new', { name: 'BA', department_id: get('SELECT id FROM departments').id, year: 1, section: 'a' }); assert.match(made.to, /^\/classes\/\d+/); assert.equal((await admin.get(made.to)).status, 200);
});
