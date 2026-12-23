import { route, notFound } from '../http.js';
import { html } from '../html.js';
import { saveSettings, wipe, val } from '../db.js';
import { page, head, field, button, link, errorNote, check, note, mediaUrl } from '../ui.js';
import { saveImage, remove, removeAll } from '../storage.js';
import { hashPassword, createSession } from '../auth.js';
import { adminFields, readAdmin, createAdmin } from './account.js';
import { toMajor, toMinor } from '../format.js';

const ADMIN = { roles: ['admin'] };
const RATES = [['mono_single', 'Black and white, one-sided (per page)'], ['mono_double', 'Black and white, two-sided or compact (per sheet)'], ['color_single', 'Colour, one-sided (per page)'], ['color_double', 'Colour, two-sided or compact (per sheet)']];
const LOCALES = [['en-IN', 'English (India)'], ['en-GB', 'English (United Kingdom)'], ['en-US', 'English (United States)'], ['en-AU', 'English (Australia)'], ['en-CA', 'English (Canada)'], ['en-ZA', 'English (South Africa)'], ['en-SG', 'English (Singapore)']];
const ZONES = Intl.supportedValuesOf('timeZone'), CURRENCIES = Intl.supportedValuesOf('currency');

const form = (action, title, body, upload) => html`<form method="post" action="/settings/${action}"${upload && html` enctype="multipart/form-data"`} class="card form"><h2>${title}</h2>${body}<div class="actions">${button('Save', { kind: 'primary' })}</div></form>`;
const show = (ctx, errors, over = {}) => { const s = { ...ctx.settings, ...Object.fromEntries(RATES.map(([k]) => [k, toMajor(+ctx.settings[k])])), ...over }, e = errors || {}; return page(ctx, 'Settings', html`${head('Settings')}${errorNote(errors)}<div class="cols">
${form('identity', 'Name and branding', html`<div class="grid2">${field({ name: 'name', label: 'College or portal name', value: s.name, error: e.name, attrs: { required: true, maxlength: 60 } })}${field({ name: 'tagline', label: 'Tagline', value: s.tagline, attrs: { maxlength: 120 } })}${field({ name: 'contact_email', label: 'Help email', type: 'email', value: s.contact_email, error: e.contact_email })}${field({ name: 'contact_phone', label: 'Help phone', type: 'tel', value: s.contact_phone })}</div>${field({ name: 'accent', label: 'Brand colour', type: 'color', value: s.accent, error: e.accent, attrs: { required: true }, hint: 'Used for buttons and highlights. Choose a fairly dark colour so links stay readable.' })}${s.logo && html`<div class="person"><img src="${mediaUrl(s.logo)}" alt="Current logo" width="56" height="56">${check({ name: 'nologo', label: 'Remove the logo' })}</div>`}${field({ name: 'logo', label: 'Logo', type: 'file', error: e.logo, hint: 'Square PNG, JPG or WebP.', attrs: { accept: 'image/png,image/jpeg,image/webp', 'data-shrink': 256 } })}`, true)}
${form('region', 'Region', html`<div class="grid2">${field({ name: 'timezone', label: 'Time zone', value: s.timezone, options: [...new Set([s.timezone, ...ZONES])].map((z) => [z, z.replaceAll('_', ' ')]) })}${field({ name: 'locale', label: 'Date and number style', value: s.locale, options: LOCALES })}${field({ name: 'currency', label: 'Currency', value: s.currency, options: CURRENCIES.map((c) => [c, c]) })}</div><p class="hint">Changing the currency doesn’t convert existing prices.</p>`)}
${form('term', 'Academic year', html`<div class="grid2">${field({ name: 'term', label: 'Current semester', value: s.term, attrs: { maxlength: 40 } })}${field({ name: 'term_start', label: 'Starts', type: 'date', value: s.term_start })}${field({ name: 'term_end', label: 'Ends', type: 'date', value: s.term_end, error: e.term_end })}</div>`)}
${form('options', 'Options', html`<p class="soft">Turn whole parts of the portal on or off under <a href="/modules">Modules</a>.</p><div>${check({ name: 'staff_edit_students', label: 'Let staff edit students', hint: 'Heads of department and class guides can add and change students in their classes.', checked: s.staff_edit_students === '1' })}${check({ name: 'online_payments', label: 'Demo online payments', hint: 'Shows a simulated payment screen. Leave this off in real use until a payment provider is connected.', checked: s.online_payments === 'demo' })}</div>`)}
${form('rates', `Print prices (${s.currency})`, html`<div class="grid2">${RATES.map(([k, l]) => field({ name: k, label: l, value: s[k], error: e[k], attrs: { required: true, inputmode: 'decimal' } }))}</div>`)}
<section class="card"><h2>Start fresh</h2><p class="soft">Remove all people, orders and files, and begin with an empty portal.</p><p class="after">${link('/settings/start-fresh', 'Start fresh', { kind: 'danger', ic: 'trash-2' })}</p></section></div>`); };
route('GET', '/settings', ADMIN, (ctx) => show(ctx));

const SAVE = {
  async identity(ctx) {
    const v = { name: ctx.f('name', 60), tagline: ctx.f('tagline', 120), contact_email: ctx.f('contact_email'), contact_phone: ctx.f('contact_phone', 30), accent: ctx.f('accent', 7).toLowerCase() }, e = {};
    if (!v.name) e.name = 'Enter a name.'; if (v.contact_email && !/^[^\s@]+@[^\s@]+$/.test(v.contact_email)) e.contact_email = 'Enter an email like office@example.com.'; if (!/^#[0-9a-f]{6}$/.test(v.accent)) { e.accent = 'Choose a colour.'; v.accent = ctx.settings.accent; }
    const img = Object.keys(e).length ? {} : await saveImage(ctx.form.get('logo')); if (img.error) e.logo = img.error;
    if (Object.keys(e).length) return [v, e];
    if (img.key || ctx.f('nologo')) { remove(ctx.settings.logo); v.logo = img.key || ''; }
    return [v];
  },
  region(ctx) { const v = { timezone: ctx.f('timezone'), locale: ctx.f('locale'), currency: ctx.f('currency') }; let zone = true; try { new Intl.DateTimeFormat('en', { timeZone: v.timezone }); } catch { zone = false; } return zone && LOCALES.some(([l]) => l === v.locale) && CURRENCIES.includes(v.currency) ? [v] : [{}, { _: 'Choose a time zone, style and currency from the lists.' }]; },
  term(ctx) { const v = { term: ctx.f('term', 40), term_start: ctx.f('term_start', 10), term_end: ctx.f('term_end', 10) }; return v.term_start && v.term_end && v.term_end <= v.term_start ? [v, { term_end: 'The end must come after the start.' }] : [v]; },
  options(ctx) { return [{ staff_edit_students: ctx.f('staff_edit_students') ? '1' : '0', online_payments: ctx.f('online_payments') ? 'demo' : 'off' }]; },
  rates(ctx) { const v = {}, e = {}; for (const [k] of RATES) { v[k] = toMinor(ctx.f(k, 12)); if (!(v[k] >= 0)) e[k] = 'Enter a price, such as 1.50.'; } return Object.keys(e).length ? [Object.fromEntries(RATES.map(([k]) => [k, ctx.f(k, 12)])), e] : [v]; },
};
const freshPage = (ctx, v = {}, errors) => page(ctx, 'Start fresh', html`${head('Start fresh', { back: ['/settings', 'Settings'], sub: 'Empties the portal and creates your own administrator account.' })}${errorNote(errors)}${note('bad', html`<p>This permanently deletes ${val('SELECT count(*) FROM users')} accounts and every class, note, order, complaint and election, along with all uploaded files. It can’t be undone.</p>`)}<form method="post" action="/settings/start-fresh" class="card form">${field({ name: 'portal', label: 'College or portal name', value: v.portal, error: errors?.portal, attrs: { required: true, maxlength: 60 } })}${adminFields(v, errors)}${field({ name: 'sure', label: 'Type DELETE to confirm', error: errors?.sure, attrs: { required: true, autocomplete: 'off' } })}<div class="actions">${button('Delete everything and start fresh', { danger: true, kind: 'primary' })}</div></form>`);
route('GET', '/settings/start-fresh', ADMIN, (ctx) => freshPage(ctx));
route('POST', '/settings/start-fresh', ADMIN, async (ctx) => {
  const { v, password, e: bad } = readAdmin(ctx), e = bad || {};
  if (ctx.f('sure') !== 'DELETE') e.sure = 'Type DELETE in capital letters.';
  if (Object.keys(e).length) return { status: 422, body: freshPage(ctx, v, e) };
  const hash = await hashPassword(password), { locale, timezone, currency, accent } = ctx.settings;
  wipe(); await removeAll();
  // The demo payment screen stays off until someone turns it on or connects a provider.
  saveSettings({ name: v.portal, tagline: '', contact_email: '', locale, timezone, currency, accent, demo: '0', online_payments: 'off' });
  ctx.cookie('sid', createSession(createAdmin(v, hash)));
  return ctx.go('/', 'Your portal is empty and ready. Start by adding departments and classes.');
});
route('POST', '/settings/:section', { ...ADMIN, upload: true }, async (ctx) => {
  if (!Object.hasOwn(SAVE, ctx.params.section)) notFound();
  const [v, e] = await SAVE[ctx.params.section](ctx);
  if (e) return { status: 422, body: show(ctx, e, v) };
  saveSettings(v); return ctx.go('/settings', 'Settings saved.');
});
