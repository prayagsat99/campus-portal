import { route, notFound } from '../http.js';
import { html } from '../html.js';
import { all, get, run, val } from '../db.js';
import { page, head, field, button, link, errorNote, table, empty, status, check, tabs, pager, pageOf, PAGE } from '../ui.js';
import { complaintScope } from '../access.js';
import { uniqueCode } from '../auth.js';
import { dateTime, date } from '../format.js';

const ANY = { roles: ['admin', 'staff', 'student'], module: 'complaints' }, STUDENT = { roles: ['student'], module: 'complaints' };
const KINDS = { staff: 'A staff member', facilities: 'Facilities or maintenance', other: 'Something else' }, SHORT = { staff: 'Staff', facilities: 'Facilities', other: 'Other' };
const FROM = 'FROM complaints k JOIN users u ON u.id = k.student_id LEFT JOIN users s ON s.id = k.staff_id';
const by = (k) => k.anonymous ? 'Anonymous' : k.student;
const about = (k) => k.type === 'staff' ? k.staff || 'Former staff member' : SHORT[k.type];

route('GET', '/complaints', ANY, (ctx) => {
  const u = ctx.user, scope = complaintScope(u), who = [u.id, u.department_id], me = u.role === 'student', want = ['open', 'review', 'resolved'].includes(ctx.query.get('status')) ? ctx.query.get('status') : me ? 'all' : 'open';
  const n = Object.fromEntries(all(`SELECT k.status, count(*) AS n FROM complaints k WHERE ${scope} GROUP BY k.status`, ...who).map((r) => [r.status, r.n])), total = want === 'all' ? Object.values(n).reduce((a, b) => a + b, 0) : n[want] || 0;
  const rows = all(`SELECT k.*, u.name AS student, s.name AS staff ${FROM} WHERE ${scope} AND (?3 = 'all' OR k.status = ?3) ORDER BY k.created_at DESC LIMIT ?4 OFFSET ?5`, ...who, want, PAGE, (pageOf(ctx) - 1) * PAGE);
  return page(ctx, 'Complaints', html`${head('Complaints', { sub: me ? 'Raise a problem and follow what happens to it.' : '', actions: me && link('/complaints/new', 'New complaint', { kind: 'primary', ic: 'plus' }) })}
${!me && tabs([['/complaints', 'Open', 'open', n.open || 0], ['/complaints?status=review', 'In review', 'review', n.review || 0], ['/complaints?status=resolved', 'Resolved', 'resolved', n.resolved || 0]], want)}
${rows.length ? html`${table([['Complaint', (k) => html`<a href="/complaints/${k.code}">${k.subject}</a><small>${k.code}</small>`, { main: true }], ['About', about], ...(me ? [] : [['From', by]]), ['Sent', (k) => html`<span class="nowrap">${date(k.created_at)}</span>`], ['Status', (k) => status(k.status)]], rows, 'Complaints')}${pager(ctx, total)}` : empty('message-square', me ? 'No complaints' : 'Nothing here', me ? 'If something isn’t right, tell us and we’ll look into it.' : 'There are no complaints with this status.', me && link('/complaints/new', 'New complaint', { kind: 'primary' }))}`);
});

const staffChoices = (u) => all("SELECT DISTINCT u.id, u.name, u.department_id FROM users u WHERE u.role = 'staff' AND u.active = 1 AND (u.id IN (SELECT staff_id FROM subjects WHERE class_id = ?) OR u.id = (SELECT guide_id FROM classes WHERE id = ?)) ORDER BY u.name", u.class_id, u.class_id);
const form = (ctx, v, errors) => page(ctx, 'New complaint', html`${head('New complaint', { back: ['/complaints', 'Complaints'] })}${errorNote(errors)}<form method="post" action="/complaints/new" class="card form"><div class="grid2">${field({ name: 'type', label: 'What is it about?', value: v.type, options: Object.entries(KINDS) })}${field({ name: 'staff_id', label: 'Staff member', value: v.staff_id, error: errors?.staff_id, hint: 'Only for complaints about staff. They won’t see it.', options: [['', 'Not about a person'], ...staffChoices(ctx.user).map((s) => [s.id, s.name])] })}</div>
${field({ name: 'subject', label: 'Subject', value: v.subject, error: errors?.subject, attrs: { required: true, maxlength: 100 } })}${field({ name: 'body', label: 'What happened?', type: 'textarea', rows: 7, value: v.body, error: errors?.body, attrs: { required: true, maxlength: 3000 } })}${check({ name: 'anonymous', label: 'Hide my name', checked: v.anonymous, hint: 'The people handling this will see “Anonymous”. You can still follow its progress.' })}<div class="actions">${button('Send complaint', { kind: 'primary' })}</div></form>`);
route('GET', '/complaints/new', STUDENT, (ctx) => form(ctx, { type: 'facilities' }));
route('POST', '/complaints/new', STUDENT, (ctx) => {
  const v = { type: ctx.f('type'), staff_id: Number(ctx.f('staff_id')) || null, subject: ctx.f('subject', 100), body: ctx.f('body', 3000), anonymous: ctx.f('anonymous') ? 1 : 0 }, e = {};
  if (!(v.type in KINDS)) v.type = 'other';
  const s = v.type === 'staff' ? staffChoices(ctx.user).find((x) => x.id === v.staff_id) : null;
  if (v.type === 'staff' && !s) e.staff_id = 'Choose the staff member.';
  if (!v.subject) e.subject = 'Enter a subject.'; if (v.body.length < 10) e.body = 'Tell us a little more, at least 10 characters.';
  if (val('SELECT count(*) FROM complaints WHERE student_id = ? AND created_at > ?', ctx.user.id, Date.now() - 864e5) >= 10) e._ = 'You’ve sent 10 complaints today. Please try again tomorrow.';
  if (Object.keys(e).length) return { status: 422, body: form(ctx, v, e) };
  const code = uniqueCode('complaints'), now = Date.now();
  run('INSERT INTO complaints (code, student_id, anonymous, type, staff_id, department_id, subject, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', code, ctx.user.id, v.anonymous, v.type, s?.id ?? null, s?.department_id ?? null, v.subject, v.body, now, now);
  return ctx.go(`/complaints/${code}`, 'Complaint sent. You can follow it here.');
});

const find = (ctx) => get(`SELECT k.*, u.name AS student, s.name AS staff ${FROM} WHERE ${complaintScope(ctx.user)} AND k.code = ?3`, ctx.user.id, ctx.user.department_id, ctx.params.code) ?? notFound('We couldn’t find that complaint.');
const page1 = (ctx, k, errors) => { const me = ctx.user.role === 'student'; return page(ctx, k.subject, html`${head(k.subject, { back: ['/complaints', 'Complaints'], sub: `Reference ${k.code}` })}${errorNote(errors)}<div class="split"><div class="stack"><section class="card"><p class="prose">${k.body}</p></section>${(me || k.response) && html`<section class="card"><h2>Reply</h2>${k.response ? html`<p class="prose">${k.response}</p>` : html`<p class="soft">No reply yet.</p>`}</section>`}</div>
<div class="stack"><section class="card"><dl class="facts"><div><dt>Status</dt><dd>${status(k.status)}</dd></div><div><dt>About</dt><dd>${about(k)}</dd></div><div><dt>From</dt><dd>${me ? html`You${k.anonymous ? ' (name hidden)' : ''}` : by(k)}</dd></div><div><dt>Sent</dt><dd>${dateTime(k.created_at)}</dd></div><div><dt>Last update</dt><dd>${dateTime(k.updated_at)}</dd></div></dl></section>
${!me && html`<form method="post" action="/complaints/${k.code}" class="card form"><h2>Handle this complaint</h2>${field({ name: 'status', label: 'Status', value: k.status, options: [['open', 'Open'], ['review', 'In review'], ['resolved', 'Resolved']] })}${field({ name: 'response', label: 'Reply to the student', type: 'textarea', rows: 5, value: k.response, error: errors?.response, attrs: { maxlength: 3000 } })}<div class="actions">${button('Save', { kind: 'primary' })}</div></form>`}</div></div>`); };
route('GET', '/complaints/:code', ANY, (ctx) => page1(ctx, find(ctx)));
route('POST', '/complaints/:code', { roles: ['admin', 'staff'], module: 'complaints' }, (ctx) => {
  const k = find(ctx), s = ctx.f('status'), response = ctx.f('response', 3000);
  if (!['open', 'review', 'resolved'].includes(s)) notFound();
  if (s === 'resolved' && !response) return { status: 422, body: page1(ctx, { ...k, status: s }, { response: 'Write a short reply before resolving, so the student knows what was done.' }) };
  run('UPDATE complaints SET status = ?, response = ?, updated_at = ? WHERE id = ?', s, response, Date.now(), k.id);
  return ctx.go(`/complaints/${k.code}`, 'Complaint updated.');
});
