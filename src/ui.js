import { html, raw } from './html.js';
import { asset, brandStyle } from './http.js';
import { initials } from './format.js';
import { config } from './config.js';
import { moduleOn } from './db.js';

export const icon = (name) => html`<svg class="icon" aria-hidden="true"><use href="${asset('icons.svg')}#${name}"/></svg>`;
export const flag = (on, name) => on ? raw(` ${name}`) : '';
export const mediaUrl = (key) => key ? key.startsWith('demo:') ? asset(`img/menu/${key.slice(5)}`) : `/media/${key}` : '';
export const avatar = (u, cls = '') => u.photo ? html`<img class="avatar ${cls}" src="${mediaUrl(u.photo)}" alt="" width="40" height="40">` : html`<span class="avatar ${cls}" aria-hidden="true">${initials(u.name)}</span>`;
export const className = (c) => `${c.name} Year ${c.year} ${c.section}`;
export const POSITIONS = { lecturer: 'Lecturer', hod: 'Head of department', principal: 'Principal', facilities: 'Facilities manager' };
export const ROLES = { admin: 'Administrator', staff: 'Staff', canteen: 'Canteen', print: 'Print desk', student: 'Student' };

const STATUS = {
  unpaid: ['Awaiting payment', 'warn'], queued: ['Being prepared', 'info'], ready: ['Ready to collect', 'good'], collected: ['Collected', 'mute'], cancelled: ['Cancelled', 'mute'],
  open: ['Open', 'warn'], review: ['In review', 'info'], resolved: ['Resolved', 'good'],
};
export const badge = (text, tone = 'mute') => html`<span class="badge ${tone}">${text}</span>`;
export const status = (s) => badge(...STATUS[s]);

export const button = (label, { kind = '', ic, name, value, confirm, danger } = {}) => html`<button class="btn ${kind}${danger ? ' danger' : ''}"${name && html` name="${name}" value="${value ?? ''}"`}${confirm && html` data-confirm="${confirm}"`}>${ic && icon(ic)}${label}</button>`;
export const link = (href, label, { kind = '', ic } = {}) => html`<a class="btn ${kind}" href="${href}">${ic && icon(ic)}${label}</a>`;
export const post = (action, body, cls = '') => html`<form method="post" action="${action}" class="${cls}">${body}</form>`;

let uid = 0;
/** One labelled form control. Extra attributes are passed through `attrs`. */
export function field({ name, label, type = 'text', value = '', error, hint, options, attrs = {}, rows }) {
  const id = `f${uid = (uid + 1) % 1e6}`;
  const described = [hint && `${id}h`, error && `${id}e`].filter(Boolean).join(' ');
  const extra = html`${Object.entries(attrs).filter(([, v]) => v !== false && v != null).map(([k, v]) => v === true ? html` ${raw(k)}` : html` ${raw(k)}="${v}"`)}${described && html` aria-describedby="${described}"`}${error && raw(' aria-invalid="true"')}`;
  const control = options ? html`<select id="${id}" name="${name}"${extra}>${options.map(([v, l]) => html`<option value="${v}"${flag(String(v) === String(value ?? ''), 'selected')}>${l}</option>`)}</select>`
    : type === 'textarea' ? html`<textarea id="${id}" name="${name}" rows="${rows || 4}"${extra}>${value}</textarea>`
    : html`<input id="${id}" name="${name}" type="${type}"${type !== 'file' && type !== 'password' && html` value="${value}"`}${extra}>`;
  return html`<div class="field"><label for="${id}">${label}${!attrs.required && !options && !['file', 'search'].includes(type) && !attrs.readonly && html` <span class="opt">optional</span>`}</label>${control}${hint && html`<p class="hint" id="${id}h">${hint}</p>`}${error && html`<p class="error" id="${id}e">${icon('circle-alert')}${error}</p>`}</div>`;
}
export const check = ({ name, label, checked, hint, value = '1' }) => html`<label class="check"><input type="checkbox" name="${name}" value="${value}"${flag(checked, 'checked')}><span>${label}${hint && html`<small>${hint}</small>`}</span></label>`;
export const errorNote = (errors) => errors && Object.keys(errors).length ? html`<div class="note bad" role="alert">${icon('circle-alert')}<p>${errors._ || 'Please fix the highlighted fields and try again.'}</p></div>` : '';
export const note = (tone, body) => html`<div class="note ${tone}">${icon(tone === 'warn' || tone === 'bad' ? 'circle-alert' : 'info')}<div>${body}</div></div>`;

/** A table that turns into stacked cards on phones. cols: [label, cell, {num, main, act}] */
export const table = (cols, rows, caption) => html`<div class="table-wrap"><table><caption class="sr">${caption}</caption><thead><tr>${cols.map(([l, , o]) => html`<th scope="col"${o?.num && raw(' class="num"')}>${o?.act ? html`<span class="sr">${l}</span>` : l}</th>`)}</tr></thead><tbody>${rows.map((r) => html`<tr>${cols.map(([l, cell, o]) => html`<td class="${o?.num ? 'num' : ''}${o?.main ? ' main' : ''}${o?.act ? ' act' : ''}"${!o?.act && !o?.main && typeof l === 'string' && html` data-label="${l}"`}>${cell(r)}</td>`)}</tr>`)}</tbody></table></div>`;
export const empty = (ic, title, text, action) => html`<div class="empty">${icon(ic)}<h2>${title}</h2><p>${text}</p>${action}</div>`;

export const PAGE = 25;
export const pageOf = (ctx) => Math.min(1e5, Math.max(1, parseInt(ctx.query.get('page'), 10) || 1));
export function pager(ctx, total, size = PAGE) {
  const page = pageOf(ctx), last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return '';
  const to = (p) => { const q = new URLSearchParams(ctx.query); q.set('page', p); return `?${q}`; };
  return html`<nav class="pager" aria-label="Pages">${page > 1 ? link(to(page - 1), 'Previous', { ic: 'chevron-left', kind: 'quiet' }) : html`<span></span>`}<span>Page ${page} of ${last}</span>${page < last ? html`<a class="btn quiet" href="${to(page + 1)}">Next${icon('chevron-right')}</a>` : html`<span></span>`}</nav>`;
}
export const tabs = (items, current) => html`<nav class="tabs" aria-label="Filter">${items.map(([href, label, key, n]) => html`<a href="${href}"${key === current && raw(' aria-current="page"')}>${label}${n != null && html`<b>${n}</b>`}</a>`)}</nav>`;
export const head = (title, { sub, actions, back } = {}) => html`<header class="page-head">${back && html`<a class="back" href="${back[0]}">${icon('arrow-left')}${back[1]}</a>`}<div><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div>${actions && html`<div class="actions">${actions}</div>`}</header>`;

function navFor(u, s) {
  const on = (m) => moduleOn(m, s), L = [];
  const add = (href, label, ic, group = '') => L.push({ href, label, ic, group });
  const { role, position } = u;
  if (role !== 'print' || !on('printing')) add('/', 'Home', 'layout-dashboard');
  if (role === 'admin' || role === 'staff') {
    add('/students', 'Students', 'graduation-cap', 'People');
    if (role === 'admin') add('/staff', 'Staff & accounts', 'briefcase', 'People');
    add('/classes', 'Classes & subjects', 'building-2', 'People');
  }
  if (on('notes') && ['admin', 'staff', 'student'].includes(role)) add('/notes', 'Notes', 'book-open', 'Study');
  if (on('printing')) {
    if (role === 'student') add('/prints', 'My prints', 'printer', 'Study');
    if (role === 'admin' || role === 'print') add('/print-desk', 'Print desk', 'printer', 'Study');
  }
  if (on('canteen')) {
    if (role === 'student' || role === 'staff') { add('/canteen', 'Canteen', 'utensils', 'Campus'); add('/orders', 'My orders', 'receipt', 'Campus'); }
    if (role === 'admin' || role === 'canteen') { add('/kitchen', 'Canteen orders', 'receipt', 'Campus'); add('/menu', 'Menu', 'utensils', 'Campus'); }
  }
  if (on('complaints') && (role === 'student' || role === 'admin' || (role === 'staff' && position !== 'lecturer'))) add('/complaints', 'Complaints', 'message-square', 'Campus');
  if (on('elections') && ['admin', 'staff', 'student'].includes(role)) add('/elections', 'Elections', 'vote', 'Campus');
  if (role === 'admin') { add('/modules', 'Modules', 'toggle-right', 'Portal'); add('/settings', 'Settings', 'settings', 'Portal'); }
  return L;
}

const doc = (ctx, title, body, cls) => html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title === ctx.settings.name ? title : `${title} · ${ctx.settings.name}`}</title>
<meta name="robots" content="noindex"><meta name="theme-color" content="${ctx.settings.accent}">
<link rel="preload" href="${asset('fonts/sans-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<style>${raw(brandStyle().css)}</style><link rel="stylesheet" href="${asset('app.css')}">
<link rel="icon" href="${ctx.settings.logo ? mediaUrl(ctx.settings.logo) : asset('favicon.svg')}">
<script type="module" src="${asset('app.js')}"></script></head><body class="${cls}">${body}</body></html>`;

/** Shown on every page of a public demo (PUBLIC_DEMO=true). */
const demoNote = (ctx) => config.publicDemo && html`<div class="demo-bar">${icon('info')}<p>This demo is your own private copy, deleted after 30 minutes without use and after 3 hours at the latest. Please don’t enter real personal details.${config.siteUrl && html` <a href="${config.siteUrl}">About and download</a>`}</p>${ctx.user && post('/demo/reset', button('Reset demo', { kind: 'small' }))}</div>`;
const flash = (ctx) => ctx.flash && html`<div class="note ${ctx.flash[0] === 'ok' ? 'good' : 'bad'} flash" role="status">${icon(ctx.flash[0] === 'ok' ? 'circle-check' : 'circle-alert')}<p>${ctx.flash[1]}</p></div>`;
export const brandMark = (s) => html`${s.logo ? html`<img class="logo" src="${mediaUrl(s.logo)}" alt="" width="36" height="36">` : html`<span class="logo" aria-hidden="true">${icon('graduation-cap')}</span>`}<span>${s.name}</span>`;

/** Signed-in page with navigation. */
export function page(ctx, title, body) {
  const { user: u, settings: s, path } = ctx;
  if (!u) return plain(ctx, title, body);
  let best = '';
  const nav = navFor(u, s);
  for (const n of nav) if ((path === n.href || (n.href !== '/' && path.startsWith(`${n.href}/`))) && n.href.length > best.length) best = n.href;
  let group = '';
  return doc(ctx, title, html`<a class="skip" href="#main">Skip to content</a>
<header class="topbar"><button class="btn quiet square" popovertarget="nav" aria-label="Open menu">${icon('menu')}</button><a class="brand" href="/">${brandMark(s)}</a><a href="/account" aria-label="Your account">${avatar(u)}</a></header>
<nav id="nav" popover aria-label="Main"><div class="nav-top"><a class="brand" href="/">${brandMark(s)}</a><button class="btn quiet square nav-close" popovertarget="nav" popovertargetaction="hide" aria-label="Close menu">${icon('x')}</button></div>
<ul>${nav.map((n) => { const g = n.group !== group ? (group = n.group, html`<li class="nav-group">${n.group}</li>`) : ''; return html`${g}<li><a href="${n.href}"${n.href === best && raw(' aria-current="page"')}>${icon(n.ic)}${n.label}</a></li>`; })}</ul>
<div class="nav-user"><a href="/account">${avatar(u)}<span><b>${u.name}</b><small>${u.role === 'staff' ? POSITIONS[u.position] : ROLES[u.role]}</small></span></a>${post('/logout', html`<button class="btn quiet square" aria-label="Sign out" title="Sign out">${icon('log-out')}</button>`)}</div></nav>
<main id="main" tabindex="-1">${demoNote(ctx)}${!config.publicDemo && s.demo === '1' && u.role === 'admin' && html`<div class="demo-bar">${icon('info')}<p>You’re looking at demo data. <a href="/settings/start-fresh">Start fresh</a> when you’re ready to use the portal for real.</p></div>`}${flash(ctx)}${body}</main>`, 'app');
}

/** Signed-out page: photo on one side, form on the other. */
export const plain = (ctx, title, body) => doc(ctx, title, html`<main class="gate"><picture class="gate-photo"><source media="(max-width: 860px)" srcset="${asset('img/campus-sm.webp')}"><img src="${asset('img/campus.webp')}" alt="" width="1100" height="1100" fetchpriority="high"></picture><section class="gate-panel"><a class="brand" href="/">${brandMark(ctx.settings)}</a><div class="gate-body">${demoNote(ctx)}${flash(ctx)}${body}</div><footer>${ctx.settings.contact_email && html`Need help? <a href="mailto:${ctx.settings.contact_email}">${ctx.settings.contact_email}</a>`}</footer></section></main>`, 'out');

export const errorPage = (ctx, code, message) => page(ctx, code === 404 ? 'Not found' : 'Problem', html`<div class="empty page-error"><p class="code">${code}</p><h1>${code === 404 ? 'Nothing here' : code === 403 ? 'You can’t open this' : 'That didn’t work'}</h1><p>${message}</p>${link('/', ctx.user ? 'Back to home' : 'Go to sign in', { kind: 'primary' })}</div>`);
