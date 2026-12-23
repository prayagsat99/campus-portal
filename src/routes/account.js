import { route, forbidden } from '../http.js';
import { html } from '../html.js';
import { get, run, settings, saveSettings } from '../db.js';
import { plain, page, head, field, button, link, errorNote, note, post, avatar, POSITIONS, ROLES, className } from '../ui.js';
import { createSession, endSession, endAllSessions, verifyPassword, hashPassword, passwordProblem, limiter, sha, cleanCode } from '../auth.js';
import { saveImage, remove, open } from '../storage.js';
import { plainDate } from '../format.js';

const perUser = limiter(8, 15 * 60e3), perIp = limiter(60, 15 * 60e3), demoLogins = limiter(300, 15 * 60e3);
const signIn = (ctx, user, to = '/', msg) => { endSession(ctx.token); ctx.cookie('sid', createSession(user.id)); return ctx.go(to, msg); };
/** Only ever redirect inside this site. */
const safeNext = (n) => /^\/(?![/\\])[^\\\r\n]*$/.test(n || '') ? n : '/';

const DEMO = [['admin', 'Administrator'], ['principal', 'Principal'], ['hod', 'Head of department'], ['lecturer', 'Lecturer'], ['student', 'Student'], ['canteen', 'Canteen'], ['print', 'Print desk'], ['facilities', 'Facilities']];

const loginPage = (ctx, v = {}, errors) => plain(ctx, 'Sign in', html`<h1>Sign in</h1><p>${ctx.settings.tagline}</p>${errorNote(errors)}
<form method="post" action="/login" class="form"><input type="hidden" name="next" value="${v.next}">
${field({ name: 'username', label: 'Username', value: v.username, attrs: { required: true, autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' } })}
${field({ name: 'password', label: 'Password', type: 'password', attrs: { required: true, autocomplete: 'current-password' } })}
${button('Sign in', { kind: 'primary wide' })}</form>
<p class="after">New student? <a href="/register">Activate your account</a>. Forgot your password? Ask the college office for a new one.</p>
${ctx.settings.demo === '1' && html`<section class="demo-logins"><h2>Look around the demo</h2><p>Choose a role to sign in with sample data.</p>${post('/demo-login', DEMO.map(([k, l]) => button(l, { name: 'as', value: k, kind: 'small' })))}</section>`}`);

route('GET', '/login', { open: true }, (ctx) => ctx.user ? ctx.go('/') : loginPage(ctx, { next: ctx.query.get('next') }));
route('POST', '/login', { open: true }, async (ctx) => {
  const username = ctx.f('username', 80), password = String(ctx.form.get('password') || '').slice(0, 300), key = `${username.toLowerCase()}|${ctx.ip}`, next = ctx.f('next', 500);
  const fail = (msg, status = 422) => ({ status, body: loginPage(ctx, { username, next }, { _: msg }) });
  if (perUser.blocked(key) || perIp.blocked(ctx.ip)) return fail('Too many attempts. Please wait 15 minutes and try again.', 429);
  perUser.hit(key); perIp.hit(ctx.ip);
  const user = get('SELECT * FROM users WHERE username = ? AND active = 1', username);
  if (!await verifyPassword(password, user?.password_hash)) return fail('That username and password don’t match.');
  perUser.clear(key); perIp.undo(ctx.ip); // a whole campus can share one address, so only failures count
  return signIn(ctx, user, safeNext(next));
});
route('POST', '/demo-login', { open: true }, (ctx) => {
  if (ctx.settings.demo !== '1') forbidden('Demo sign-in is switched off.');
  if (demoLogins.blocked(ctx.ip)) return ctx.go('/login', 'Too many demo sign-ins from your network. Please wait a few minutes.', 'error');
  demoLogins.hit(ctx.ip);
  const name = DEMO.find(([k]) => k === ctx.f('as'))?.[0];
  const user = name && get('SELECT * FROM users WHERE username = ? AND active = 1', name);
  return user ? signIn(ctx, user) : ctx.go('/login', 'That demo account is no longer available.', 'error');
});
route('POST', '/logout', {}, (ctx) => { endSession(ctx.token); ctx.cookie('sid', '', 0); return ctx.go('/login', 'You’re signed out.'); });

// ---- Student activation: the office hands out a one-time code, which replaces the need for SMS.
const registerPage = (ctx, v = {}, errors) => plain(ctx, 'Activate your account', html`<h1>Activate your account</h1><p>Use the register number and activation code you got from your class guide or the college office.</p>${errorNote(errors)}
${ctx.settings.demo === '1' && note('info', html`<p>Demo: try register number <b>DEMO100</b> with code <b>TRYCAMPUS</b>.</p>`)}
<form method="post" action="/register" class="form">
${field({ name: 'regno', label: 'Register number', value: v.regno, error: errors?.regno, attrs: { required: true, autocapitalize: 'characters', autocomplete: 'off' } })}
${field({ name: 'code', label: 'Activation code', value: v.code, attrs: { required: true, autocapitalize: 'characters', autocomplete: 'one-time-code' } })}
${field({ name: 'username', label: 'Choose a username', value: v.username, error: errors?.username, hint: '3 to 30 letters, numbers, dots or dashes.', attrs: { required: true, autocapitalize: 'none', autocomplete: 'username' } })}
${field({ name: 'password', label: 'Choose a password', type: 'password', error: errors?.password, hint: 'At least 8 characters.', attrs: { required: true, minlength: 8, autocomplete: 'new-password' } })}
${field({ name: 'confirm', label: 'Type the password again', type: 'password', error: errors?.confirm, attrs: { required: true, autocomplete: 'new-password' } })}
${button('Activate account', { kind: 'primary wide' })}</form><p class="after">Already activated? <a href="/login">Sign in</a></p>`);
route('GET', '/register', { open: true }, (ctx) => registerPage(ctx));
route('POST', '/register', { open: true }, async (ctx) => {
  const v = { regno: ctx.f('regno', 40), code: ctx.f('code', 40), username: ctx.f('username', 40) }, password = String(ctx.form.get('password') || '');
  const key = `${v.regno.toLowerCase()}|${ctx.ip}`;
  if (perUser.blocked(key) || perIp.blocked(ctx.ip)) return { status: 429, body: registerPage(ctx, v, { _: 'Too many attempts. Please wait 15 minutes and try again.' }) };
  const e = {}, u = get("SELECT * FROM users WHERE regno = ? AND role = 'student' AND active = 1", v.regno);
  if (!u?.activation_hash || u.activation_expires < Date.now() || u.activation_hash !== sha(cleanCode(v.code))) { perUser.hit(key); perIp.hit(ctx.ip); e._ = 'That register number and code don’t match, or the code has expired. Ask for a new code if you need one.'; }
  if (!/^[\w.-]{3,30}$/.test(v.username)) e.username = 'Use 3 to 30 letters, numbers, dots or dashes.';
  const p = passwordProblem(password, v); if (p) e.password = p;
  if (password !== ctx.form.get('confirm')) e.confirm = 'The two passwords don’t match.';
  // Only someone holding a valid code learns whether a username is taken.
  if (!e._ && get('SELECT 1 FROM users WHERE username = ? AND id <> ?', v.username, u.id)) e.username = 'That username is taken.';
  if (Object.keys(e).length) return { status: 422, body: registerPage(ctx, v, e) };
  const hash = await hashPassword(password);
  try {
    if (!run('UPDATE users SET username = ?, password_hash = ?, must_change = 0, activation_hash = NULL, activation_expires = NULL WHERE id = ? AND activation_hash = ?', v.username, hash, u.id, u.activation_hash).changes) return ctx.go('/login', 'That account has already been activated.', 'error');
  } catch (err) { if (/UNIQUE/.test(err.message)) return { status: 422, body: registerPage(ctx, v, { username: 'That username is taken.' }) }; throw err; }
  return signIn(ctx, u, '/', `Welcome, ${u.name}. Your account is ready.`);
});

// ---- First run on an empty database
const setupPage = (ctx, v = {}, errors) => plain(ctx, 'Set up your portal', html`<h1>Set up your portal</h1><p>Create the first administrator account.</p>${errorNote(errors)}<form method="post" action="/setup" class="form"><input type="hidden" name="key" value="${v.key}">
${field({ name: 'portal', label: 'College or portal name', value: v.portal, error: errors?.portal, attrs: { required: true, maxlength: 60 } })}${adminFields(v, errors)}${button('Create portal', { kind: 'primary wide' })}</form>`);
export const adminFields = (v, errors) => html`${field({ name: 'name', label: 'Your name', value: v.name, error: errors?.name, attrs: { required: true, autocomplete: 'name' } })}
${field({ name: 'username', label: 'Administrator username', value: v.username, error: errors?.username, attrs: { required: true, autocapitalize: 'none', autocomplete: 'username' } })}
${field({ name: 'password', label: 'Password', type: 'password', error: errors?.password, hint: 'At least 8 characters.', attrs: { required: true, minlength: 8, autocomplete: 'new-password' } })}`;
export function readAdmin(ctx) {
  const v = { portal: ctx.f('portal', 60), name: ctx.f('name', 80), username: ctx.f('username', 40), key: ctx.f('key', 100) }, password = String(ctx.form.get('password') || ''), e = {};
  if (!v.portal) e.portal = 'Enter a name for the portal.';
  if (!v.name) e.name = 'Enter your name.';
  if (!/^[\w.-]{3,30}$/.test(v.username)) e.username = 'Use 3 to 30 letters, numbers, dots or dashes.';
  const p = passwordProblem(password, v); if (p) e.password = p;
  return { v, password, e: Object.keys(e).length ? e : null };
}
export const createAdmin = (v, hash) => Number(run("INSERT INTO users (role, username, password_hash, name, created_at) VALUES ('admin', ?, ?, ?, ?)", v.username, hash, v.name, Date.now()).lastInsertRowid);
const setupOpen = (key) => settings().setup_hash && sha(key || '') === settings().setup_hash && !get('SELECT 1 FROM users LIMIT 1');
route('GET', '/setup', { open: true }, (ctx) => setupOpen(ctx.query.get('key')) ? setupPage(ctx, { key: ctx.query.get('key') }) : forbidden('This setup link isn’t valid. Use the link printed in the server console.'));
route('POST', '/setup', { open: true }, async (ctx) => {
  const { v, password, e } = readAdmin(ctx);
  if (!setupOpen(v.key)) forbidden('This setup link isn’t valid.');
  if (e) return { status: 422, body: setupPage(ctx, v, e) };
  const hash = await hashPassword(password);
  if (!setupOpen(v.key)) forbidden('This portal is already set up.');
  const id = createAdmin(v, hash);
  saveSettings({ name: v.portal, setup_hash: '', online_payments: 'off' });
  return signIn(ctx, { id }, '/', 'Your portal is ready. Start by adding departments and classes.');
});

// ---- Own account
const accountPage = (ctx, errors, v = ctx.user) => { const u = ctx.user; return page(ctx, 'Your account', html`${head('Your account')}${errorNote(errors)}<div class="split"><div class="stack">
<form method="post" action="/account" enctype="multipart/form-data" class="card form"><h2>Contact details</h2><div class="person">${avatar(u, 'big')}${field({ name: 'photo', label: 'Profile picture', type: 'file', error: errors?.photo, attrs: { accept: 'image/png,image/jpeg,image/webp', 'data-shrink': 320 } })}</div>
<div class="grid2">${field({ name: 'email', label: 'Email', type: 'email', value: v.email, error: errors?.email, attrs: { autocomplete: 'email' } })}${field({ name: 'phone', label: 'Phone', type: 'tel', value: v.phone, error: errors?.phone, attrs: { autocomplete: 'tel' } })}</div>
${field({ name: 'address', label: 'Address', type: 'textarea', rows: 2, value: v.address, attrs: { autocomplete: 'street-address' } })}<div class="actions">${button('Save details', { kind: 'primary' })}</div></form></div>
<div class="stack"><section class="card"><h2>${u.name}</h2><dl class="facts"><div><dt>Role</dt><dd>${u.role === 'staff' ? POSITIONS[u.position] : ROLES[u.role]}</dd></div><div><dt>Username</dt><dd>${u.username}</dd></div>${u.regno && html`<div><dt>Register number</dt><dd>${u.regno}</dd></div>`}${u.class_name && html`<div><dt>Class</dt><dd>${className({ name: u.class_name, year: u.class_year, section: u.class_section })}</dd></div>`}${u.dob && html`<div><dt>Date of birth</dt><dd>${plainDate(u.dob)}</dd></div>`}</dl></section>
<section class="card"><h2>Security</h2><div class="actions">${link('/account/password', 'Change password', { ic: 'key-round' })}${post('/logout', button('Sign out', { ic: 'log-out', kind: 'quiet' }))}</div></section></div></div>`); };
route('GET', '/account', {}, (ctx) => accountPage(ctx));
export const contactErrors = (v) => { const e = {}; if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'Enter an email like name@example.com.'; if (v.phone && !/^[+\d][\d\s()-]{5,19}$/.test(v.phone)) e.phone = 'Enter a phone number using digits, spaces and dashes.'; return e; };
route('POST', '/account', { upload: true }, async (ctx) => {
  const v = { email: ctx.f('email'), phone: ctx.f('phone', 30), address: ctx.f('address', 300) }, e = contactErrors(v);
  if (Object.keys(e).length) return { status: 422, body: accountPage(ctx, e, v) };
  const img = await saveImage(ctx.form.get('photo'));
  if (img.error) return { status: 422, body: accountPage(ctx, { photo: img.error }, v) };
  run('UPDATE users SET email = ?, phone = ?, address = ?, photo = coalesce(?, photo) WHERE id = ?', v.email, v.phone, v.address, img.key ?? null, ctx.user.id);
  if (img.key) remove(ctx.user.photo);
  return ctx.go('/account', 'Your details are saved.');
});

const passwordPage = (ctx, errors) => page(ctx, 'Change password', html`${head('Change password', { back: ctx.user.must_change ? null : ['/account', 'Your account'], sub: ctx.user.must_change ? 'You signed in with a temporary password. Choose your own to continue.' : '' })}${errorNote(errors)}<form method="post" action="/account/password" class="card form">
${field({ name: 'current', label: 'Current password', type: 'password', error: errors?.current, attrs: { required: true, autocomplete: 'current-password' } })}${field({ name: 'password', label: 'New password', type: 'password', error: errors?.password, hint: 'At least 8 characters.', attrs: { required: true, minlength: 8, autocomplete: 'new-password' } })}${field({ name: 'confirm', label: 'Type the new password again', type: 'password', error: errors?.confirm, attrs: { required: true, autocomplete: 'new-password' } })}<div class="actions">${button('Change password', { kind: 'primary' })}</div></form>`);
route('GET', '/account/password', {}, (ctx) => passwordPage(ctx));
route('POST', '/account/password', {}, async (ctx) => {
  const g = (k) => String(ctx.form.get(k) || '').slice(0, 300), key = `pw|${ctx.user.id}`, e = {};
  if (perUser.blocked(key)) return { status: 429, body: passwordPage(ctx, { _: 'Too many attempts. Please wait 15 minutes and try again.' }) };
  if (!await verifyPassword(g('current'), ctx.user.password_hash)) { perUser.hit(key); e.current = 'That isn’t your current password.'; }
  const p = passwordProblem(g('password'), ctx.user); if (p) e.password = p; else if (g('password') === g('current')) e.password = 'Choose a password you aren’t using now.';
  if (g('password') !== g('confirm')) e.confirm = 'The two passwords don’t match.';
  if (Object.keys(e).length) return { status: 422, body: passwordPage(ctx, e) };
  run('UPDATE users SET password_hash = ?, must_change = 0 WHERE id = ?', await hashPassword(g('password')), ctx.user.id);
  endAllSessions(ctx.user.id, ctx.token);
  return ctx.go('/account', 'Your password is changed. Other devices have been signed out.');
});

// Pictures only. Note files have their own, permission-checked download route.
route('GET', '/media/:key', { open: true }, (ctx) => {
  if (!/\.(webp|png|jpg)$/.test(ctx.params.key)) forbidden();
  if (!ctx.user && ctx.params.key !== ctx.settings.logo) forbidden();
  return open(ctx.params.key, {}, 'private, max-age=31536000, immutable');
});
