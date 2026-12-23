// The campus on the home page: a small isometric drawing where each building is one module and links to it.
// The dotted routes show how the modules connect, and small tokens travel along them.
// Grid units: x runs down to the right, y down to the left, z is up. Colours come from the c-* classes in site.css.
import { icon } from './art.mjs';

const U = 20, X0 = 326, Y0 = 62, n = (v) => +v.toFixed(1);
const at = (x, y, z = 0) => [n(X0 + (x - y) * U * 0.866), n(Y0 + (x + y) * U * 0.5 - z * U)];
const poly = (cls, ...pts) => `<path class="${cls}" d="M${pts.map((p) => at(...p).join(' ')).join('L')}z"/>`;
const flat = (cls, x, y, w, d, z = 0) => poly(cls, [x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]);
/** A box: left wall, right wall, top. */
const box = (x, y, w, d, h, [l, r, t], z = 0) => poly(l, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]) + poly(r, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]) + flat(t, x, y, w, d, z + h);
const leftPane = (cls, x, y, z, w, h) => poly(cls, [x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]);
const rightPane = (cls, x, y, z, w, h) => poly(cls, [x, y, z], [x, y + w, z], [x, y + w, z + h], [x, y, z + h]);

function building({ x, y, w, d, h, floors, door = true }) {
  let s = box(x, y, w, d, h, ['wl', 'wr', 'wl']) + box(x - 0.15, y - 0.15, w + 0.3, d + 0.3, 0.28, ['rl', 'rr', 'rt'], h);
  const fh = h / floors;
  for (let f = 0; f < floors; f++) {
    const z = f * fh + fh * 0.32, wh = fh * 0.45, cols = Math.floor(w / 0.85), rows = Math.floor(d / 0.85);
    for (let i = 0; i < cols; i++) { const isDoor = door && !f && i === Math.floor(cols / 2); s += leftPane(isDoor ? 'door' : (i * 3 + f * 2 + Math.round(x)) % 4 ? 'gl' : 'lit', x + (w / cols) * (i + 0.22), y + d, isDoor ? 0 : z, (w / cols) * 0.56, isDoor ? fh * 0.72 : wh); }
    for (let i = 0; i < rows; i++) s += rightPane((i * 2 + f * 3 + Math.round(y)) % 5 ? 'gr' : 'lit', x + w, y + (d / rows) * (i + 0.22), z, (d / rows) * 0.56, wh);
  }
  return s;
}
const tree = (x, y, k = 1) => { const [a, b] = at(x, y); return `<ellipse class="sh" cx="${a + 4}" cy="${b + 1}" rx="${12 * k}" ry="${5 * k}"/><path class="trunk" d="M${a} ${b}v${-14 * k}"/><circle class="t1" cx="${a}" cy="${n(b - 22 * k)}" r="${11 * k}"/><circle class="t2" cx="${n(a - 3 * k)}" cy="${n(b - 25 * k)}" r="${7 * k}"/>`; };
const walker = (x, y, cls, i) => { const [a, b] = at(x, y); return `<g class="walk-${i}"><ellipse class="sh" cx="${a}" cy="${b}" rx="6" ry="2.6"/><path class="${cls}" d="M${a - 4} ${b - 1}v-8a4 4 0 0 1 8 0v8z"/><circle class="head" cx="${a}" cy="${b - 16}" r="3.6"/></g>`; };
const table = (x, y) => { const [a, b] = at(x, y); return `<path class="pole" d="M${a} ${b}v-20"/><path class="shade" d="M${a - 15} ${b - 16}L${a} ${b - 27}L${a + 15} ${b - 16}q-7.5 5-15 5t-15-5z"/>`; };

const line = (cls, ...pts) => `<path class="${cls}" d="M${pts.map((p) => at(...p).join(' ')).join('L')}"/>`;
const W = ['wl', 'wr', 'wl'], C = ['rl', 'rr', 'rt'];

// What stands on or beside each building, so you can tell it apart without reading the sign.
const PROPS = {
  // A clock tower with a flag, and columns at the entrance
  people: ({ x, y, d, h }) => { const tx = x + 1.15, ty = y + 0.95, z = h + 0.28, [a, b] = at(tx + 0.65, ty + 1.3, z + 1.05), [fx, fy] = at(tx + 0.65, ty + 0.65, z + 2);
    return box(tx, ty, 1.3, 1.3, 1.75, W, z) + `<ellipse class="clock" cx="${a}" cy="${b}" rx="8" ry="9.5" transform="rotate(-14 ${a} ${b})"/><path class="hands" d="M${a} ${b - 5}v5l4 3"/>` + box(tx - 0.12, ty - 0.12, 1.54, 1.54, 0.25, C, z + 1.75) + `<path class="mast" d="M${fx} ${fy}v-27"/><path class="flag" d="M${fx} ${fy - 27}q8-5 14 0t11 0v12q-6 4-11 0t-14 0z"/>`
    + box(x + 0.9, y + d, 1.8, 0.7, 0.16, W) + [0.95, 1.7, 2.45].map((i) => box(x + i, y + d + 0.42, 0.18, 0.18, 1.1, W, 0.16)).join('') + box(x + 0.8, y + d, 2, 0.8, 0.2, C, 1.26); },
  // An open book
  notes: ({ x, y, w, d, h }) => { const z = h + 0.3, a = x + 0.55, b = y + 0.45, m = x + w / 2, e = x + w - 0.55, f = y + d - 0.45;
    return poly('cover', [a - 0.12, b - 0.1, z], [e + 0.12, b - 0.1, z], [e + 0.12, f + 0.15, z], [a - 0.12, f + 0.15, z]) + poly('wl', [a, b, z + 0.75], [m, b, z + 0.3], [m, f, z + 0.3], [a, f, z + 0.75]) + poly('wr', [e, b, z + 0.75], [m, b, z + 0.3], [m, f, z + 0.3], [e, f, z + 0.75]) + poly('wl', [a, f, z + 0.75], [m, f, z + 0.3], [e, f, z + 0.75], [e, f, z + 0.62], [m, f, z + 0.1], [a, f, z + 0.62])
    + [0.3, 0.65, 1, 1.35].map((k) => line('ink', [a + 0.2, b + k, z + 0.68], [m - 0.2, b + k, z + 0.4]) + line('ink', [e - 0.2, b + k, z + 0.68], [m + 0.2, b + k, z + 0.4])).join(''); },
  // A printer with a page coming out
  printing: ({ x, y, w, d, h }) => { const z = h + 0.28, a = x + 0.45, b = y + 0.6, pw = w - 0.9, pd = d - 1.5;
    return poly('wl', [a + 0.3, b + 0.2, z + 0.9], [a + pw - 0.3, b + 0.2, z + 0.9], [a + pw - 0.3, b + 0.2, z + 1.75], [a + 0.3, b + 0.2, z + 1.75]) + box(a, b, pw, pd, 0.95, ['pl', 'pr', 'pt'], z) + leftPane('slot', a + 0.25, b + pd, z + 0.42, pw - 0.5, 0.16) + `<g class="feed">${poly('wl', [a + 0.35, b + pd, z + 0.45], [a + pw - 0.35, b + pd, z + 0.45], [a + pw - 0.35, b + pd + 0.95, z + 0.2], [a + 0.35, b + pd + 0.95, z + 0.2])}${line('ink', [a + 0.55, b + pd + 0.3, z + 0.38], [a + pw - 0.55, b + pd + 0.3, z + 0.38])}${line('ink', [a + 0.55, b + pd + 0.6, z + 0.3], [a + pw - 0.75, b + pd + 0.6, z + 0.3])}</g>` + rightPane('lit', a + pw, b + 0.25, z + 0.6, 0.35, 0.16); },
  // A ballot box with a vote dropping in
  elections: ({ x, y, w, d, h }) => { const z = h + 0.28, a = x + 0.5, b = y + 0.45, bw = w - 1, bd = d - 0.9, mx = a + 0.3, my = b + bd / 2;
    return box(a, b, bw, bd, 0.95, C, z) + poly('slot', [mx - 0.05, my - 0.08, z + 0.95], [a + bw - 0.25, my - 0.08, z + 0.95], [a + bw - 0.25, my + 0.08, z + 0.95], [mx - 0.05, my + 0.08, z + 0.95]) + `<g class="drop">${poly('wl', [mx, my, z + 0.97], [a + bw - 0.3, my, z + 0.97], [a + bw - 0.3, my, z + 1.8], [mx, my, z + 1.8])}${line('tick', [mx + 0.22, my, z + 1.42], [mx + 0.42, my, z + 1.2], [mx + 0.8, my, z + 1.62])}</g>`; },
  // A big envelope on the roof and a post box by the door
  complaints: ({ x, y, w, d, h }) => { const z = h + 0.3, a = x + 0.35, e = x + w - 0.35, f = y + d / 2, t = z + 1.35;
    return box(a, f - 0.12, e - a, 0.24, 1.35, W, z) + line('fold', [a, f + 0.12, t], [(a + e) / 2, f + 0.12, z + 0.6], [e, f + 0.12, t]) + line('fold', [a, f + 0.12, z], [a + 0.75, f + 0.12, z + 0.72]) + line('fold', [e, f + 0.12, z], [e - 0.75, f + 0.12, z + 0.72])
    + box(x + 0.15, y + d + 0.5, 0.5, 0.45, 1, C) + leftPane('slot', x + 0.24, y + d + 0.95, 0.7, 0.32, 0.09); },
  // A striped awning and a steaming bowl
  canteen: ({ x, y, w, d, h }) => { const [a, b] = at(x + w / 2, y + d / 2, h + 0.28), k = w / 6;
    return Array.from({ length: 6 }, (_, i) => poly(i % 2 ? 'wl' : 'rt', [x + i * k, y + d, h - 0.15], [x + i * k + k, y + d, h - 0.15], [x + i * k + k, y + d + 0.65, h - 0.5], [x + i * k, y + d + 0.65, h - 0.5])).join('') + `<ellipse class="sh" cx="${a}" cy="${b + 1}" rx="17" ry="7"/><path class="bowl" d="M${a - 21} ${b - 17}h42q-2 17-14 19h-14q-12-2-14-19z"/><ellipse class="rice" cx="${a}" cy="${b - 17}" rx="21" ry="7.5"/><circle class="t2" cx="${a - 7}" cy="${b - 19}" r="4"/><circle class="w1" cx="${a + 4}" cy="${b - 17}" r="4.5"/><circle class="w4" cx="${a + 11}" cy="${b - 20}" r="3.5"/><path class="steam" d="M${a - 8} ${b - 28}q-4-5 0-9t0-9M${a + 6} ${b - 28}q-4-5 0-9t0-9"/>`; },
};
// [id, sign, icon, position, how far the sign moves from the front corner]
const PLACES = [
  ['notes', 'Notes', 'book-open', { x: 0.9, y: 8.1, w: 3.2, d: 2.6, h: 2, floors: 1 }, [-4, 6]],
  ['elections', 'Elections', 'vote', { x: 8, y: 1.2, w: 2.6, d: 2.4, h: 1.8, floors: 1 }, [-1, 5]],
  ['people', 'College', 'graduation-cap', { x: 7.2, y: 7.4, w: 3.6, d: 3.2, h: 3.5, floors: 3, door: false }, [-4, -232]],
  ['printing', 'Printing', 'printer', { x: 1.4, y: 14.4, w: 2.7, d: 2.9, h: 1.7, floors: 1 }, [0, 6]],
  ['complaints', 'Complaints', 'message-square', { x: 14.9, y: 1.8, w: 2.6, d: 2.3, h: 1.7, floors: 1 }, [0, 6]],
  ['canteen', 'Canteen', 'utensils', { x: 13.4, y: 13.6, w: 2.8, d: 2.4, h: 1.35, floors: 1 }, [0, 6]],
];
// What travels between the buildings: [module, icon, from, to, how high it arcs, words for the key]
const ROUTES = [
  ['notes', 'file-text', [1.6, 9.4, 3], [2.4, 15.1, 3.6], 62, 'Notes become printed copies'],
  ['complaints', 'mail', [14.9, 5.3, 0.9], [11, 9.6, 0.9], 34, 'Complaints reach the right person'],
  ['canteen', 'utensils', [14.1, 14.8, 2.4], [8.9, 14.9, 1.1], 62, 'Meals are ready to collect'],
  ['elections', 'vote', [10, 8.2, 4], [9.2, 2.5, 3.9], 66, 'Votes are counted in secret'],
];
const TURN = 3, ALL = TURN * ROUTES.length; // seconds: each route has its turn, so only one item moves at a time
export function campus(up) {
  const small = (ic, x, y, s) => `<g transform="translate(${n(x)} ${n(y)})" class="pin-i">${icon(ic, up).replace('width="24" height="24"', `width="${s}" height="${s}"`)}</g>`;
  const [fx, fy] = at(7.1, 13.1);
  const ground = box(0, 0, 18, 18, 0.8, ['g3', 'g4', 'g1'], -0.8) + flat('g2', 0.35, 0.35, 17.3, 17.3)
    + flat('p', 4.2, 8.8, 13.45, 0.8) + flat('p', 8.8, 3.7, 0.8, 13.95) + flat('p', 4.5, 14.9, 8.9, 0.8) + flat('p', 15.1, 4.5, 0.8, 9.1) + flat('p', 6.6, 6.8, 4.9, 4.9)
    + `<ellipse class="rim" cx="${fx}" cy="${fy}" rx="27" ry="15"/><ellipse class="water" cx="${fx}" cy="${fy - 2}" rx="22" ry="11.5"/><path class="jet" d="M${fx} ${fy - 2}v-16M${fx} ${fy - 18}q-8 1-10 13M${fx} ${fy - 18}q8 1 10 13"/>`;
  const p = Object.fromEntries(PLACES.map(([id, label, ic, b, [dx, dy]]) => {
    const [cx, cy] = at(b.x + b.w, b.y + b.d), a = cx + dx, wide = label.length * 7.4 + 44, top = n(cy + dy);
    return [id, [`<a class="place c-${id}" href="#${id}" aria-label="${id === 'people' ? 'College: people and classes' : label}"><g class="lift">${building(b)}${PROPS[id](b)}</g></a>`,
      `<a class="place sign c-${id}" href="#${id}" tabindex="-1" aria-hidden="true"><rect class="pill" x="${n(a - wide / 2)}" y="${top}" width="${n(wide)}" height="30" rx="15"/><circle class="chip-bg" cx="${n(a - wide / 2 + 15)}" cy="${n(top + 15)}" r="12"/>${small(ic, a - wide / 2 + 7.5, top + 7.5, 15)}<text x="${n(a - wide / 2 + 33)}" y="${n(top + 20)}">${label}</text></a>`]];
  }));
  const routes = ROUTES.map(([id, ic, from, to, rise], i) => {
    const [x1, y1] = at(...from), [x2, y2] = at(...to), d = `M${x1} ${y1}Q${n((x1 + x2) / 2)} ${n(Math.min(y1, y2) - rise)} ${x2} ${y2}`, k = (sec) => +((i * TURN + sec) / ALL).toFixed(4);
    const t = `dur="${ALL}s" repeatCount="indefinite"`, start = k(0.35), end = k(2.55), show = `values="0;0;1;1;0;0" keyTimes="0;${k(0.01)};${k(0.3)};${k(2.65)};${k(2.95)};1"`;
    return `<g class="route c-${id}"><path class="way" d="${d}"/><path class="way on" d="${d}" opacity="0"><animate attributeName="opacity" ${show} ${t}/></path><g opacity="0"><circle class="tok" r="14"/>${small(ic, -8.5, -8.5, 17)}<animateMotion path="${d}" ${t} calcMode="spline" keyTimes="0;${start};${end};1" keyPoints="0;0;1;1" keySplines="0 0 1 1;.4 0 .4 1;0 0 1 1"/><animate attributeName="opacity" ${show} ${t}/></g></g>`;
  }).join('');
  return `<div class="scene-box"><div class="stage"><svg class="campus" viewBox="8 -14 636 462" width="636" height="462" role="group" aria-label="A small campus. Each building is one part of the portal.">
<ellipse class="glow" cx="326" cy="418" rx="235" ry="26"/>${ground}
${tree(1.2, 5.2)}${tree(5.2, 1.2)}${p.notes[0]}${p.elections[0]}${p.people[0]}${p.complaints[0]}${tree(17, 9.8, 0.9)}${p.printing[0]}${walker(8, 15.3, 'w4', 0)}${walker(9.1, 14.9, 'w2', 0)}
${walker(15.5, 7.2, 'w3', 1)}${p.canteen[0]}${table(12.1, 16.6)}${tree(9.6, 17, 0.85)}
${routes}${PLACES.map(([id]) => p[id][1]).join('')}</svg></div>
<ul class="routes">${ROUTES.map(([id, ic, , , , words]) => `<li class="c-${id}">${icon(ic, up)}${words}</li>`).join('')}</ul></div>`;
}
