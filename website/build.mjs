// Builds the website into website/dist: home, download, demo and the manual. Run: npm run build
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { marked } from 'marked';
import { DIAGRAMS } from './diagrams.mjs';
import { sprite, useSprite, icon, scene, flow } from './art.mjs';
import { home, download, demo, contact, legal, notFoundPage, FEATURES, ROLES, ROADMAP, DONATE_FOR } from './pages.mjs';

const here = import.meta.dirname, root = join(here, '..'), dist = join(here, 'dist'), read = (p) => readFileSync(p, 'utf8');
const site = JSON.parse(read(join(here, 'site.config.json')));
for (const [k, e] of [['siteUrl', 'SITE_URL'], ['demoUrl', 'DEMO_URL'], ['sourceUrl', 'SOURCE_URL'], ['developerUrl', 'DEVELOPER_URL'], ['donateUrl', 'DONATE_URL']]) { site[k] = (process.env[e] || site[k] || '').replace(/\/+$/, ''); if (site[k] && !/^https?:\/\//.test(site[k])) throw new Error(`${k} must start with https://`); }
site.contactEmail = process.env.CONTACT_EMAIL || site.contactEmail || ''; if (site.contactEmail && !/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(site.contactEmail)) throw new Error('contactEmail is not an email address');
site.legalDate = new Date(`${site.legalUpdated}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
site.demoNote = site.demoUrl ? '' : 'The live demo is coming soon. This part applies once it opens.\n';
site.version = JSON.parse(read(join(root, 'package.json'))).version;

rmSync(dist, { recursive: true, force: true }); mkdirSync(join(dist, 'downloads'), { recursive: true });
execFileSync(process.execPath, [join(root, 'scripts/package.mjs')], { stdio: 'inherit' });
site.zip = `campus-portal-${site.version}.zip`;
for (const f of [site.zip, `${site.zip}.sha256`]) cpSync(join(root, 'dist', f), join(dist, 'downloads', f));
const zip = readFileSync(join(dist, 'downloads', site.zip)); site.zipSize = `${(zip.length / 1e6).toFixed(1)} MB`; site.sha = createHash('sha256').update(zip).digest('hex');
cpSync(join(here, 'static'), dist, { recursive: true });
mkdirSync(join(dist, 'fonts')); cpSync(join(root, 'public/fonts/sans-latin.woff2'), join(dist, 'fonts/sans-latin.woff2'));

// Styles and scripts get a fingerprint in their name, so they can be cached for ever.
const stamp = (name, text) => { const [b, x] = name.split('.'), f = `${b}.${createHash('sha256').update(text).digest('hex').slice(0, 8)}.${x}`; writeFileSync(join(dist, f), text); return f; };
const css = stamp('site.css', read(join(here, 'site.css'))), js = stamp('site.js', read(join(here, 'site.js')));
useSprite(stamp('icons.svg', sprite(root)));

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function webpSize(file) { const b = readFileSync(file); const t = b.toString('latin1', 12, 16); if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (t === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; } return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; }
const usedShots = new Set();
/** An <img> for a screenshot, with its real size so the page doesn't jump. */
export function shot(name, alt, up, attrs = 'loading="lazy" decoding="async"') {
  const f = join(here, 'static/shots', `${name}.webp`); if (!existsSync(f)) throw new Error(`Screenshot ${name} is missing`);
  usedShots.add(name); const [w, h] = webpSize(f), sm = existsSync(f.replace('.webp', '-sm.webp')) ? ` srcset="${up}shots/${name}-sm.webp ${webpSize(f.replace('.webp', '-sm.webp'))[0]}w, ${up}shots/${name}.webp ${w}w" sizes="(max-width: 700px) 100vw, 1100px"` : '';
  return `<img src="${up}shots/${name}.webp"${sm} width="${w}" height="${h}" alt="${esc(alt)}" ${attrs}>`;
}

const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Markdown plus extras: !shot name "alt" followed by a numbered legend, !diagram name, !scene name, !flow colour followed by "1. Title | text", and callouts. */
function render(md, up) {
  const heads = [], blocks = [], hold = (h) => `\n\n<div data-x="${blocks.push(h) - 1}"></div>\n\n`;
  md = md.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in site)) throw new Error(`Unknown {{${k}}}`); return site[k]; });
  md = md.replace(/^!shot ([\w-]+) "([^"]+)"\n((?:\d+\. .*\n?)*)/gm, (_, name, alt, list) => {
    const items = list.trim() ? list.trim().split('\n').map((l) => `<li>${marked.parseInline(l.replace(/^\d+\. /, ''))}</li>`).join('') : '';
    return hold(`<figure class="shot"><a href="${up}shots/${name}.webp" data-zoom>${shot(name, alt, up)}</a><figcaption>${esc(alt)}</figcaption>${items && `<ol class="marks">${items}</ol>`}</figure>`);
  });
  md = md.replace(/^!diagram (\w+)$/gm, (_, n) => hold(DIAGRAMS[n]()));
  md = md.replace(/^!scene (\w+)$/gm, (_, n) => hold(`<div class="art c-${n}">${scene(n, up)}</div>`));
  md = md.replace(/^!flow (\w+)\n((?:\d+\. .*\n?)+)/gm, (_, c, list) => hold(flow(list.trim().split('\n').map((l) => l.replace(/^\d+\. /, '').split(' | ').map((x) => marked.parseInline(x))), c)));
  let out = marked.parse(md, { gfm: true });
  out = out.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, l, t) => { let id = slug(t); while (heads.some((h) => h.id === id)) id += '-2'; heads.push({ l: +l, id, t: t.replace(/<[^>]+>/g, '') }); return `<h${l} id="${id}"><a href="#${id}">${t}</a></h${l}>`; });
  out = out.replace(/<blockquote>\s*<p><strong>(Tip|Note|Warning|Important|In short)\.?<\/strong>/g, (_, k) => `<blockquote class="call ${k.toLowerCase().replace(' ', '-')}"><p><strong>${k}.</strong>`);
  out = out.replace(/<table>/g, '<div class="scroll" tabindex="0" role="group" aria-label="Table"><table>').replace(/<\/table>/g, '</table></div>').replace(/<th(?=[ >])/g, '<th scope="col"');
  out = out.replace(/<div data-x="(\d+)"><\/div>/g, (_, i) => blocks[i]);
  // Links are written from the site root (/docs/...), then made relative so the site works in any folder.
  out = out.replace(/(href|src)="\/(?!\/)([^"]*)"/g, `$1="${up}$2"`).replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" rel="noopener"');
  return { html: out, heads };
}

const pages = [], out = 'target="_blank" rel="noopener"';
const gh = (up) => site.developerUrl ? `<a class="gh" href="${site.developerUrl}" ${out} aria-label="Developer on GitHub (opens a new tab)">${icon('github', up)}<span>Developer on GitHub</span></a>` : '';
const give = (up, cls = '') => site.donateUrl ? `<a class="give ${cls}" href="${site.donateUrl}" ${out} data-donate>${icon('heart', up)}<span>Donate</span></a>` : '';
/** One menu button: "Features" on wide screens, "Menu" with every link on phones. Works without JavaScript. */
function header(up, on) {
  return `<header class="top"><div class="wrap"><a class="brand" href="${up}"><img src="${up}favicon.svg" alt="" width="32" height="32">${esc(site.name)}</a><nav aria-label="Main">
<details class="mega"><summary><span class="wide">Features</span><span class="slim">Menu</span>${icon('down', up)}</summary><div class="panel"><div class="wrap">
<ul class="quick"><li><a href="${up}download/">Download</a></li><li><a href="${up}docs/">Manual</a></li><li><a href="${up}demo/">Demo</a></li>${site.contactEmail ? `<li><a href="${up}contact/">Contact</a></li>` : ''}</ul>
<section><b>What it does</b><ul class="mods">${FEATURES.map((f) => `<li><a class="c-${f.id}" href="${up}#${f.id}">${icon(f.icon, up, 'chip')}<span><strong>${f.name}</strong><small>${f.short}</small></span></a></li>`).join('')}</ul><a class="own-link" href="${up}#brand">${icon('pencil', up)}<span><strong>White label: make it your own</strong><small>Your name, logo and colours, without code</small></span></a></section>
<section><b>Guides for each role</b><ul class="who">${ROLES.map((r) => `<li><a href="${up}${r.doc}">${icon(r.icon, up)}${r.name}</a></li>`).join('')}</ul></section>
<section class="proj"><b>Mini project?</b><p>Everything from the first run to the viva, in order.</p><ul>${ROADMAP.map((x) => `<li><a href="${up}${x.doc}">${x.title}</a></li>`).join('')}</ul><a class="btn small primary" href="${up}docs/mini-project/">Open the project guide</a></section>
${site.developerUrl || site.donateUrl ? `<p class="also">${gh(up)}${give(up)}${site.contactEmail ? `<a class="gh" href="${up}contact/#custom-work">${icon('briefcase', up)}Custom web apps and paid projects</a>` : ''}</p>` : ''}</div></div></details>
<a class="hot" href="${up}docs/mini-project/"${on('docs/mini-project/')}>${icon('graduation-cap', up)}<span class="long">Project guide</span><span class="short">Guide</span></a><a class="hide" href="${up}docs/"${on('docs/mini-project/') ? '' : on('docs/')}>Manual</a><a class="hide" href="${up}demo/"${on('demo/')}>Demo</a>${site.contactEmail ? `<a class="hide" href="${up}contact/"${on('contact/')}>Contact</a>` : ''}${gh(up).replace('class="gh"', 'class="gh hide"')}${give(up, 'hide')}<a class="btn small primary hide" href="${up}download/"${on('download/')}>Download</a></nav></div></header>`;
}
function footer(up) {
  const li = (h, t) => `<li><a href="${up}${h}">${t}</a></li>`;
  return `<footer class="foot"><div class="wrap"><div><p><b>${esc(site.name)}</b> is free, open source software under the MIT licence.</p>${site.developerUrl || site.donateUrl ? `<p class="also">${gh(up)}${give(up)}</p>` : ''}</div>
<div><b>Start</b><ul>${li('download/', 'Download')}${li('docs/install-windows/', 'Install on Windows')}${li('docs/install-mac-linux/', 'Install on Mac or Linux')}${li('demo/', 'Demo accounts')}</ul></div>
<div><b>Projects</b><ul>${li('docs/mini-project/', 'Project guide')}${li('docs/database/', 'ER diagram')}${li('docs/viva-questions/', 'Viva questions')}${li('docs/project-ideas/', 'Extension ideas')}${li('docs/branding/', 'Make it your own')}</ul></div>
<div><b>Help</b><ul>${li('docs/', 'Manual')}${li('docs/troubleshooting/', 'Troubleshooting')}${site.contactEmail ? li('contact/', 'Contact') + li('contact/#custom-work', 'Custom work') : ''}${site.sourceUrl ? `<li><a href="${site.sourceUrl}" ${out}>Source code</a></li>` : ''}</ul></div>
<p class="small-print">Provided as it is, without a guarantee. Whoever runs a copy is responsible for it and its data. <a href="${up}terms/">Terms and disclaimer</a> <a href="${up}privacy/">Privacy</a></p></div></footer>`;
}
/** Shown by site.js only after the site has helped: a finished download or several manual pages. See "Donations" in the README. */
function donateBox(up) {
  if (!site.donateUrl) return '';
  return `<dialog class="ask" id="ask" aria-labelledby="ask-t"><form method="dialog"><button class="shut" aria-label="Close">${icon('x', up)}</button></form><div class="ask-art">${icon('graduation-cap', up)}<svg class="link" viewBox="0 0 60 12" aria-hidden="true"><path d="M2 6h52M48 1l6 5-6 5"/></svg>${icon('heart', up)}<svg class="link" viewBox="0 0 60 12" aria-hidden="true"><path d="M2 6h52M48 1l6 5-6 5"/></svg>${icon('users', up)}</div>
<div class="ask-in"><h2 id="ask-t">Keep it free for the next student</h2><p id="ask-why">${esc(site.name)} grew out of a student’s own college project. It is free, with no ads and no sign-up. If it helped you, you can help the next person.</p>
<ul>${DONATE_FOR.map(([i, t]) => `<li>${icon(i, up)}${t}</li>`).join('')}</ul>
<div class="btns"><a class="btn primary" href="${site.donateUrl}" ${out} data-paid>${icon('heart', up)}Donate with PayPal</a><form method="dialog"><button class="btn">Not now</button></form></div><p class="tiny">Any amount you like, in US dollars. PayPal opens in a new tab and handles the payment. Donations are voluntary (<a href="${up}terms/#payments-and-donations">terms</a>).</p>
<p class="tiny">Can’t donate? That’s fine. <button type="button" class="linky" data-share>Copy the link for a classmate</button></p></div></dialog>`;
}
/** Wraps a page body with the head, header and footer. path: '' for home, 'docs/x/' for others. */
function write(path, { title, description, body, cls = '', type = 'website', data = [], index = true, file }) {
  const depth = path.split('/').length - 1, base = site.siteUrl ? new URL(site.siteUrl).pathname.replace(/\/$/, '') : '';
  const up = file === '404.html' ? `${base}/` : '../'.repeat(depth) || './', url = `${site.siteUrl}/${path}`;
  const on = (p) => path.startsWith(p) ? ' aria-current="page"' : '';
  const ld = site.siteUrl ? data.map((d) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...d(url) }).replace(/</g, '\\u003c')}</script>`).join('') : '';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">${index ? '' : '<meta name="robots" content="noindex">'}
${site.siteUrl && index ? `<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site.siteUrl}/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(site.name)}: free college management system with full source code"><meta name="twitter:card" content="summary_large_image">` : ''}<meta property="og:type" content="${type}"><meta property="og:site_name" content="${esc(site.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta name="theme-color" content="#0b6b57"><link rel="icon" href="${up}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${up}fonts/sans-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${up}${css}"><script type="module" src="${up}${js}" data-root="${up}"></script>${ld}</head>
<body class="${cls}" id="top"><a class="skip" href="#main">Skip to content</a>
${header(up, on)}
${body(up)}
${footer(up)}<a class="to-top" href="#top" aria-label="Back to top">${icon('down', up)}</a>${donateBox(up)}</body></html>`;
  const to = join(dist, file || `${path}index.html`); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, html);
  if (index) pages.push(path);
}

// ---- The manual
const GROUP_LOOK = [['download', 'notes'], ['settings', 'people'], ['briefcase', 'elections'], ['graduation-cap', 'printing'], ['utensils', 'canteen'], ['globe', 'notes'], ['code', 'complaints']];
const GROUPS = ['Get started', 'Administrators', 'Teaching staff', 'Students', 'Canteen and print desk', 'Host it online', 'Projects and code'];
const docs = readdirSync(join(here, 'content')).filter((f) => f.endsWith('.md')).sort().map((f) => {
  const [, head, md] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(read(join(here, 'content', f)));
  const m = Object.fromEntries(head.split(/\r?\n/).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim()]));
  if (!GROUPS.includes(m.group)) throw new Error(`${f}: unknown group ${m.group}`);
  const name = f.replace(/^\d+-|\.md$/g, ''); return { ...m, md: md.replaceAll('\r\n', '\n'), path: name === 'index' ? 'docs/' : `docs/${name}/` };
});
docs.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
const search = [], crumbs = (list) => (url) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${site.siteUrl}/${p}` })) });
docs.forEach((d, i) => {
  const prev = docs[i - 1], next = docs[i + 1], isIndex = d.path === 'docs/';
  write(d.path, { title: `${d.title} | ${site.name}`, description: d.description, type: 'article', cls: 'manual',
    data: [(url) => ({ '@type': 'TechArticle', headline: d.title, description: d.description, url, dateModified: site.updated, inLanguage: 'en', image: `${site.siteUrl}/og.jpg`, isPartOf: { '@type': 'WebSite', name: site.name, url: `${site.siteUrl}/` } }), crumbs([['Home', ''], ['Manual', 'docs/'], ...(isIndex ? [] : [[d.nav || d.title, d.path]])])],
    body(up) {
      const { html, heads } = render(d.md, up);
      search.push({ p: d.path, t: d.title, g: d.group, h: heads.map((h) => [h.id, h.t]), x: html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim() });
      const menu = GROUPS.map((g) => `<li><b>${g}</b><ul>${docs.filter((x) => x.group === g).map((x) => `<li><a href="${up}${x.path}"${x === d ? ' aria-current="page"' : ''}>${x.nav || x.title}</a></li>`).join('')}</ul></li>`).join('');
      const extra = isIndex ? `<div class="contents">${GROUPS.map((g, i) => `<section class="c-${GROUP_LOOK[i][1]}"><h2>${icon(GROUP_LOOK[i][0], up, 'chip')}${g}</h2><ul>${docs.filter((x) => x.group === g && x !== d).map((x) => `<li><a href="${up}${x.path}">${x.nav || x.title}</a><span>${x.summary || ''}</span></li>`).join('')}</ul></section>`).join('')}</div>` : '';
      return `<div class="wrap book"><aside class="side"><div class="find"><label for="q">Search the manual</label><input id="q" type="search" autocomplete="off" placeholder="Try “activation code”"><ul id="found" hidden></ul></div><details class="menu" open><summary>All pages</summary><nav aria-label="Manual"><ul>${menu}</ul></nav></details></aside>
<main id="main"><article><p class="crumbs"><a href="${up}">Home</a> / ${isIndex ? 'Manual' : `<a href="${up}docs/">Manual</a> / ${d.group}`}</p><h1>${d.title}</h1>${html}${extra}${site.contactEmail ? `<p class="stuck">${icon('mail', up)}<span>Still stuck, or missing something? <a href="${up}contact/">Ask a doubt or request a module</a>.</span></p>` : ''}</article>
<nav class="turn" aria-label="Previous and next page">${prev ? `<a href="${up}${prev.path}"><small>Previous</small>${prev.nav || prev.title}</a>` : '<span></span>'}${next ? `<a class="next" href="${up}${next.path}"><small>Next</small>${next.nav || next.title}</a>` : ''}</nav></main>
${heads.length > 2 ? `<aside class="toc"><b>On this page</b><ul>${heads.map((h) => `<li class="l${h.l}"><a href="#${h.id}">${h.t}</a></li>`).join('')}</ul></aside>` : '<aside class="toc"></aside>'}</div>`;
    } });
});
writeFileSync(join(dist, 'search.json'), JSON.stringify(search));

// ---- Home, download, demo
const tools = { site, shot, esc, render, icon, scene, out };
write('', home(tools)); write('download/', download(tools, crumbs)); write('demo/', demo(tools, crumbs)); if (site.contactEmail) write('contact/', contact(tools, crumbs));
for (const l of ['terms', 'privacy']) write(`${l}/`, legal(tools, crumbs, l, read(join(here, 'legal', `${l}.md`)).replaceAll('\r\n', '\n')));
write('', { ...notFoundPage(tools), file: '404.html', index: false });

if (site.siteUrl) writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${site.siteUrl}/${p}</loc><lastmod>${site.updated}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n${site.siteUrl ? `Sitemap: ${site.siteUrl}/sitemap.xml\n` : ''}`);
writeFileSync(join(dist, '.nojekyll'), '');
// Read by Netlify and Cloudflare Pages; other hosts ignore it.
writeFileSync(join(dist, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Content-Security-Policy: default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/site.*\n  Cache-Control: public, max-age=31536000, immutable\n/icons.*\n  Cache-Control: public, max-age=31536000, immutable\n/shots/*\n  Cache-Control: public, max-age=86400\n`);
const unused = readdirSync(join(here, 'static/shots')).map((f) => f.replace('.webp', '')).filter((f) => !f.endsWith('-sm') && !usedShots.has(f)); if (unused.length) console.log('Screenshots not used:', unused.join(', '));
console.log(`${pages.length} pages built.`);
for (const [k, why] of [['siteUrl', 'no canonical links, sitemap or sharing previews'], ['demoUrl', 'the demo is shown as coming soon'], ['sourceUrl', 'no link to the source code'], ['developerUrl', 'no link to the developer on GitHub'], ['contactEmail', 'no contact page'], ['donateUrl', 'no donate button']]) if (!site[k]) console.log(`  ${k} is empty in site.config.json: ${why}`);
