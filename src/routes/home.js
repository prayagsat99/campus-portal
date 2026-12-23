import { route, asset } from '../http.js';
import { html } from '../html.js';
import { all, get, val, moduleOn } from '../db.js';
import { page, link, status, className, empty, badge, POSITIONS } from '../ui.js';
import { visibleClasses, complaintScope } from '../access.js';
import { phase } from './elections.js';
import { dateTime, money, startOfDay, weekday, plainDate } from '../format.js';

const stats = (list) => html`<div class="stats">${list.filter(Boolean).map(([href, n, l]) => html`<a href="${href}"><b>${n}</b><span>${l}</span></a>`)}</div>`;
const panel = (title, href, more, body) => html`<section class="card"><div class="card-head"><h2>${title}</h2>${href && html`<a href="${href}">${more}</a>`}</div>${body}</section>`;
const rows = (list, cell, none) => list.length ? html`<ul class="rows">${list.map((r) => html`<li>${cell(r)}</li>`)}</ul>` : html`<p class="soft">${none}</p>`;
const noteRows = (classes, n = 5) => all('SELECT n.id, n.title, n.closes_at, s.name AS subject, c.name, c.year, c.section FROM notes n JOIN subjects s ON s.id = n.subject_id JOIN classes c ON c.id = s.class_id WHERE s.class_id IN (SELECT value FROM json_each(?)) ORDER BY n.created_at DESC LIMIT ?', JSON.stringify(classes.map((c) => c.id)), n);

/** Orders per day for the last seven days. */
function week() {
  const from = startOfDay() - 6 * 864e5, days = Array.from({ length: 7 }, (_, i) => ({ at: startOfDay(from + i * 864e5 + 12 * 36e5), n: 0 }));
  for (const { created_at } of all("SELECT created_at FROM food_orders WHERE created_at >= ? AND status <> 'cancelled'", days[0].at)) days.findLast((d) => d.at <= created_at).n++;
  const top = Math.max(1, ...days.map((d) => d.n));
  return html`<div class="bars">${days.map((d) => html`<div><b>${d.n}</b><svg aria-hidden="true"><rect x="15%" width="70%" y="${(100 - d.n / top * 100).toFixed(1)}%" height="${(d.n / top * 100).toFixed(1)}%" rx="4"/></svg>${weekday(d.at)}</div>`)}</div>`;
}

route('GET', '/', {}, (ctx) => {
  const { user: u, settings: s } = ctx, on = (m) => moduleOn(m, s);
  if (u.role === 'print' && on('printing')) return ctx.go('/print-desk');
  const hello = html`<header class="banner"><img src="${asset('img/library.webp')}" alt="" width="1200" height="360" fetchpriority="high"><div><h1>Hello, ${u.name.replace(/^(Dr|Prof|Mr|Ms|Mrs)\.? /, '').split(' ')[0]}</h1><p>${u.role === 'student' && u.class_name ? className({ name: u.class_name, year: u.class_year, section: u.class_section }) : u.role === 'staff' ? POSITIONS[u.position] : s.name}${s.term && `. ${s.term}${s.term_end ? `, until ${plainDate(s.term_end)}` : ''}.`}</p></div></header>`;
  const n = (sql, ...a) => val(sql, ...a);

  if (u.role === 'print') return page(ctx, s.name, html`${hello}${empty('printer', 'Printing is switched off', 'An administrator can turn it on under Modules.')}`);
  if (u.role === 'student') {
    const classes = visibleClasses(u), food = on('canteen') ? all("SELECT * FROM food_orders WHERE user_id = ? AND status IN ('unpaid','queued','ready') ORDER BY created_at DESC LIMIT 5", u.id) : [], prints = on('printing') ? all("SELECT * FROM print_orders WHERE user_id = ? AND status IN ('unpaid','queued','ready') ORDER BY created_at DESC LIMIT 5", u.id) : [];
    const votes = on('elections') ? all('SELECT e.*, (SELECT 1 FROM ballots WHERE election_id = e.id AND student_id = ?) AS voted FROM elections e WHERE class_id = ? AND ends_at > ? ORDER BY starts_at', u.id, u.class_id, Date.now()) : [], cases = on('complaints') ? all('SELECT * FROM complaints WHERE student_id = ? ORDER BY updated_at DESC LIMIT 3', u.id) : [];
    return page(ctx, s.name, html`${hello}<div class="split"><div class="stack">${on('notes') && panel('Latest notes', '/notes', 'All notes', rows(noteRows(classes), (x) => html`<div><a href="/notes/${x.id}">${x.title}</a><small>${x.subject}</small></div>${on('printing') && x.closes_at > Date.now() && badge(`Print by ${dateTime(x.closes_at)}`, 'info')}`, 'Your lecturers haven’t shared any notes yet.'))}
${on('complaints') && panel('Your complaints', '/complaints', 'All complaints', rows(cases, (k) => html`<div><a href="/complaints/${k.code}">${k.subject}</a></div>${status(k.status)}`, 'You haven’t raised any complaints.'))}</div>
<div class="stack">${on('canteen') && panel('Food orders', '/canteen', 'Order food', rows(food, (o) => html`<div><a class="code" href="/orders/${o.code}">${o.code}</a><small>${money(o.amount)}</small></div>${status(o.status)}`, 'No food on the way.'))}${on('printing') && panel('Prints', '/prints', 'All prints', rows(prints, (o) => html`<div><b>${o.title}</b><small class="code">${o.code}</small></div>${status(o.status)}`, 'No prints waiting.'))}
${on('elections') && votes.length > 0 && panel('Elections', '/elections', 'All elections', rows(votes, (e) => html`<div><a href="/elections/${e.id}">${e.title}</a><small>${phase(e) === 'open' ? `Closes ${dateTime(e.ends_at)}` : `Voting opens ${dateTime(e.starts_at)}`}</small></div>${phase(e) === 'open' ? e.voted ? badge('You voted', 'good') : link(`/elections/${e.id}`, 'Vote', { kind: 'primary small' }) : badge('Nominations open', 'info')}`, ''))}</div></div>`);
  }
  if (u.role === 'canteen') {
    if (!on('canteen')) return page(ctx, s.name, html`${hello}${empty('utensils', 'The canteen is switched off', 'An administrator can turn it on under Modules.')}`);
    const t = get("SELECT count(*) AS n, coalesce(sum(amount), 0) AS total FROM food_orders WHERE created_at >= ? AND status NOT IN ('cancelled','unpaid')", startOfDay());
    const best = all("SELECT i.name, sum(i.qty) AS n FROM food_order_items i JOIN food_orders o ON o.id = i.order_id WHERE o.created_at >= ? AND o.status <> 'cancelled' GROUP BY i.name ORDER BY n DESC LIMIT 5", startOfDay() - 6 * 864e5);
    return page(ctx, s.name, html`${hello}${stats([['/kitchen', n("SELECT count(*) FROM food_orders WHERE status = 'queued'"), 'To prepare'], ['/kitchen', n("SELECT count(*) FROM food_orders WHERE status = 'ready'"), 'Waiting to be collected'], ['/kitchen', t.n, 'Orders today'], ['/kitchen', money(t.total), 'Sales today']])}<div class="split">${panel('Orders this week', '/kitchen', 'Open orders', week())}${panel('Most ordered this week', '/menu', 'Edit menu', rows(best, (b) => html`<span>${b.name}</span><b class="num">${b.n}</b>`, 'No orders this week.'))}</div>`);
  }
  const classes = visibleClasses(u), ids = JSON.stringify(classes.map((c) => c.id)), handles = on('complaints') && (u.role === 'admin' || u.position !== 'lecturer');
  const open = handles ? all(`SELECT k.code, k.subject, k.status, k.created_at FROM complaints k WHERE ${complaintScope(u)} AND k.status <> 'resolved' ORDER BY k.created_at LIMIT 5`, u.id, u.department_id) : [];
  const teach = u.role === 'staff' ? all('SELECT s.*, c.name AS cname, c.year, c.section FROM subjects s JOIN classes c ON c.id = s.class_id WHERE s.staff_id = ? ORDER BY c.name, c.year, c.section', u.id) : [];
  const noPlace = u.role === 'admin' && !classes.length;
  return page(ctx, s.name, html`${hello}${stats([['/students', n("SELECT count(*) FROM users WHERE role = 'student' AND active = 1 AND class_id IN (SELECT value FROM json_each(?))", ids), 'Students'], ['/classes', classes.length, classes.length === 1 ? 'Class' : 'Classes'], on('notes') && ['/notes', n('SELECT count(*) FROM notes n JOIN subjects s ON s.id = n.subject_id WHERE s.class_id IN (SELECT value FROM json_each(?))', ids), 'Notes shared'], handles && ['/complaints', n(`SELECT count(*) FROM complaints k WHERE ${complaintScope(u)} AND k.status <> 'resolved'`, u.id, u.department_id), 'Unresolved complaints'], u.role === 'admin' && on('printing') && ['/print-desk', n("SELECT count(*) FROM print_orders WHERE status = 'queued'"), 'Prints to make'], u.role === 'admin' && on('canteen') && ['/kitchen', n("SELECT count(*) FROM food_orders WHERE status IN ('queued','ready')"), 'Open food orders']])}
${noPlace ? empty('building-2', 'Set up your college', 'Add departments and classes, then staff and students.', link('/classes', 'Add a department', { kind: 'primary' })) : html`<div class="split"><div class="stack">${teach.length > 0 && panel('Your subjects', on('notes') && '/notes/new', 'Upload notes', rows(teach, (t) => html`<div><b>${t.name}</b><small>${className({ name: t.cname, year: t.year, section: t.section })}</small></div>`, ''))}${on('notes') && panel('Latest notes', '/notes', 'All notes', rows(noteRows(classes), (x) => html`<div><a href="/notes/${x.id}">${x.title}</a><small>${x.subject}, ${className(x)}</small></div>`, 'No notes have been shared yet.'))}</div><div class="stack">${handles && panel('Oldest unresolved complaints', '/complaints', 'All complaints', rows(open, (k) => html`<div><a href="/complaints/${k.code}">${k.subject}</a><small>${dateTime(k.created_at)}</small></div>${status(k.status)}`, 'Everything is resolved.'))}${u.role === 'admin' && on('canteen') && panel('Canteen orders this week', '/kitchen', 'Open orders', week())}</div></div>`}`);
});
