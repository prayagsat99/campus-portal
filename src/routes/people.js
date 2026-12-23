import { route, forbidden, notFound } from '../http.js';
import { html } from '../html.js';
import { all, get, run, val, tx, like } from '../db.js';
import { page, head, field, button, link, errorNote, note, post, avatar, table, pager, pageOf, PAGE, empty, badge, className, check, POSITIONS, ROLES, icon } from '../ui.js';
import { hashPassword, randomCode, sha, endAllSessions } from '../auth.js';
import { visibleClasses, canEditStudents, studentFor, visibleClass } from '../access.js';
import { contactErrors } from './account.js';
import { readSheet, writeCsv, parseDate } from '../sheet.js';
import { attachment, remove } from '../storage.js';
import { plainDate, plural, today } from '../format.js';

const STAFFSIDE = { roles: ['admin', 'staff'] };
const GENDERS = [['', 'Not given'], ['female', 'Female'], ['male', 'Male'], ['other', 'Other']];
const person = (u, href, sub) => html`<div class="person">${avatar(u)}<div><a href="${href}">${u.name}</a>${sub && html`<small>${sub}</small>`}</div></div>`;
const accountState = (u) => !u.active ? badge('Deactivated', 'mute') : u.password_hash ? badge('Active', 'good') : u.activation_hash && u.activation_expires > Date.now() ? badge('Code issued', 'info') : badge('Not activated', 'warn');
const editable = (ctx) => visibleClasses(ctx.user).filter((c) => canEditStudents(ctx.user, c));
const dobError = (d) => d && (d > today() || d < '1920-01-01') ? 'Enter a real date of birth.' : null;

// ---- Students
function studentQuery(ctx) {
  const classes = visibleClasses(ctx.user), chosen = classes.find((c) => c.id === Number(ctx.query.get('class'))), q = (ctx.query.get('q') || '').trim().slice(0, 80);
  const ids = (chosen ? [chosen] : classes).map((c) => c.id);
  const where = `role = 'student' AND class_id IN (SELECT value FROM json_each(?)) AND (? = '' OR name LIKE ? ESCAPE '\\' OR regno LIKE ? ESCAPE '\\')`;
  return { classes, chosen, q, where, args: [JSON.stringify(ids), q, like(q), like(q)] };
}
route('GET', '/students', STAFFSIDE, (ctx) => {
  const { classes, chosen, q, where, args } = studentQuery(ctx), byId = new Map(classes.map((c) => [c.id, c])), can = editable(ctx);
  const total = val(`SELECT count(*) FROM users WHERE ${where}`, ...args);
  const rows = all(`SELECT * FROM users WHERE ${where} ORDER BY name LIMIT ? OFFSET ?`, ...args, PAGE, (pageOf(ctx) - 1) * PAGE);
  const qs = new URLSearchParams({ ...(chosen && { class: chosen.id }), ...(q && { q }) });
  return page(ctx, 'Students', html`${head('Students', { sub: plural(total, 'student'), actions: html`${link(`/students/export?${qs}`, 'Export', { ic: 'download' })}${can.length && html`${link('/students/import', 'Import', { ic: 'upload' })}${link('/students/new', 'Add student', { kind: 'primary', ic: 'user-plus' })}`}` })}
<form class="filters" method="get" action="/students">${field({ name: 'q', label: 'Search', type: 'search', value: q, attrs: { placeholder: 'Name or register number', required: undefined } })}${field({ name: 'class', label: 'Class', value: chosen?.id, options: [['', 'All my classes'], ...classes.map((c) => [c.id, className(c)])], attrs: { 'data-submit': true } })}${button('Search', { ic: 'search' })}</form>
${rows.length ? html`<form method="post" action="/students/bulk">${table([...(can.length ? [[html`Select`, (r) => html`<input type="checkbox" name="ids" value="${r.id}" aria-label="Select ${r.name}">`, { act: true }]] : []),
    ['Name', (r) => person(r, `/students/${r.id}`), { main: true }], ['Register no.', (r) => html`<span class="nowrap">${r.regno}</span>`], ['Class', (r) => className(byId.get(r.class_id))], ['Phone', (r) => r.phone || '–'], ['Account', accountState]], rows, 'Students')}
${can.length && html`<div class="filters"><label class="check"><input type="checkbox" data-all><span>Select all on this page</span></label><div class="actions">${button('Issue activation codes', { name: 'do', value: 'codes', ic: 'key-round' })}${button('Deactivate', { name: 'do', value: 'off', confirm: 'Deactivate the selected students? They won’t be able to sign in until you reactivate them.' })}${button('Reactivate', { name: 'do', value: 'on' })}${button('Delete', { name: 'do', value: 'delete', ic: 'trash-2', danger: true, confirm: 'Delete the selected students for good? Their orders, complaints and candidacies are deleted too. This can’t be undone.' })}</div></div>`}</form>${pager(ctx, total)}`
    : empty('graduation-cap', q || chosen ? 'No students match' : 'No students yet', q || chosen ? 'Try a different name, register number or class.' : 'Add students one by one or import a spreadsheet.', can.length && link('/students/new', 'Add student', { kind: 'primary' }))}`);
});

route('POST', '/students/bulk', STAFFSIDE, (ctx) => {
  const can = new Set(editable(ctx).map((c) => c.id)), ids = [...new Set(ctx.form.getAll('ids').map(Number))].slice(0, 500);
  const rows = ids.map((id) => get("SELECT * FROM users WHERE id = ? AND role = 'student'", id)).filter((s) => s && can.has(s.class_id));
  if (!rows.length) return ctx.go('/students', 'Select at least one student you can edit.', 'error');
  const act = ctx.f('do'), done = (verb) => ctx.go('/students', `${plural(rows.length, 'student')} ${verb}.`);
  if (act === 'codes') {
    const fresh = rows.filter((r) => r.active && !r.password_hash);
    if (!fresh.length) return ctx.go('/students', 'Those students already have working accounts. Use Reset password on a student’s page instead.', 'error');
    return codesPage(ctx, issueCodes(fresh), rows.length - fresh.length);
  }
  if (act === 'off' || act === 'on') { tx(() => rows.forEach((r) => { run('UPDATE users SET active = ? WHERE id = ?', act === 'on' ? 1 : 0, r.id); if (act === 'off') endAllSessions(r.id); })); return done(act === 'on' ? 'reactivated' : 'deactivated'); }
  if (act === 'delete') { tx(() => rows.forEach((r) => run('DELETE FROM users WHERE id = ?', r.id))); rows.forEach((r) => remove(r.photo)); return done('deleted'); }
  notFound();
});
const issueCodes = (rows) => tx(() => rows.map((r) => { const code = randomCode(8); run('UPDATE users SET activation_hash = ?, activation_expires = ? WHERE id = ?', sha(code), Date.now() + 14 * 864e5, r.id); return { ...r, code: `${code.slice(0, 4)}-${code.slice(4)}` }; }));
const codesPage = (ctx, rows, skipped) => page(ctx, 'Activation codes', html`${head('Activation codes', { back: ['/students', 'Students'], sub: 'Give each student their code. They use it once, with their register number, on the “Activate your account” page.', actions: html`<button class="btn primary" type="button" data-print>${icon('printer')}Print list</button>` })}${note('warn', html`<p>These codes are shown only once and expire in 14 days.${skipped ? ` ${plural(skipped, 'student')} skipped because they already have an account.` : ''}</p>`)}${table([['Name', (r) => r.name, { main: true }], ['Register no.', (r) => r.regno], ['Activation code', (r) => html`<span class="code">${r.code}</span>`]], rows, 'Activation codes')}`);

const studentForm = (ctx, v, errors, id) => page(ctx, id ? 'Edit student' : 'Add student', html`${head(id ? `Edit ${v.name || 'student'}` : 'Add student', { back: id ? [`/students/${id}`, 'Student'] : ['/students', 'Students'] })}${errorNote(errors)}<form method="post" action="${id ? `/students/${id}/edit` : '/students/new'}" class="card form"><div class="grid2">
${field({ name: 'name', label: 'Full name', value: v.name, error: errors?.name, attrs: { required: true, maxlength: 80 } })}${field({ name: 'regno', label: 'Register number', value: v.regno, error: errors?.regno, attrs: { required: true, maxlength: 30 } })}
${field({ name: 'class_id', label: 'Class', value: v.class_id, error: errors?.class_id, options: editable(ctx).map((c) => [c.id, className(c)]) })}${field({ name: 'gender', label: 'Gender', value: v.gender, options: GENDERS })}
${field({ name: 'dob', label: 'Date of birth', type: 'date', value: v.dob, error: errors?.dob, attrs: { max: today() } })}${field({ name: 'phone', label: 'Phone', type: 'tel', value: v.phone, error: errors?.phone })}</div>
${field({ name: 'email', label: 'Email', type: 'email', value: v.email, error: errors?.email })}${field({ name: 'address', label: 'Address', type: 'textarea', rows: 2, value: v.address })}<div class="actions">${button(id ? 'Save changes' : 'Add student', { kind: 'primary' })}</div></form>`);
function readStudent(ctx, id = 0) {
  const v = { name: ctx.f('name', 80), regno: ctx.f('regno', 30), class_id: Number(ctx.f('class_id')), gender: ctx.f('gender'), dob: ctx.f('dob'), phone: ctx.f('phone', 30), email: ctx.f('email'), address: ctx.f('address', 300) }, e = contactErrors(v);
  if (!v.name) e.name = 'Enter the student’s name.';
  if (!/^[\w/-]{2,30}$/.test(v.regno)) e.regno = 'Use letters, numbers, dashes or slashes.';
  else if (get('SELECT 1 FROM users WHERE regno = ? AND id <> ?', v.regno, id)) e.regno = 'Another student already has this register number.';
  if (!editable(ctx).some((c) => c.id === v.class_id)) e.class_id = 'Choose one of your classes.';
  if (!GENDERS.some(([g]) => g === v.gender)) v.gender = '';
  if (v.dob && (parseDate(v.dob) !== v.dob || dobError(v.dob))) e.dob = 'Enter a real date of birth.';
  return { v, e: Object.keys(e).length ? e : null };
}
const insertStudent = (v) => run("INSERT INTO users (role, name, regno, class_id, gender, dob, phone, email, address, created_at) VALUES ('student', ?, ?, ?, ?, ?, ?, ?, ?, ?)", v.name, v.regno, v.class_id, v.gender, v.dob, v.phone, v.email, v.address, Date.now());
const needEditable = (ctx) => editable(ctx).length || forbidden('You can view students but not change them.');
route('GET', '/students/new', STAFFSIDE, (ctx) => { needEditable(ctx); return studentForm(ctx, { class_id: ctx.query.get('class') }); });
route('POST', '/students/new', STAFFSIDE, (ctx) => {
  needEditable(ctx); const { v, e } = readStudent(ctx);
  if (e) return { status: 422, body: studentForm(ctx, v, e) };
  return ctx.go(`/students/${insertStudent(v).lastInsertRowid}`, `${v.name} is added. Issue an activation code so they can sign in.`);
});

route('GET', '/students/export', STAFFSIDE, (ctx) => {
  const { classes, where, args } = studentQuery(ctx), byId = new Map(classes.map((c) => [c.id, className(c)]));
  const rows = all(`SELECT * FROM users WHERE ${where} ORDER BY class_id, name`, ...args);
  return { type: 'text/csv; charset=utf-8', headers: attachment(`students-${today()}.csv`), body: writeCsv([['Register number', 'Name', 'Class', 'Gender', 'Date of birth', 'Phone', 'Email', 'Address'], ...rows.map((r) => [r.regno, r.name, byId.get(r.class_id), r.gender, r.dob, r.phone, r.email, r.address])]) };
});

const COLS = { regno: /^(reg(ister|istration)?\.?\s*(no|number|num)?\.?|regno)$/i, name: /^(full |student )?name$/i, gender: /^(gender|sex)$/i, dob: /^(dob|date of birth|birth ?date)$/i, phone: /^(phone|mobile|mob)( ?(no|number))?\.?$/i, email: /^e-?mail/i, address: /^address$/i };
const importPage = (ctx, errors, problems = []) => page(ctx, 'Import students', html`${head('Import students', { back: ['/students', 'Students'], sub: 'Upload an Excel (.xlsx) or CSV file. Nothing is saved unless every row is correct.' })}${errorNote(errors)}<div class="split"><form method="post" action="/students/import" enctype="multipart/form-data" class="card form">
${field({ name: 'class_id', label: 'Add everyone to', value: ctx.form?.get('class_id'), options: editable(ctx).map((c) => [c.id, className(c)]) })}${field({ name: 'file', label: 'Spreadsheet', type: 'file', error: errors?.file, attrs: { required: true, accept: '.xlsx,.csv' } })}<div class="actions">${button('Import students', { kind: 'primary', ic: 'upload' })}</div></form>
<section class="card"><h2>Columns</h2><p>The first row must hold the headings. <b>Register number</b> and <b>Name</b> are required. Gender, Date of birth, Phone, Email and Address are optional.</p><p class="after">${link('/students/template', 'Download template', { ic: 'download' })}</p></section></div>
${problems.length ? html`<section class="card"><h2>Rows to fix</h2><ul class="rows">${problems.slice(0, 50).map((p) => html`<li><span>${p}</span></li>`)}</ul>${problems.length > 50 && html`<p class="soft">And ${problems.length - 50} more.</p>`}</section>` : ''}`);
route('GET', '/students/import', STAFFSIDE, (ctx) => { needEditable(ctx); return importPage(ctx); });
route('GET', '/students/template', STAFFSIDE, () => ({ type: 'text/csv; charset=utf-8', headers: attachment('students-template.csv'), body: writeCsv([['Register number', 'Name', 'Gender', 'Date of birth', 'Phone', 'Email', 'Address'], ['2026CS101', 'Example Student', 'female', '2008-04-21', '555 0100', 'example@example.com', '']]) }));
route('POST', '/students/import', { ...STAFFSIDE, upload: true }, async (ctx) => {
  needEditable(ctx);
  const fail = (e, p) => ({ status: 422, body: importPage(ctx, e, p) }), file = ctx.form.get('file'), cls = editable(ctx).find((c) => c.id === Number(ctx.f('class_id')));
  if (!cls) return fail({ _: 'Choose one of your classes.' });
  if (!file || typeof file === 'string' || !file.size) return fail({ file: 'Choose a spreadsheet.' });
  if (file.size > 5 * 1024 * 1024) return fail({ file: 'Choose a file smaller than 5 MB.' });
  let rows; try { rows = readSheet(Buffer.from(await file.arrayBuffer())); } catch { return fail({ file: 'That file couldn’t be read. Save it as .xlsx or .csv and try again.' }); }
  const heads = rows[0] || [], at = Object.fromEntries(Object.entries(COLS).map(([k, re]) => [k, heads.findIndex((h) => re.test(h))]));
  if (at.regno < 0 || at.name < 0) return fail({ file: 'The first row needs “Register number” and “Name” headings.' });
  if (rows.length < 2) return fail({ file: 'There are no students below the headings.' });
  if (rows.length > 5001) return fail({ file: 'Import at most 5,000 students at a time.' });
  const seen = new Set(), problems = [], list = rows.slice(1).map((r, i) => {
    const g = (k, max = 200) => at[k] < 0 ? '' : String(r[at[k]] ?? '').trim().slice(0, max), n = i + 2, bad = (m) => problems.push(`Row ${n}: ${m}`);
    const v = { class_id: cls.id, regno: g('regno', 40), name: g('name', 80), gender: g('gender').toLowerCase(), dob: g('dob'), phone: g('phone', 30), email: g('email'), address: g('address', 300) };
    v.gender = { m: 'male', f: 'female', o: 'other' }[v.gender] ?? v.gender;
    if (!v.name) bad('the name is missing.');
    if (!/^[\w/-]{2,30}$/.test(v.regno)) bad('the register number is missing or has unusual characters.');
    else if (seen.has(v.regno.toLowerCase())) bad(`register number ${v.regno} appears twice in the file.`);
    else if (get('SELECT 1 FROM users WHERE regno = ?', v.regno)) bad(`register number ${v.regno} already exists.`);
    seen.add(v.regno.toLowerCase());
    if (!GENDERS.some(([x]) => x === v.gender)) bad('gender should be female, male or other.');
    if (v.dob) { const d = parseDate(v.dob); if (!d || dobError(d)) bad('the date of birth isn’t valid. Use YYYY-MM-DD or DD/MM/YYYY.'); else v.dob = d; }
    for (const m of Object.values(contactErrors(v))) bad(m);
    return v;
  });
  if (problems.length) return fail({ _: `Nothing was imported. ${plural(problems.length, 'problem')} found.` }, problems);
  tx(() => list.forEach(insertStudent));
  return ctx.go(`/students?class=${cls.id}`, `${plural(list.length, 'student')} imported.`);
});

route('GET', '/students/:id', STAFFSIDE, (ctx) => {
  const s = studentFor(ctx.user, ctx.params.id), c = visibleClass(ctx.user, s.class_id), can = canEditStudents(ctx.user, c);
  return page(ctx, s.name, html`${head(s.name, { back: ['/students', 'Students'], sub: `${s.regno}, ${className(c)}`, actions: can && link(`/students/${s.id}/edit`, 'Edit', { ic: 'pencil' }) })}<div class="split"><section class="card"><div class="person">${avatar(s, 'big')}<div>${accountState(s)}</div></div><dl class="facts">${[['Register number', s.regno], ['Class', className(c)], ['Gender', GENDERS.find(([g]) => g === (s.gender || ''))?.[1]], ['Date of birth', plainDate(s.dob)], ['Phone', s.phone], ['Email', s.email], ['Address', s.address], ['Username', s.username]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v || '–'}</dd></div>`)}</dl></section>
${can && html`<section class="card"><h2>Account</h2>${s.password_hash ? html`<p class="soft">If the student forgot their password, reset it and give them the temporary one.</p>${post(`/users/${s.id}/reset`, button('Reset password', { ic: 'key-round', confirm: `Reset the password for ${s.name}? They’ll be signed out everywhere.` }))}` : html`<p class="soft">This student hasn’t activated their account yet.</p>${post('/students/bulk', html`<input type="hidden" name="ids" value="${s.id}">${button('Issue activation code', { name: 'do', value: 'codes', ic: 'key-round', kind: 'primary' })}`)}`}</section>`}</div>`);
});
route('GET', '/students/:id/edit', STAFFSIDE, (ctx) => { const s = studentFor(ctx.user, ctx.params.id); if (!canEditStudents(ctx.user, visibleClass(ctx.user, s.class_id))) forbidden(); return studentForm(ctx, s, null, s.id); });
route('POST', '/students/:id/edit', STAFFSIDE, (ctx) => {
  const s = studentFor(ctx.user, ctx.params.id); if (!canEditStudents(ctx.user, visibleClass(ctx.user, s.class_id))) forbidden();
  const { v, e } = readStudent(ctx, s.id);
  if (e) return { status: 422, body: studentForm(ctx, v, e, s.id) };
  run('UPDATE users SET name = ?, regno = ?, class_id = ?, gender = ?, dob = ?, phone = ?, email = ?, address = ? WHERE id = ?', v.name, v.regno, v.class_id, v.gender, v.dob, v.phone, v.email, v.address, s.id);
  return ctx.go(`/students/${s.id}`, 'Changes saved.');
});

// ---- Password resets, for students (by those who manage them) and staff (by administrators)
const secretPage = (ctx, u, password, back) => page(ctx, 'Temporary password', html`${head('Temporary password', { back })}<section class="card form"><p>Give these details to <b>${u.name}</b>. They’ll choose their own password when they first sign in.</p><dl class="facts"><div><dt>Username</dt><dd>${u.username}</dd></div><div><dt>Temporary password</dt><dd class="code">${password}</dd></div></dl>${note('warn', html`<p>This password is shown only once.</p>`)}</section>`);
const tempPassword = () => `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`;
route('POST', '/users/:id/reset', STAFFSIDE, async (ctx) => {
  const u = get('SELECT * FROM users WHERE id = ?', Number(ctx.params.id) || 0) ?? notFound();
  if (u.role === 'student') { studentFor(ctx.user, u.id); if (!canEditStudents(ctx.user, visibleClass(ctx.user, u.class_id))) forbidden(); } else if (ctx.user.role !== 'admin') forbidden();
  if (u.id === ctx.user.id) return ctx.go('/account/password', 'Change your own password here.', 'error');
  if (!u.username) return ctx.go(`/students/${u.id}`, 'This student hasn’t activated their account yet. Issue a code instead.', 'error');
  const p = tempPassword();
  run('UPDATE users SET password_hash = ?, must_change = 1 WHERE id = ?', await hashPassword(p), u.id); endAllSessions(u.id);
  return secretPage(ctx, u, p, u.role === 'student' ? [`/students/${u.id}`, 'Student'] : ['/staff', 'Staff & accounts']);
});

// ---- Staff and other accounts
const ADMIN = { roles: ['admin'] };
const TYPES = [...Object.entries(POSITIONS), ['canteen', 'Canteen account'], ['print', 'Print desk account'], ['admin', 'Administrator']];
const typeOf = (u) => u.role === 'staff' ? u.position : u.role;
route('GET', '/staff', ADMIN, (ctx) => {
  const q = (ctx.query.get('q') || '').trim().slice(0, 80);
  const rows = all(`SELECT u.*, d.name AS department FROM users u LEFT JOIN departments d ON d.id = u.department_id WHERE u.role <> 'student' AND (? = '' OR u.name LIKE ? ESCAPE '\\') ORDER BY u.active DESC, u.name`, q, like(q));
  return page(ctx, 'Staff & accounts', html`${head('Staff & accounts', { sub: 'Everyone who can sign in, apart from students.', actions: link('/staff/new', 'Add account', { kind: 'primary', ic: 'user-plus' }) })}<form class="filters" method="get" action="/staff">${field({ name: 'q', label: 'Search', type: 'search', value: q, attrs: { placeholder: 'Name' } })}${button('Search', { ic: 'search' })}</form>
${rows.length ? table([['Name', (r) => person(r, `/staff/${r.id}`, r.username), { main: true }], ['Role', (r) => r.role === 'staff' ? POSITIONS[r.position] : ROLES[r.role]], ['Department', (r) => r.department || '–'], ['Email', (r) => r.email || '–'], ['Account', accountState]], rows, 'Staff and accounts') : empty('briefcase', 'No one matches', 'Try a different name.')}`);
});
const staffForm = (ctx, v, errors, id) => page(ctx, id ? 'Edit account' : 'Add account', html`${head(id ? v.name || 'Edit account' : 'Add account', { back: ['/staff', 'Staff & accounts'] })}${errorNote(errors)}<div class="stack"><form method="post" action="${id ? `/staff/${id}` : '/staff/new'}" class="card form"><div class="grid2">
${field({ name: 'name', label: 'Full name', value: v.name, error: errors?.name, attrs: { required: true, maxlength: 80 } })}${field({ name: 'username', label: 'Username', value: v.username, error: errors?.username, attrs: { required: true, autocapitalize: 'none', autocomplete: 'off' } })}
${field({ name: 'type', label: 'Role', value: v.type, error: errors?.type, options: TYPES })}${field({ name: 'department_id', label: 'Department', value: v.department_id, error: errors?.department_id, options: [['', 'None'], ...all('SELECT id, name FROM departments ORDER BY name').map((d) => [d.id, d.name])] })}
${field({ name: 'email', label: 'Email', type: 'email', value: v.email, error: errors?.email })}${field({ name: 'phone', label: 'Phone', type: 'tel', value: v.phone, error: errors?.phone })}</div>${id && check({ name: 'active', label: 'Can sign in', checked: v.active, hint: 'Turn off when someone leaves. Their notes and records stay.' })}<div class="actions">${button(id ? 'Save changes' : 'Add account', { kind: 'primary' })}</div></form>
${id && id !== ctx.user.id && html`<section class="card"><h2>Password</h2><p class="soft">Creates a temporary password and signs them out everywhere.</p>${post(`/users/${id}/reset`, button('Reset password', { ic: 'key-round', confirm: `Reset the password for ${v.name}?` }))}</section>`}</div>`);
function readStaff(ctx, u) {
  const v = { name: ctx.f('name', 80), username: ctx.f('username', 40), type: ctx.f('type'), department_id: Number(ctx.f('department_id')) || null, email: ctx.f('email'), phone: ctx.f('phone', 30), active: u ? ctx.f('active') === '1' : true }, e = contactErrors(v);
  if (!v.name) e.name = 'Enter a name.';
  if (!/^[\w.-]{3,30}$/.test(v.username)) e.username = 'Use 3 to 30 letters, numbers, dots or dashes.';
  else if (get('SELECT 1 FROM users WHERE username = ? AND id <> ?', v.username, u?.id ?? 0)) e.username = 'That username is taken.';
  if (!TYPES.some(([t]) => t === v.type)) e.type = 'Choose a role.';
  if (v.department_id && !get('SELECT 1 FROM departments WHERE id = ?', v.department_id)) v.department_id = null;
  if (['hod', 'lecturer'].includes(v.type) && !v.department_id) e.department_id = 'Choose a department for this role.';
  if (u?.id === ctx.user.id && (v.type !== 'admin' || !v.active)) e._ = 'You can’t remove your own administrator access. Ask another administrator.';
  const staff = v.type in POSITIONS;
  return { v: { ...v, role: staff ? 'staff' : v.type, position: staff ? v.type : null }, e: Object.keys(e).length ? e : null };
}
route('GET', '/staff/new', ADMIN, (ctx) => staffForm(ctx, { type: 'lecturer' }));
route('POST', '/staff/new', ADMIN, async (ctx) => {
  const { v, e } = readStaff(ctx); if (e) return { status: 422, body: staffForm(ctx, v, e) };
  const p = tempPassword();
  run('INSERT INTO users (role, position, username, password_hash, must_change, name, email, phone, department_id, created_at) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?)', v.role, v.position, v.username, await hashPassword(p), v.name, v.email, v.phone, v.department_id, Date.now());
  return secretPage(ctx, v, p, ['/staff', 'Staff & accounts']);
});
const account = (id) => { const u = get("SELECT * FROM users WHERE id = ? AND role <> 'student'", Number(id) || 0) ?? notFound('We couldn’t find that account.'); return { ...u, type: typeOf(u) }; };
route('GET', '/staff/:id', ADMIN, (ctx) => { const u = account(ctx.params.id); return staffForm(ctx, u, null, u.id); });
route('POST', '/staff/:id', ADMIN, (ctx) => {
  const u = account(ctx.params.id), { v, e } = readStaff(ctx, u);
  if (e) return { status: 422, body: staffForm(ctx, v, e, u.id) };
  tx(() => {
    run('UPDATE users SET role = ?, position = ?, username = ?, name = ?, email = ?, phone = ?, department_id = ?, active = ? WHERE id = ?', v.role, v.position, v.username, v.name, v.email, v.phone, v.department_id, v.active ? 1 : 0, u.id);
    if (v.role !== 'staff') { run('UPDATE subjects SET staff_id = NULL WHERE staff_id = ?', u.id); run('UPDATE classes SET guide_id = NULL WHERE guide_id = ?', u.id); }
    if (!v.active) endAllSessions(u.id);
  });
  return ctx.go('/staff', `${v.name}’s account is saved.`);
});
