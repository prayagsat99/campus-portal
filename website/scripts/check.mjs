// Checks the built site: links, anchors, pictures, titles, descriptions and structured data. Run after a build.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'; import { join, dirname, relative } from 'node:path';
const dist = join(import.meta.dirname, '../dist'), problems = [], bad = (p, m) => problems.push(`${p}: ${m}`), seen = new Map();
const files = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html')), html = new Map(files.map((f) => [join(dist, f), readFileSync(join(dist, f), 'utf8')])), ids = (h) => new Set([...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
const svg = new Map(); let links = 0; const prefix = /<link rel="icon" href="([^"]*)favicon/.exec(html.get(join(dist, '404.html')))[1]; // the folder the site is published in
for (const [file, h] of html) {
  const name = relative(dist, file).replaceAll('\\', '/');
  const title = /<title>(.*?)<\/title>/.exec(h)?.[1] || '', desc = /name="description" content="([^"]*)"/.exec(h)?.[1] || '';
  if (title.length < 20 || title.length > 75) bad(name, `title is ${title.length} characters`);
  if (name !== '404.html' && (desc.length < 70 || desc.length > 175)) bad(name, `description is ${desc.length} characters`);
  for (const v of [title, desc]) { if (seen.has(v)) bad(name, `same title or description as ${seen.get(v)}`); seen.set(v, name); }
  if ((h.match(/<h1/g) || []).length !== 1) bad(name, 'needs exactly one h1');
  const levels = [...h.replace(/<aside[\s\S]*?<\/aside>/g, '').matchAll(/<h([1-6])/g)].map((m) => +m[1]); levels.forEach((l, i) => { if (i && l > levels[i - 1] + 1) bad(name, `heading jumps from h${levels[i - 1]} to h${l}`); });
  const all = [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); if (new Set(all).size !== all.length) bad(name, 'duplicate id');
  for (const [img] of h.matchAll(/<img[^>]*>/g)) if (!/ alt="/.test(img) || !/ width="\d/.test(img)) bad(name, `picture without alt or size: ${img.slice(0, 80)}`);
  for (const [, j] of h.matchAll(/ld\+json">(.*?)<\/script>/g)) JSON.parse(j);
  if (/ style="|<style|\son\w+="/.test(h)) bad(name, 'inline style or script, blocked by the content policy');
  if (/!shot|!diagram|\{\{|undefined/.test(h.replace(/<pre>[\s\S]*?<\/pre>/g, ''))) bad(name, 'unfinished text');
  const urls = [...h.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]).concat([...h.matchAll(/srcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' ')[0])));
  for (const u of urls) {
    if (/^(https?:|mailto:|data:)/.test(u)) continue; links++;
    let [path, hash] = u.split('#'); path = path.split('?')[0]; const root404 = name === '404.html'; if (root404) path = path.replace(prefix, '/'); const base = root404 ? dist : dirname(file); let to = path ? join(base, decodeURI(path)) : file;
    if (existsSync(to) && statSync(to).isDirectory()) to = join(to, 'index.html');
    if (!existsSync(to)) { bad(name, `broken link ${u}`); continue; }
    if (to.endsWith('.svg') && !svg.has(to)) svg.set(to, readFileSync(to, 'utf8'));
    if (hash && !ids(svg.get(to) || html.get(to) || '').has(hash)) bad(name, `no place called #${hash} in ${path || 'this page'}`);
  }
}
console.log(`${files.length} pages, ${links} links checked. ${problems.length ? `${problems.length} problems:\n${problems.join('\n')}` : 'No problems.'}`); process.exit(problems.length ? 1 : 0);
