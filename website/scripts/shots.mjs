// Takes every screenshot used on the website, with numbered markers.
//   node website/scripts/shots.mjs [name-filter]
// Needs Microsoft Edge or Google Chrome. Set BROWSER to its path if it isn't found.
// It runs its own temporary demo portal, so your data is never shown.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '../..'), out = join(root, 'website/static/shots'), only = process.argv[2] && new RegExp(process.argv[2]), PORT = 3391, base = `http://127.0.0.1:${PORT}`;
const browser = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!browser) throw new Error('No browser found. Set BROWSER to the path of Chrome or Edge.');

const T = (tag, text) => `[...document.querySelectorAll('${tag}')].find(e=>e.textContent.trim().startsWith('${text}'))`;
const Q = (s) => `document.querySelector('${s}')`;
const F = (label) => `(l=>l&&l.closest('.field'))([...document.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith('${label}')))`;
const card = (h) => `(h=>h&&h.closest('.card'))([...document.querySelectorAll('h2')].find(e=>e.textContent.trim().startsWith('${h}')))`;
const link = (list, re) => `fetch('${list}').then(r=>r.text()).then(t=>t.match(${re})[1])`;
const set = (sel, v) => `(e=>{e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))})(document.querySelector('${sel}'));`;
const cart = `await Promise.all([[2,1],[6,2],[9,1]].map(([i,q])=>fetch('/cart/'+i+'?from=cart',{method:'POST',body:new URLSearchParams({qty:q})})));`;
// name: [role, path or async expression, markers, options]
const SHOTS = {
  // Unmarked pictures for the home page
  'role-admin': ['admin', '/', [], { hero: 1 }], 'role-principal': ['principal', '/', [], { hero: 1 }], 'role-hod': ['hod', '/', [], { hero: 1 }], 'role-lecturer': ['lecturer', '/', [], { hero: 1 }], 'role-student': ['student', '/', [], { hero: 1 }], 'role-canteen': ['canteen', '/kitchen', [], { hero: 1 }], 'role-print': ['print', '/print-desk', [], { hero: 1 }], 'role-facilities': ['facilities', '/complaints?status=review', [], { hero: 1 }],
  'phone-home': ['student', '/', [], { phone: 1 }], 'phone-canteen': ['student', '/canteen', [], { phone: 1 }], 'phone-order': ['student', `=(async()=>{for(const [,h] of (await fetch('/orders').then(r=>r.text())).matchAll(/href="(\\/orders\\/\\w{6})"/g)){const t=await fetch(h).then(r=>r.text());if(t.includes('QR code'))return h}return '/orders'})()`, [], { phone: 1 }],
  // Manual
  login: ['guest', '/login', [Q('form.form'), Q('.after a'), Q('.demo-logins form')], { full: 1 }],
  'admin-home': ['admin', '/', [Q('#nav ul'), Q('.stats'), Q('.demo-bar'), Q('.nav-user')], { h: 880 }],
  'start-fresh': ['admin', '/settings/start-fresh', [F('College or portal name'), F('Administrator username'), F('Type DELETE'), Q('.btn.danger.primary')], { h: 860 }],
  settings: ['admin', '/settings', [F('College or portal name'), F('Brand colour'), F('Logo'), card('Region'), card('Academic year'), card('Options')], { full: 1 }],
  modules: ['admin-last', '/modules', [Q('.modules .badge'), Q('.switch')], { pre: `fetch('/modules/elections',{method:'POST',body:new URLSearchParams({to:'off'})})`, h: 900, post: `fetch('/modules/elections',{method:'POST',body:new URLSearchParams({to:'on'})})` }],
  classes: ['admin', '/classes', [Q('form.filters'), T('a.btn', 'Add class'), Q('td.main a')], { h: 900 }],
  'class-new': ['admin', '/classes/new', [F('Programme'), F('Department'), F('Year'), F('Section'), F('Class guide')]],
  'class-page': ['admin', '/classes/1', [Q('.assign select'), Q('.assign .btn'), Q('main form.card'), T('a.btn', 'Edit class')], { h: 960 }],
  staff: ['admin', '/staff', [T('a.btn', 'Add account'), Q('td.main a'), Q('form.filters')]],
  'staff-new': ['admin', '/staff/new', [F('Full name'), F('Username'), F('Role'), F('Department')], { js: set('[name=name]', 'Jordan Blake') + set('[name=username]', 'jordan.blake') + `document.querySelector('[name=department_id]').selectedIndex=1` }],
  'staff-password': ['admin', '/staff/new', [Q('dd.code'), Q('.note.warn')], { js: set('[name=name]', 'Jordan Blake') + set('[name=username]', 'jordan.blake') + `document.querySelector('[name=department_id]').selectedIndex=1`, submit: 'main form.card' }],
  students: ['admin', '/students', [F('Search'), F('Class'), Q('td input[type=checkbox]'), Q('.page-head .actions')], { h: 720 }],
  'students-bulk': ['admin', '/students?class=6', [`[...document.querySelectorAll('td input[type=checkbox]')].at(-1)`, Q('[data-all]'), Q('[value=codes]'), Q('[value=off]'), Q('[value=delete]')], { js: `document.querySelector('.filters .actions').scrollIntoView({block:'end'})` }],
  'student-new': ['admin', '/students/new', [F('Full name'), F('Register number'), F('Class'), T('button', 'Add student')], { h: 760 }],
  'student-page': ['admin', '/students/20', [card('Account'), T('a.btn', 'Edit')]],
  'import': ['admin', '/students/import', [F('Add everyone to'), F('Spreadsheet'), T('a.btn', 'Download template'), T('button', 'Import students')]],
  'import-errors': ['admin', '/students/import', [Q('.note.bad'), card('Rows to fix')], { js: `(d=>{d.items.add(new File(['Register number,Name,Date of birth\\n2026CS201,Asha Verma,2008-02-30\\n2026CS201,Daniel Roy,\\n2026CS203,,2008-05-11\\n'],'students.csv'));document.querySelector('[type=file]').files=d.files})(new DataTransfer())`, submit: 'main form.card' }],
  codes: ['admin', '/students?q=castelino', [Q('td .code'), Q('[data-print]'), Q('.note.warn')], { js: `document.querySelector('[name=ids]').checked=true`, submit: '[value=codes]' }],
  register: ['guest', '/register', [F('Register number'), F('Activation code'), F('Choose a username'), F('Choose a password')], { full: 1 }],
  account: ['student', '/account', [F('Profile picture'), F('Email'), T('a.btn', 'Change password'), Q('.nav-user button')]],
  notes: ['lecturer', '/notes', [T('a.btn', 'Upload notes'), F('Class'), Q('td.main a')]],
  'notes-new': ['lecturer', '/notes/new', [F('Class and subject'), F('Title'), F('File'), F('Print orders close'), F('Number of pages'), F('Message')], { h: 860 }],
  'notes-manage': ['lecturer', `=(async()=>{for(const [,h] of (await fetch('/notes').then(r=>r.text())).matchAll(/href="(\\/notes\\/\\d+)"/g)){const t=await fetch(h).then(r=>r.text());if(t.includes('Delete notes'))return h}return '/notes'})()`, [Q('.facts'), T('a.btn', 'Edit'), T('button', 'Delete notes')]],
  'student-home': ['student', '/', [card('Latest notes'), card('Food orders'), card('Prints'), card('Elections')], { h: 860 }],
  'notes-order': ['student', `=${link('/notes', '/href="(\\/notes\\/\\d+)"/')}`, [T('a.btn', 'Download'), Q('fieldset.choices'), F('Copies'), `document.querySelectorAll('fieldset.choices')[2]`, Q('.btn.primary.wide')], { h: 1215 }],
  prints: ['student', '/prints', [Q('td .code'), Q('td .badge'), T('td button', 'Cancel')]],
  canteen: ['student', '/canteen', [Q('.tabs'), Q('.dish .qty'), Q('.cart-bar')], { pre: cart, h: 820 }],
  cart: ['student', '/cart', [Q('.rows select'), Q('.rows .btn.square'), Q('fieldset.choices'), T('button', 'Place order')], { pre: cart }],
  payment: ['student', '/cart', [Q('.pay-demo'), Q('[value=ok]'), Q('[value=fail]')], { pre: cart, js: `document.querySelector('[value=online]').checked=true`, submit: 'form[action="/checkout"]' }],
  order: ['student', `=(async()=>{for(const [,h] of (await fetch('/orders').then(r=>r.text())).matchAll(/href="(\\/orders\\/\\w{6})"/g)){const t=await fetch(h).then(r=>r.text());if(t.includes('QR code'))return h}return '/orders'})()`, [Q('.ticket svg'), Q('.ticket .code'), Q('.ticket .badge')]],
  'complaint-new': ['student', '/complaints/new', [F('What is it about'), F('Staff member'), F('What happened'), Q('.check')], { h: 780 }],
  'complaint-reply': ['student', `=${link('/complaints', '/href="(\\/complaints\\/[A-Z0-9]{6})"/')}`, [card('Reply'), Q('.facts')]],
  complaints: ['principal', '/complaints', [Q('.tabs'), Q('td.main a')]],
  'complaint-handle': ['principal', `=${link('/complaints', '/href="(\\/complaints\\/[A-Z0-9]{6})"/')}`, [F('Status'), F('Reply to the student'), T('button', 'Save')], { h: 880 }],
  'election-new': ['lecturer', '/elections/new', [F('Title'), F('Class'), F('Voting opens'), F('Voting closes')]],
  'election-approve': ['hod', '=(async()=>{for(const [,h] of (await fetch("/elections").then(r=>r.text())).matchAll(/href="(\\/elections\\/\\d+)"/g)){const t=await fetch(h).then(r=>r.text());if(t.includes("Waiting for approval"))return h;}return "/elections"})()', [card('Waiting for approval'), T('button', 'Approve'), T('button', 'Decline'), T('a.btn', 'Edit')], { h: 800 }],
  'election-stand': ['2A', `=${link('/elections', '/href="(\\/elections\\/\\d+)"/')}`, [Q('textarea'), T('button', 'Send nomination')], { post: `fetch(location.pathname+'/stand',{method:'POST',body:new URLSearchParams({statement:'I will collect questions before each test and share the answers with everyone.'})}).then(()=>0)` }],
  vote: ['student', `=${link('/elections', '/href="(\\/elections\\/\\d+)"/')}`, [Q('fieldset.choices'), T('button', 'Cast my vote')]],
  results: ['student', `=fetch('/elections').then(r=>r.text()).then(t=>[...t.matchAll(/href="(\\/elections\\/\\d+)"/g)].at(-1)[1])`, [Q('.result'), Q('.facts')]],
  kitchen: ['canteen', '/kitchen', [Q('form.filters'), Q('.queue .card .btn'), Q('.queue .card .code')], { h: 780 }],
  menu: ['canteen', '/menu', [T('a.btn', 'Add item'), Q('td.act form .btn'), Q('td.act a.btn')]],
  'menu-item': ['canteen', '/menu/3', [F('Name'), F('Price'), F('Picture'), Q('.check')], { h: 860 }],
  'print-desk': ['print', '/print-desk', [Q('form.filters'), Q('td.main a'), Q('td .badge')]],
  'print-job': ['print', `=${link('/print-desk', '/href="(\\/print-desk\\/\\d+)"/')}`, [card('Copies to print'), T('a.btn', 'Download file'), T('button', 'Mark all')], { h: 760 }],
};

const data = mkdtempSync(join(tmpdir(), 'portal-shots-')), prof = mkdtempSync(join(tmpdir(), 'portal-browser-'));
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: root, env: { ...process.env, PORT, HOST: '127.0.0.1', DATA_DIR: data, SEED_DEMO: 'true', PUBLIC_DEMO: 'false' }, stdio: 'ignore' });
const edge = spawn(browser, ['--headless=new', '--remote-debugging-port=9391', `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', '--disable-gpu', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
const until = async (url) => { for (let i = 0; i < 75; i++) { const r = await fetch(url).catch(() => null); if (r?.ok) return r; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`No answer from ${url}`); };
await until(`${base}/healthz`);
const { webSocketDebuggerUrl } = await (await until('http://127.0.0.1:9391/json/version')).json();
const ws = new WebSocket(webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
let n = 0; const wait = new Map(), loads = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const [a, b] = wait.get(d.id); wait.delete(d.id); d.error ? b(new Error(d.error.message)) : a(d.result); } else if (d.method === 'Page.loadEventFired') loads.get(d.sessionId)?.(); };
const cmd = (method, params = {}, sessionId) => new Promise((a, b) => { wait.set(++n, [a, b]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

// Draws outlines and numbers on the page itself, so they always sit exactly on the real control.
const mark = (els) => `(()=>{const missing=[];[${els.map((e) => `()=>${e}`).join(',')}].forEach((f,i)=>{const e=f();if(!e){missing.push(i+1);return}const r=e.getBoundingClientRect(),p=5,b=document.createElement('div');
b.style.cssText='position:absolute;z-index:99999;pointer-events:none;border:3px solid #d6336c;border-radius:9px;left:'+(r.left+scrollX-p)+'px;top:'+(r.top+scrollY-p)+'px;width:'+(r.width+2*p)+'px;height:'+(r.height+2*p)+'px';
const c=document.createElement('div');c.textContent=i+1;const x=Math.max(2,r.left+scrollX-p-25),y=Math.max(2,r.top+scrollY-p-13);c.style.cssText='position:absolute;z-index:100000;left:'+x+'px;top:'+y+'px;width:30px;height:30px;border-radius:50%;background:#d6336c;color:#fff;font:700 17px/30px "Portal Sans",sans-serif;text-align:center;box-shadow:0 0 0 2px #fff';document.body.append(b,c)});return missing})()`;

mkdirSync(out, { recursive: true });
const failures = [];
async function role(name, list) {
  const { browserContextId } = await cmd('Target.createBrowserContext'), { targetId } = await cmd('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
  await cmd('Page.enable', {}, s); await cmd('Runtime.enable', {}, s);
  const ev = async (expression) => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const loaded = (fn) => new Promise((r, j) => { const t = setTimeout(() => j(new Error('page did not load')), 15e3); loads.set(s, () => { clearTimeout(t); r(); }); fn(); });
  const go = (u) => loaded(() => cmd('Page.navigate', { url: base + u }, s));
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 750, deviceScaleFactor: 1.5, mobile: false }, s);
  if (name !== 'guest') { await go('/login'); await loaded(() => name === '2A' ? ev(`(async()=>{document.querySelector('[name=username]').value='2025csa03';document.querySelector('[name=password]').value='demo1234';document.querySelector('form.form').requestSubmit()})()`) : ev(`document.querySelector('[name=as][value=${name.split('-')[0]}]').click()`)); }
  for (const [file, [, path, marks, o = {}]] of list) {
    try {
      await cmd('Emulation.setDeviceMetricsOverride', o.phone ? { width: 390, height: 800, deviceScaleFactor: 2, mobile: true } : { width: 1200, height: o.h || 750, deviceScaleFactor: o.hero ? 1.6 : 1.4, mobile: false }, s);
      if (o.pre) await ev(`(async()=>{${o.pre.startsWith('await') ? o.pre : `await ${o.pre}`}})()`);
      if (path[0] === '=' && !await ev('location.origin.startsWith("http")')) await go('/');
      await go(path[0] === '=' ? await ev(path.slice(1)) : path);
      if (o.js) await ev(`{${o.js}}`);
      if (o.submit) await loaded(() => ev(`(e=>e.form?e.form.requestSubmit(e):e.requestSubmit())(document.querySelector(${JSON.stringify(o.submit)}))`));
      await ev(`document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>{if(i.offsetWidth===0)return 0;i.loading='eager';return i.decode().catch(()=>0)}))).then(()=>{document.activeElement?.blur()})`);
      const missing = marks.length ? await ev(mark(marks)) : []; if (missing.length) failures.push(`${file}: marker ${missing.join(', ')} not found`);
      let clip; if (o.full) { const h = await ev('document.documentElement.scrollHeight'); clip = { x: 0, y: 0, width: 1200, height: h, scale: 1 }; }
      const { data } = await cmd('Page.captureScreenshot', { format: 'webp', quality: 78, ...(clip && { clip, captureBeyondViewport: true }) }, s);
      writeFileSync(join(out, `${file}.webp`), Buffer.from(data, 'base64'));
      if (o.hero) { // a smaller copy for phones
        const sm = await cmd('Page.captureScreenshot', { format: 'webp', quality: 74, clip: { x: 0, y: 0, width: 1200, height: 750, scale: 0.45 } }, s);
        writeFileSync(join(out, `${file}-sm.webp`), Buffer.from(sm.data, 'base64'));
      }
      if (o.post) await ev(o.post);
    } catch (e) { failures.push(`${file}: ${e.message.split('\n')[0]}`); }
  }
}
const chosen = Object.entries(SHOTS).filter(([k]) => !only || only.test(k)), byRole = Map.groupBy(chosen, ([, v]) => v[0]);
// "Waiting for approval" needs a nomination, so the student who stands goes first.
const last = byRole.get('admin-last'); byRole.delete('admin-last');
if (byRole.has('2A')) { await role('2A', byRole.get('2A')); byRole.delete('2A'); }
await Promise.all([...byRole].map(([r, l]) => role(r, l)));
if (last) await role('admin-last', last); // switches a module off for its picture, so nothing else may be running
if (!only || only.test('og')) { // the picture shown when a link is shared
  const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await cmd('Target.attachToTarget', { targetId, flatten: true });
  await cmd('Page.enable', {}, s); await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false }, s);
  await new Promise((r) => { loads.set(s, r); cmd('Page.navigate', { url: pathToFileURL(join(root, 'website/scripts/og.html')).href }, s); });
  await new Promise((r) => setTimeout(r, 400));
  const { data } = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 86 }, s); writeFileSync(join(root, 'website/static/og.jpg'), Buffer.from(data, 'base64'));
}
console.log(`${chosen.length} screenshots`, failures.length ? `\nPROBLEMS\n${failures.join('\n')}` : 'all fine');
await cmd('Browser.close').catch(() => {}); server.kill();
setTimeout(() => { for (const d of [data, prof]) try { rmSync(d, { recursive: true, force: true }); } catch { /* still closing */ } process.exit(failures.length ? 1 : 0); }, 800);
