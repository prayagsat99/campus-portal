import { route, forbidden, notFound } from '../http.js';
import { html } from '../html.js';
import { all, get, run, val, tx, moduleOn } from '../db.js';
import { config } from '../config.js';
import { page, head, field, button, link, errorNote, post, table, empty, className, badge, status, note, pager, pageOf, PAGE, flag } from '../ui.js';
import { visibleClasses } from '../access.js';
import { save, remove, open, documentType, attachment } from '../storage.js';
import { countPages } from '../pdf.js';
import { uniqueCode, cleanCode } from '../auth.js';
import { onlineEnabled, startPayment, payLink } from '../payments.js';
import { dateTime, date, size, money, plural, toLocal, fromLocal, minorDigits } from '../format.js';

const READERS = { roles: ['admin', 'staff', 'student'], module: 'notes' }, STAFFSIDE = { roles: ['admin', 'staff'], module: 'notes' };
const NOTE = `SELECT n.*, s.name AS subject, s.code AS subject_code, s.class_id, s.staff_id, c.name AS cname, c.year, c.section, c.department_id, u.name AS uploader
  FROM notes n JOIN subjects s ON s.id = n.subject_id JOIN classes c ON c.id = s.class_id LEFT JOIN users u ON u.id = n.uploader_id`;
const cls = (n) => className({ name: n.cname, year: n.year, section: n.section });
/** Subjects this person may upload to. */
const teachable = (u) => all(`SELECT s.id, s.name, s.code, c.name AS cname, c.year, c.section FROM subjects s JOIN classes c ON c.id = s.class_id WHERE ? OR s.staff_id = ? OR (? AND c.department_id = ?) ORDER BY c.name, c.year, c.section, s.code`, u.role === 'admin' ? 1 : 0, u.id, u.position === 'hod' ? 1 : 0, u.department_id);
const canManage = (u, n) => u.role === 'admin' || (u.role === 'staff' && (n.uploader_id === u.id || n.staff_id === u.id || (u.position === 'hod' && n.department_id === u.department_id)));
function noteFor(ctx) {
  const n = get(`${NOTE} WHERE n.id = ?`, Number(ctx.params.id) || 0) ?? notFound('We couldn’t find those notes.');
  if (ctx.user.role !== 'print' && !visibleClasses(ctx.user).some((c) => c.id === n.class_id)) forbidden('Those notes belong to another class.');
  return n;
}
const deadline = (n) => n.closes_at > Date.now() ? badge(`Prints close ${dateTime(n.closes_at)}`, 'good') : badge('Print orders closed', 'mute');

route('GET', '/notes', READERS, (ctx) => {
  const u = ctx.user, classes = visibleClasses(u), chosen = classes.find((c) => c.id === Number(ctx.query.get('class')));
  const args = [JSON.stringify((chosen ? [chosen] : classes).map((c) => c.id))], where = 's.class_id IN (SELECT value FROM json_each(?))';
  const total = val(`SELECT count(*) FROM notes n JOIN subjects s ON s.id = n.subject_id WHERE ${where}`, ...args);
  const rows = all(`${NOTE} WHERE ${where} ORDER BY n.created_at DESC LIMIT ? OFFSET ?`, ...args, PAGE, (pageOf(ctx) - 1) * PAGE);
  const upload = u.role !== 'student' && teachable(u).length > 0, printing = moduleOn('printing');
  return page(ctx, 'Notes', html`${head('Notes', { sub: u.role === 'student' && classes[0] ? className(classes[0]) : plural(total, 'file'), actions: upload && link('/notes/new', 'Upload notes', { kind: 'primary', ic: 'upload' }) })}
${classes.length > 1 && html`<form class="filters" method="get" action="/notes">${field({ name: 'class', label: 'Class', value: chosen?.id, options: [['', 'All my classes'], ...classes.map((c) => [c.id, className(c)])], attrs: { 'data-submit': true } })}<noscript>${button('Show')}</noscript></form>`}
${rows.length ? html`${table([['Title', (n) => html`<a href="/notes/${n.id}">${n.title}</a><small>${n.subject}</small>`, { main: true }], ...(u.role === 'student' ? [] : [['Class', cls]]), ['Added', (n) => date(n.created_at)], ['Pages', (n) => n.pages, { num: true }], ...(printing ? [['Printing', deadline]] : [])], rows, 'Notes')}${pager(ctx, total)}` : empty('book-open', 'No notes yet', u.role === 'student' ? 'Your lecturers’ notes will appear here.' : 'Upload notes for a class to share them with students.', upload && link('/notes/new', 'Upload notes', { kind: 'primary' }))}`);
});

const noteForm = (ctx, v, errors, n) => page(ctx, n ? 'Edit notes' : 'Upload notes', html`${head(n ? 'Edit notes' : 'Upload notes', { back: n ? [`/notes/${n.id}`, 'Notes'] : ['/notes', 'Notes'] })}${errorNote(errors)}<form method="post" action="${n ? `/notes/${n.id}/edit` : '/notes/new'}"${!n && html` enctype="multipart/form-data"`} class="card form">
${!n && field({ name: 'subject_id', label: 'Class and subject', value: v.subject_id, error: errors?.subject_id, options: teachable(ctx.user).map((s) => [s.id, `${cls(s)}: ${s.name}`]) })}${field({ name: 'title', label: 'Title', value: v.title, error: errors?.title, attrs: { required: true, maxlength: 100 } })}
${!n && field({ name: 'file', label: 'File', type: 'file', error: errors?.file, hint: `PDF, Word (.docx) or ZIP, up to ${size(config.maxUpload)}.`, attrs: { required: true, accept: '.pdf,.docx,.zip' } })}
<div class="grid2">${field({ name: 'closes', label: 'Print orders close', type: 'datetime-local', value: v.closes, error: errors?.closes, hint: 'Students can still download after this.', attrs: { required: true } })}${field({ name: 'pages', label: 'Number of pages', type: 'number', value: v.pages, error: errors?.pages, hint: 'Leave empty for a PDF and we’ll count them.', attrs: { min: 1, max: 5000, required: n ? true : undefined } })}</div>
${field({ name: 'comment', label: 'Message to students', type: 'textarea', rows: 3, value: v.comment, attrs: { maxlength: 1000 } })}<div class="actions">${button(n ? 'Save changes' : 'Upload notes', { kind: 'primary' })}</div></form>`);
const readNote = (ctx) => ({ subject_id: Number(ctx.f('subject_id')), title: ctx.f('title', 100), closes: ctx.f('closes', 16), pages: ctx.f('pages', 5), comment: ctx.f('comment', 1000) });
function noteErrors(v, future) {
  const e = {}, at = fromLocal(v.closes);
  if (!v.title) e.title = 'Enter a title.';
  if (Number.isNaN(at)) e.closes = 'Choose a date and time.'; else if (future && at <= Date.now()) e.closes = 'Choose a time in the future.';
  if (v.pages && !(Number.isInteger(+v.pages) && +v.pages > 0 && +v.pages <= 5000)) e.pages = 'Enter a number from 1 to 5,000.';
  return e;
}
route('GET', '/notes/new', STAFFSIDE, (ctx) => teachable(ctx.user).length ? noteForm(ctx, { closes: toLocal(Date.now() + 3 * 864e5) }) : ctx.go('/notes', 'You need a subject before you can upload notes.', 'error'));
route('POST', '/notes/new', { ...STAFFSIDE, upload: true }, async (ctx) => {
  const v = readNote(ctx), e = noteErrors(v, true), file = ctx.form.get('file');
  if (!teachable(ctx.user).some((s) => s.id === v.subject_id)) e.subject_id = 'Choose one of your subjects.';
  let buf, ext, pages = +v.pages || 0;
  if (!file || typeof file === 'string' || !file.size) e.file = 'Choose a file.';
  else if (file.size > config.maxUpload) e.file = `Choose a file smaller than ${size(config.maxUpload)}.`;
  else {
    buf = Buffer.from(await file.arrayBuffer()); ext = documentType(buf, file.name);
    if (!ext) e.file = 'Choose a PDF, Word (.docx) or ZIP file.';
    else if (!pages && !(ext === '.pdf' && (pages = countPages(buf)))) e.pages = 'We couldn’t count the pages of this file. Enter the number, and choose the file again.';
  }
  if (Object.keys(e).length) return { status: 422, body: noteForm(ctx, v, e) };
  const key = await save(buf, ext);
  try {
    const id = run('INSERT INTO notes (subject_id, uploader_id, title, comment, file_key, file_name, size, pages, closes_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', v.subject_id, ctx.user.id, v.title, v.comment, key, file.name.slice(-150), buf.length, pages, fromLocal(v.closes), Date.now()).lastInsertRowid;
    return ctx.go(`/notes/${id}`, `Notes uploaded, ${plural(pages, 'page')}.`);
  } catch (err) { await remove(key); throw err; }
});

// ---- Print prices: charged per printed side for single, per sheet of paper for double and compact.
export const LAYOUTS = { single: ['One-sided', 'One page on each sheet'], double: ['Two-sided', 'Two pages on each sheet'], compact: ['Compact', 'Four pages on each sheet, two per side'] };
export function printPrice(s, pages, color, layout) {
  const ink = color ? 'color' : 'mono';
  return layout === 'single' ? pages * +s[`${ink}_single`] : Math.ceil(pages / (layout === 'double' ? 2 : 4)) * +s[`${ink}_double`];
}
const SPECS = [0, 1].flatMap((color) => Object.keys(LAYOUTS).map((layout) => [`${color}-${layout}`, color, layout]));
export const specName = (o) => `${o.color ? 'Colour' : 'Black and white'}, ${LAYOUTS[o.layout][0].toLowerCase()}`;

route('GET', '/notes/:id', READERS, (ctx) => {
  const n = noteFor(ctx), s = ctx.settings, can = canManage(ctx.user, n), printing = moduleOn('printing'), orderable = printing && ctx.user.role === 'student' && n.closes_at > Date.now();
  const prices = Object.fromEntries(SPECS.map(([k, c, l]) => [k, printPrice(s, n.pages, c, l)]));
  return page(ctx, n.title, html`${head(n.title, { back: ['/notes', 'Notes'], sub: `${n.subject}, ${cls(n)}`, actions: html`${link(`/notes/${n.id}/file`, `Download (${size(n.size)})`, { ic: 'download', kind: orderable ? '' : 'primary' })}${can && link(`/notes/${n.id}/edit`, 'Edit', { ic: 'pencil' })}` })}
<div class="split"><div class="stack"><section class="card">${n.comment ? html`<p class="prose">${n.comment}</p>` : html`<p class="soft">No message with these notes.</p>`}<dl class="facts"><div><dt>Uploaded by</dt><dd>${n.uploader || 'Former staff member'}</dd></div><div><dt>Added</dt><dd>${dateTime(n.created_at)}</dd></div><div><dt>Pages</dt><dd>${n.pages}</dd></div>${can && html`<div><dt>Downloads</dt><dd>${n.downloads}</dd></div>`}</dl></section>
${can && post(`/notes/${n.id}/delete`, button('Delete notes', { danger: true, ic: 'trash-2', confirm: `Delete “${n.title}”? Students will no longer be able to download it.` }))}</div>
${printing && (orderable ? html`<form method="post" action="/notes/${n.id}/print" class="card form" data-prices="${JSON.stringify(prices)}" data-unit="${10 ** minorDigits()}" data-currency="${s.currency}" data-locale="${s.locale}"><div class="card-head"><h2>Order a print</h2>${deadline(n)}</div>
${[0, 1].map((c) => html`<fieldset class="choices"><legend>${c ? 'Colour' : 'Black and white'}</legend>${SPECS.filter(([, x]) => x === c).map(([k, , l]) => html`<label class="choice"><input type="radio" name="spec" value="${k}" required${flag(k === '0-double', 'checked')}><span>${LAYOUTS[l][0]}<small>${LAYOUTS[l][1]}</small></span><b class="num">${money(prices[k])}</b></label>`)}</fieldset>`)}
${field({ name: 'copies', label: 'Copies', type: 'number', value: 1, attrs: { required: true, min: 1, max: 20 } })}${payChoice()}<p class="total"><span>Total</span><output>${money(prices['0-double'])}</output></p>${button('Order print', { kind: 'primary wide', ic: 'printer' })}</form>`
    : html`<section class="card"><h2>Printing</h2><p>${deadline(n)}</p>${ctx.user.role === 'student' && html`<p class="soft">You can still download the file and print it yourself.</p>`}</section>`)}</div>`);
});
export const payChoice = () => html`<fieldset class="choices"><legend>How will you pay?</legend><label class="choice"><input type="radio" name="pay" value="cash" checked required><span>Cash<small>Pay when you collect</small></span></label>${onlineEnabled() && html`<label class="choice"><input type="radio" name="pay" value="online"><span>Online<small>Demo only, no real money</small></span></label>`}</fieldset>`;

route('GET', '/notes/:id/file', { roles: ['admin', 'staff', 'student', 'print'], module: 'notes' }, (ctx) => {
  const n = noteFor(ctx), out = open(n.file_key, attachment(n.file_name));
  if (ctx.user.role === 'student' && ctx.req.method === 'GET') run('UPDATE notes SET downloads = downloads + 1 WHERE id = ?', n.id);
  return out;
});
const managed = (ctx) => { const n = noteFor(ctx); if (!canManage(ctx.user, n)) forbidden(); return n; };
route('GET', '/notes/:id/edit', STAFFSIDE, (ctx) => { const n = managed(ctx); return noteForm(ctx, { ...n, closes: toLocal(n.closes_at) }, null, n); });
route('POST', '/notes/:id/edit', STAFFSIDE, (ctx) => {
  const n = managed(ctx), v = readNote(ctx), e = noteErrors(v); if (!v.pages) e.pages ??= 'Enter the number of pages.';
  if (Object.keys(e).length) return { status: 422, body: noteForm(ctx, v, e, n) };
  run('UPDATE notes SET title = ?, comment = ?, pages = ?, closes_at = ? WHERE id = ?', v.title, v.comment, +v.pages, fromLocal(v.closes), n.id);
  return ctx.go(`/notes/${n.id}`, 'Changes saved.');
});
route('POST', '/notes/:id/delete', STAFFSIDE, async (ctx) => {
  const n = managed(ctx);
  if (get("SELECT 1 FROM print_orders WHERE note_id = ? AND status IN ('unpaid','queued')", n.id)) return ctx.go(`/notes/${n.id}`, 'Students are waiting for prints of these notes. Finish those orders first.', 'error');
  run('DELETE FROM notes WHERE id = ?', n.id);
  if (!get('SELECT 1 FROM notes WHERE file_key = ?', n.file_key)) await remove(n.file_key);
  return ctx.go('/notes', 'Notes deleted.');
});

// ---- Students' print orders
const STUDENT = { roles: ['student'], module: 'printing' };
route('POST', '/notes/:id/print', STUDENT, (ctx) => {
  const n = noteFor(ctx), spec = SPECS.find(([k]) => k === ctx.f('spec')), copies = Number(ctx.f('copies')), online = ctx.f('pay') === 'online';
  const again = (m) => ctx.go(`/notes/${n.id}`, m, 'error');
  if (n.closes_at <= Date.now()) return again('Print orders for these notes have closed.');
  if (!spec) return again('Choose how you want the notes printed.');
  if (!Number.isInteger(copies) || copies < 1 || copies > 20) return again('Order between 1 and 20 copies.');
  if (online && !onlineEnabled()) return again('Online payment is switched off. Choose cash.');
  const amount = printPrice(ctx.settings, n.pages, spec[1], spec[2]) * copies;
  const to = tx(() => {
    const code = uniqueCode('print_orders');
    const id = Number(run('INSERT INTO print_orders (code, note_id, title, user_id, pages, copies, color, layout, amount, pay_method, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', code, n.id, n.title, ctx.user.id, n.pages, copies, spec[1], spec[2], amount, online ? 'online' : 'cash', online ? 'unpaid' : 'queued', Date.now()).lastInsertRowid);
    return online ? startPayment('print', { id, user_id: ctx.user.id, amount }) : null;
  });
  return to ? ctx.go(to) : ctx.go('/prints', 'Print ordered. Pay in cash when you collect it.');
});
route('GET', '/prints', STUDENT, (ctx) => {
  const total = val('SELECT count(*) FROM print_orders WHERE user_id = ?', ctx.user.id), rows = all('SELECT * FROM print_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', ctx.user.id, PAGE, (pageOf(ctx) - 1) * PAGE);
  return page(ctx, 'My prints', html`${head('My prints', { sub: 'Show the code at the print desk to collect your order.' })}${rows.length ? html`${table([['Notes', (o) => html`${o.note_id ? html`<a href="/notes/${o.note_id}">${o.title}</a>` : o.title}<small>${specName(o)}, ${plural(o.copies, 'copy', 'copies')}</small>`, { main: true }], ['Code', (o) => html`<span class="code">${o.code}</span>`], ['Ordered', (o) => dateTime(o.created_at)], ['Price', (o) => html`${money(o.amount)}${!o.paid && o.pay_method === 'cash' && !['collected', 'cancelled'].includes(o.status) && html`<small>Pay in cash</small>`}`], ['Status', (o) => status(o.status)], ['Actions', (o) => ['unpaid', 'queued'].includes(o.status) && !o.paid ? html`<div class="actions">${o.status === 'unpaid' && onlineEnabled() && link(payLink('print', o.id), 'Pay', { kind: 'small primary' })}${post(`/prints/${o.id}/cancel`, button('Cancel', { kind: 'small', confirm: 'Cancel this print order?' }))}</div>` : '', { act: true }]], rows, 'My print orders')}${pager(ctx, total)}` : empty('printer', 'No prints ordered', 'Open any notes to order a printed copy.', link('/notes', 'Browse notes', { kind: 'primary' }))}`);
});
route('POST', '/prints/:id/cancel', STUDENT, (ctx) => run("UPDATE print_orders SET status = 'cancelled' WHERE id = ? AND user_id = ? AND paid = 0 AND status IN ('unpaid','queued')", Number(ctx.params.id) || 0, ctx.user.id).changes ? ctx.go('/prints', 'Order cancelled.') : ctx.go('/prints', 'That order can’t be cancelled any more.', 'error'));

// ---- Print desk
const DESK = { roles: ['admin', 'print'], module: 'printing' };
export const codeForm = (action, label) => html`<form method="get" action="${action}" class="filters">${field({ name: 'code', label, attrs: { required: true, autocomplete: 'off', autocapitalize: 'characters', maxlength: 12 } })}${button('Find order', { ic: 'search' })}</form>`;
export const collectLabel = (o) => o.paid ? 'Hand over' : `Take ${money(o.amount)} and hand over`;
route('GET', '/print-desk', DESK, (ctx) => {
  const code = cleanCode(ctx.query.get('code')), found = code && get('SELECT o.*, u.name AS student, u.regno FROM print_orders o JOIN users u ON u.id = o.user_id WHERE o.code = ?', code);
  const jobs = all(`SELECT n.id, n.title, n.pages, n.closes_at, s.name AS subject, c.name AS cname, c.year, c.section, count(*) AS orders, sum(o.copies) AS copies FROM print_orders o JOIN notes n ON n.id = o.note_id JOIN subjects s ON s.id = n.subject_id JOIN classes c ON c.id = s.class_id WHERE o.status = 'queued' GROUP BY n.id ORDER BY n.closes_at`);
  const ready = val("SELECT count(*) FROM print_orders WHERE status = 'ready'");
  return page(ctx, 'Print desk', html`${head('Print desk', { sub: `${plural(ready, 'finished order')} waiting to be collected.` })}<div class="stack"><section class="card"><h2>Collect an order</h2>${codeForm('/print-desk', 'Collection code')}${code && (found ? html`<ul class="rows"><li><div><b>${found.title}</b><small>${found.student} (${found.regno}), ${specName(found)}, ${plural(found.copies, 'copy', 'copies')}</small></div><div class="actions">${status(found.status)}${found.status === 'ready' && post(`/print-desk/collect/${found.id}`, button(collectLabel(found), { kind: 'primary', ic: 'check' }))}</div></li></ul>` : note('bad', html`<p>No print order has the code ${code}.</p>`))}</section>
${jobs.length ? table([['Notes', (j) => html`<a href="/print-desk/${j.id}">${j.title}</a><small>${j.subject}</small>`, { main: true }], ['Class', cls], ['Orders', (j) => j.orders, { num: true }], ['Copies', (j) => j.copies, { num: true }], ['Orders close', (j) => j.closes_at > Date.now() ? badge(dateTime(j.closes_at), 'warn') : badge('Closed, ready to print', 'good')]], jobs, 'Print jobs') : empty('printer', 'Nothing to print', 'New orders appear here as students place them.')}</div>`);
});
route('GET', '/print-desk/:id', DESK, (ctx) => {
  const n = get(`${NOTE} WHERE n.id = ?`, Number(ctx.params.id) || 0) ?? notFound();
  const rows = all("SELECT o.*, u.name AS student, u.regno FROM print_orders o JOIN users u ON u.id = o.user_id WHERE o.note_id = ? AND o.status = 'queued' ORDER BY o.color, o.layout, u.name", n.id);
  const sums = [...Map.groupBy(rows, specName)].map(([k, r]) => [k, r.reduce((a, o) => a + o.copies, 0)]);
  return page(ctx, n.title, html`${head(n.title, { back: ['/print-desk', 'Print desk'], sub: `${n.subject}, ${cls(n)}, ${plural(n.pages, 'page')}`, actions: html`${link(`/notes/${n.id}/file`, 'Download file', { ic: 'download' })}${rows.length > 0 && post(`/print-desk/${n.id}`, html`<input type="hidden" name="upto" value="${Math.max(...rows.map((r) => r.id))}">${button('Mark all as printed', { kind: 'primary', ic: 'check', confirm: `Mark ${plural(rows.length, 'order')} as printed? Students will see they can collect them.` })}`)}` })}
${n.closes_at > Date.now() && note('warn', html`<p>Students can still order until ${dateTime(n.closes_at)}. Wait until then to print everything in one go.</p>`)}${rows.length ? html`<div class="stack"><section class="card"><h2>Copies to print</h2><ul class="rows">${sums.map(([k, c]) => html`<li><span>${k}</span><b class="num">${plural(c, 'copy', 'copies')}</b></li>`)}</ul></section>${table([['Student', (o) => html`${o.student}<small>${o.regno}</small>`, { main: true }], ['Code', (o) => html`<span class="code">${o.code}</span>`], ['Print', specName], ['Copies', (o) => o.copies, { num: true }], ['Payment', (o) => o.paid ? badge('Paid', 'good') : badge(`${money(o.amount)} cash due`, 'warn')]], rows, 'Orders')}</div>` : empty('circle-check', 'All printed', 'There are no waiting orders for these notes.')}`);
});
route('POST', '/print-desk/:id', DESK, (ctx) => {
  // Only orders that were on screen are marked; one that arrived since stays in the queue.
  const n = run("UPDATE print_orders SET status = 'ready' WHERE note_id = ? AND status = 'queued' AND id <= ?", Number(ctx.params.id) || 0, Number(ctx.f('upto')) || 0).changes;
  return ctx.go('/print-desk', `${plural(Number(n), 'order')} ready to collect.`);
});
route('POST', '/print-desk/collect/:id', DESK, (ctx) => run("UPDATE print_orders SET status = 'collected', paid = 1 WHERE id = ? AND status = 'ready'", Number(ctx.params.id) || 0).changes ? ctx.go('/print-desk', 'Order handed over.') : ctx.go('/print-desk', 'That order isn’t ready to collect.', 'error'));
