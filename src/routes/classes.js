import { route, forbidden, notFound } from '../http.js';
import { html } from '../html.js';
import { all, get, run, val } from '../db.js';
import { page, head, field, button, link, errorNote, post, table, empty, className } from '../ui.js';
import { visibleClasses, visibleClass, classById, runsClass } from '../access.js';
import { plural } from '../format.js';

const STAFFSIDE = { roles: ['admin', 'staff'] }, ADMIN = { roles: ['admin'] };
const staffOptions = () => all("SELECT u.id, u.name, d.code FROM users u LEFT JOIN departments d ON d.id = u.department_id WHERE u.role = 'staff' AND u.active = 1 ORDER BY u.name").map((s) => [s.id, s.code ? `${s.name} (${s.code})` : s.name]);
const staffId = (ctx, k) => { const id = Number(ctx.f(k)); return id && get("SELECT 1 FROM users WHERE id = ? AND role = 'staff' AND active = 1", id) ? id : null; };
const unique = (fn) => { try { fn(); return true; } catch (e) { if (/UNIQUE/.test(e.message)) return false; throw e; } };

route('GET', '/classes', STAFFSIDE, (ctx) => {
  const classes = visibleClasses(ctx.user), admin = ctx.user.role === 'admin';
  const n = new Map(all("SELECT class_id, count(*) AS n FROM users WHERE role = 'student' GROUP BY class_id").map((r) => [r.class_id, r.n]));
  const deps = admin ? all('SELECT d.*, (SELECT count(*) FROM classes WHERE department_id = d.id) AS classes, (SELECT count(*) FROM users WHERE department_id = d.id) AS people FROM departments d ORDER BY d.name') : [];
  return page(ctx, 'Classes & subjects', html`${head('Classes & subjects', { sub: admin ? '' : 'Classes you teach, guide or oversee.', actions: admin && deps.length > 0 && link('/classes/new', 'Add class', { kind: 'primary', ic: 'plus' }) })}<div class="stack">
${classes.length ? table([['Class', (c) => html`<a href="/classes/${c.id}">${className(c)}</a>`, { main: true }], ['Department', (c) => c.department], ['Class guide', (c) => c.guide || 'Not assigned'], ['Students', (c) => n.get(c.id) || 0, { num: true }]], classes, 'Classes') : empty('building-2', 'No classes yet', admin ? 'Add a department first, then its classes.' : 'You haven’t been assigned to a class yet.')}
${admin && html`<section class="card"><h2>Departments</h2><ul class="rows">${deps.map((d) => html`<li><div><b>${d.name}</b><small>${d.code}, ${plural(d.classes, 'class', 'classes')}</small></div>${!d.classes && !d.people && post(`/departments/${d.id}/delete`, button('Delete', { kind: 'small', danger: true, confirm: `Delete the ${d.name} department?` }))}</li>`)}</ul>
<form method="post" action="/departments" class="filters">${field({ name: 'name', label: 'New department', attrs: { required: true, maxlength: 60 } })}${field({ name: 'code', label: 'Short code', attrs: { required: true, maxlength: 8 } })}${button('Add department', { ic: 'plus' })}</form></section>`}</div>`);
});
route('POST', '/departments', ADMIN, (ctx) => {
  const name = ctx.f('name', 60), code = ctx.f('code', 8).toUpperCase();
  if (!name || !code) return ctx.go('/classes', 'Enter a department name and code.', 'error');
  return unique(() => run('INSERT INTO departments (name, code) VALUES (?, ?)', name, code)) ? ctx.go('/classes', `${name} is added.`) : ctx.go('/classes', `The code ${code} is already in use.`, 'error');
});
route('POST', '/departments/:id/delete', ADMIN, (ctx) => {
  const id = Number(ctx.params.id) || 0;
  if (val('SELECT (SELECT count(*) FROM classes WHERE department_id = ?1) + (SELECT count(*) FROM users WHERE department_id = ?1) + (SELECT count(*) FROM complaints WHERE department_id = ?1)', id)) return ctx.go('/classes', 'That department still has classes, staff or complaints.', 'error');
  run('DELETE FROM departments WHERE id = ?', id); return ctx.go('/classes', 'Department deleted.');
});

const classForm = (ctx, v, errors, id) => page(ctx, id ? 'Edit class' : 'Add class', html`${head(id ? 'Edit class' : 'Add class', { back: id ? [`/classes/${id}`, 'Class'] : ['/classes', 'Classes & subjects'] })}${errorNote(errors)}<form method="post" action="${id ? `/classes/${id}/edit` : '/classes/new'}" class="card form"><div class="grid2">${field({ name: 'name', label: 'Programme', value: v.name, error: errors?.name, hint: 'For example BSc Computer Science.', attrs: { required: true, maxlength: 60 } })}${field({ name: 'department_id', label: 'Department', value: v.department_id, options: all('SELECT id, name FROM departments ORDER BY name').map((d) => [d.id, d.name]) })}${field({ name: 'year', label: 'Year', type: 'number', value: v.year, error: errors?.year, attrs: { required: true, min: 1, max: 9 } })}${field({ name: 'section', label: 'Section', value: v.section, error: errors?.section, attrs: { required: true, maxlength: 6 } })}</div>${field({ name: 'guide_id', label: 'Class guide', value: v.guide_id, options: [['', 'Not assigned'], ...staffOptions()] })}<div class="actions">${button(id ? 'Save changes' : 'Add class', { kind: 'primary' })}</div></form>`);
function saveClass(ctx, id) {
  const v = { name: ctx.f('name', 60), department_id: Number(ctx.f('department_id')), year: Number(ctx.f('year')), section: ctx.f('section', 6).toUpperCase(), guide_id: staffId(ctx, 'guide_id') }, e = {};
  if (!v.name) e.name = 'Enter the programme name.';
  if (!Number.isInteger(v.year) || v.year < 1 || v.year > 9) e.year = 'Enter a year from 1 to 9.';
  if (!v.section) e.section = 'Enter a section, such as A.';
  if (!get('SELECT 1 FROM departments WHERE id = ?', v.department_id)) e._ = 'Choose a department.';
  const args = [v.name, v.department_id, v.year, v.section, v.guide_id];
  if (!Object.keys(e).length && !unique(() => { id = id ? (run('UPDATE classes SET name = ?, department_id = ?, year = ?, section = ?, guide_id = ? WHERE id = ?', ...args, id), id) : Number(run('INSERT INTO classes (name, department_id, year, section, guide_id) VALUES (?, ?, ?, ?, ?)', ...args).lastInsertRowid); })) e._ = 'That class already exists.';
  return Object.keys(e).length ? { status: 422, body: classForm(ctx, v, e, id) } : ctx.go(`/classes/${id}`, 'Class saved.');
}
route('GET', '/classes/new', ADMIN, (ctx) => classForm(ctx, { year: 1, section: 'A' }));
route('POST', '/classes/new', ADMIN, (ctx) => saveClass(ctx));
route('GET', '/classes/:id/edit', ADMIN, (ctx) => { const c = classById(ctx.params.id); return classForm(ctx, c, null, c.id); });
route('POST', '/classes/:id/edit', ADMIN, (ctx) => saveClass(ctx, classById(ctx.params.id).id));
route('POST', '/classes/:id/delete', ADMIN, (ctx) => {
  const c = classById(ctx.params.id);
  if (get("SELECT 1 FROM users WHERE class_id = ?", c.id)) return ctx.go(`/classes/${c.id}`, 'Move or delete this class’s students first.', 'error');
  if (get('SELECT 1 FROM notes n JOIN subjects s ON s.id = n.subject_id WHERE s.class_id = ?', c.id)) return ctx.go(`/classes/${c.id}`, 'Delete this class’s notes first.', 'error');
  run('DELETE FROM classes WHERE id = ?', c.id); return ctx.go('/classes', 'Class deleted.');
});

route('GET', '/classes/:id', STAFFSIDE, (ctx) => {
  const c = visibleClass(ctx.user, ctx.params.id), can = runsClass(ctx.user, c), staff = can ? [['', 'Not assigned'], ...staffOptions()] : [];
  const subjects = all('SELECT s.*, u.name AS lecturer FROM subjects s LEFT JOIN users u ON u.id = s.staff_id WHERE s.class_id = ? ORDER BY s.code', c.id);
  return page(ctx, className(c), html`${head(className(c), { back: ['/classes', 'Classes & subjects'], sub: `${c.department}. Class guide: ${c.guide || 'not assigned'}.`, actions: html`${link(`/students?class=${c.id}`, 'Students', { ic: 'graduation-cap' })}${ctx.user.role === 'admin' && link(`/classes/${c.id}/edit`, 'Edit class', { ic: 'pencil' })}` })}<div class="stack">
<section class="card"><h2>Subjects and lecturers</h2>${subjects.length ? html`<ul class="rows">${subjects.map((s) => html`<li><div><b>${s.name}</b><small>${s.code}${!can && html`, ${s.lecturer || 'no lecturer yet'}`}</small></div>${can && html`<div class="actions assign"><form method="post" action="/subjects/${s.id}" class="actions"><label class="sr" for="s${s.id}">Lecturer for ${s.name}</label><select id="s${s.id}" name="staff_id">${staff.map(([v, l]) => html`<option value="${v}"${String(v) === String(s.staff_id ?? '') ? html` selected` : ''}>${l}</option>`)}</select>${button('Save')}</form>${post(`/subjects/${s.id}/delete`, button('Delete', { danger: true, kind: 'quiet', confirm: `Delete ${s.name}?` }))}</div>`}</li>`)}</ul>` : html`<p class="soft">No subjects yet.</p>`}</section>
${can && html`<form method="post" action="/classes/${c.id}/subjects" class="card form"><h2>Add a subject</h2><div class="grid2">${field({ name: 'code', label: 'Subject code', attrs: { required: true, maxlength: 12 } })}${field({ name: 'name', label: 'Subject name', attrs: { required: true, maxlength: 80 } })}</div>${field({ name: 'staff_id', label: 'Lecturer', options: staff })}<div class="actions">${button('Add subject', { kind: 'primary', ic: 'plus' })}</div></form>`}
${ctx.user.role === 'admin' && post(`/classes/${c.id}/delete`, button('Delete class', { danger: true, ic: 'trash-2', confirm: `Delete ${className(c)} with its subjects and elections?` }))}</div>`);
});
route('POST', '/classes/:id/subjects', STAFFSIDE, (ctx) => {
  const c = classById(ctx.params.id), code = ctx.f('code', 12).toUpperCase(), name = ctx.f('name', 80); if (!runsClass(ctx.user, c)) forbidden();
  if (!code || !name) return ctx.go(`/classes/${c.id}`, 'Enter a subject code and name.', 'error');
  return unique(() => run('INSERT INTO subjects (class_id, code, name, staff_id) VALUES (?, ?, ?, ?)', c.id, code, name, staffId(ctx, 'staff_id'))) ? ctx.go(`/classes/${c.id}`, `${name} is added.`) : ctx.go(`/classes/${c.id}`, `This class already has a subject with the code ${code}.`, 'error');
});
const subject = (ctx) => { const s = get('SELECT * FROM subjects WHERE id = ?', Number(ctx.params.id) || 0) ?? notFound(); if (!runsClass(ctx.user, classById(s.class_id))) forbidden(); return s; };
route('POST', '/subjects/:id', STAFFSIDE, (ctx) => { const s = subject(ctx); run('UPDATE subjects SET staff_id = ? WHERE id = ?', staffId(ctx, 'staff_id'), s.id); return ctx.go(`/classes/${s.class_id}`, `Lecturer saved for ${s.name}.`); });
route('POST', '/subjects/:id/delete', STAFFSIDE, (ctx) => {
  const s = subject(ctx);
  if (get('SELECT 1 FROM notes WHERE subject_id = ?', s.id)) return ctx.go(`/classes/${s.class_id}`, `Delete the notes for ${s.name} first.`, 'error');
  run('DELETE FROM subjects WHERE id = ?', s.id); return ctx.go(`/classes/${s.class_id}`, `${s.name} is deleted.`);
});
