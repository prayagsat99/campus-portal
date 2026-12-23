// Pictures drawn in code: icons, the small scenes that explain each module, and numbered flows.
// Colours come from the c-* classes in site.css, so each module keeps one colour everywhere.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const EXTRA = {
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2"/>',
};
/** The portal's own icon file plus the few extra ones the website needs. */
export const sprite = (root) => readFileSync(join(root, 'public/icons.svg'), 'utf8').replace('</svg>', Object.entries(EXTRA).map(([id, d]) => `<symbol id="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${d}</symbol>`).join('') + '</svg>');

let file = 'icons.svg'; export const useSprite = (f) => { file = f; };
export const icon = (name, up, cls = '') => `<svg class="i ${cls}" width="24" height="24" aria-hidden="true"><use href="${up}${file}#${name}"/></svg>`;

const T = (x, y, s, cls = '', a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${cls}">${s}</text>`;
const person = (x, y, r = 9, cls = 'c') => `<g class="${cls}"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r * 1.75} ${y + r * 3.1}a${r * 1.75} ${r * 1.75} 0 0 1 ${r * 3.5} 0z"/></g>`;
const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), p = (d) => `${(x2 - 8 * Math.cos(a + d)).toFixed(1)} ${(y2 - 8 * Math.sin(a + d)).toFixed(1)}`; return `<path class="l" d="M${x1} ${y1}L${x2} ${y2}M${p(0.6)}L${x2} ${y2}L${p(-0.6)}"/>`; };
const sheet = (x, y, w, h, lines = 4) => `<rect class="w o" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>${lines ? `<path class="g" d="${Array.from({ length: lines }, (_, i) => `M${x + 8} ${y + 13 + i * 10}h${w - (i === lines - 1 ? 28 : 16)}`).join('')}"/>` : ''}`;

const SCENES = {
  notes: ['A lecturer uploads one file. Students in that class can open it. Other classes can’t.', (ic) => `${person(38, 58, 12)}${T(38, 122, 'Lecturer')}${arrow(68, 76, 96, 76)}${sheet(106, 38, 58, 74, 6)}${T(135, 134, 'One file')}${arrow(176, 66, 208, 46)}
<rect class="w o" x="216" y="16" width="136" height="62" rx="9"/>${person(240, 33, 6)}${person(265, 33, 6)}${person(290, 33, 6)}<circle class="c" cx="328" cy="43" r="12"/><path class="lw" d="m322 43 4 5 8-9"/>${T(284, 70, 'Their class')}
<rect class="n" x="216" y="94" width="136" height="62" rx="9"/>${person(240, 111, 6, 'm')}${person(265, 111, 6, 'm')}${person(290, 111, 6, 'm')}<g class="mi">${ic('lock', 316, 108, 24)}</g>${T(284, 148, 'Other classes')}`],
  printing: ['Four pages take four sheets one-sided, two sheets two-sided, or one sheet compact.', () => `${T(180, 20, 'A 4-page file becomes')}
${[3, 2, 1, 0].map((i) => sheet(26 + i * 11, 38 + i * 7, 46, 58, i ? 0 : 4)).join('')}${T(62, 142, '4 sheets', 'big')}${T(62, 162, 'One-sided')}
${[1, 0].map((i) => sheet(150 + i * 13, 44 + i * 9, 46, 58, i ? 0 : 4)).join('')}${T(180, 142, '2 sheets', 'big')}${T(180, 162, 'Two-sided')}
${sheet(274, 48, 48, 60, 0)}<path class="g" d="M280 56h15M280 62h10M301 56h15M301 62h10M280 84h15M280 90h10M301 84h15M301 90h10"/>${T(298, 142, '1 sheet', 'big')}${T(298, 162, 'Compact')}`],
  canteen: ['Order from the menu, wait until it is ready, then show the pickup code.', (ic) => `<path class="l" d="M92 68h44M224 68h44"/>${[62, 180, 298].map((x, i) => `<circle class="${i === 2 ? 'c' : 'w o'}" cx="${x}" cy="68" r="42"/>`).join('')}<g class="ci">${ic('shopping-cart', 42, 47, 40)}${ic('clock', 160, 48, 40)}</g><g class="wi">${ic('qr-code', 277, 47, 42)}</g>${T(62, 136, 'Order')}${T(180, 136, 'Wait for “Ready”')}${T(298, 136, 'Show the code')}`],
  complaints: ['Complaints about staff go to the head of department and principal, about facilities to the facilities team, and anything else to the principal.', () => [['A staff member', 'HOD, principal'], ['Rooms, equipment', 'Facilities team'], ['Something else', 'Principal']].map(([a, b], i) => `<rect class="w o" x="4" y="${8 + i * 54}" width="142" height="42" rx="21"/>${T(75, 34 + i * 54, a)}${arrow(154, 29 + i * 54, 200, 29 + i * 54)}<rect class="c" x="210" y="${8 + i * 54}" width="142" height="42" rx="9"/>${T(281, 34 + i * 54, b, 'tw')}`).join('')],
  elections: ['Each student puts one secret vote in the box. The result shows only the totals.', (ic) => `<rect class="w o" x="52" y="14" width="44" height="52" rx="4"/><path class="l" d="m63 35 8 9 14-16"/><path class="c" d="M24 60h100l10 22v52a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V82z"/><path class="lw" d="M46 72h56"/><g class="wi">${ic('lock', 60, 92, 28)}</g>${T(74, 161, 'One secret vote')}${arrow(150, 98, 182, 98)}
<rect class="w o" x="204" y="66" width="36" height="74" rx="4"/><rect class="c" x="252" y="26" width="36" height="114" rx="4"/><rect class="w o" x="300" y="92" width="36" height="48" rx="4"/><path class="lw" d="m262 44 6 7 11-13"/><path class="l" d="M196 140h148"/>${T(270, 161, 'Only totals shown')}`],
  people: ['A department has classes, and each class has students. A whole class can be imported from a file.', () => `<rect class="c" x="170" y="6" width="136" height="36" rx="9"/>${T(238, 30, 'Department', 'tw')}<path class="l" d="M238 42v16M178 72V58h122v14"/>
<rect class="w o" x="128" y="72" width="102" height="34" rx="8"/>${T(179, 94, 'Class A')}<rect class="w o" x="248" y="72" width="102" height="34" rx="8"/>${T(299, 94, 'Class B')}${[148, 179, 210, 268, 299, 330].map((x) => person(x, 126, 6)).join('')}${T(238, 166, 'Students')}
${sheet(14, 60, 52, 62, 0)}<path class="g" d="M20 76h40M20 90h40M20 104h40M34 66v50"/>${T(40, 142, 'Excel, CSV')}${arrow(76, 89, 118, 89)}`],
};
export const SCENE_NAMES = Object.keys(SCENES);
export function scene(name, up) {
  const [label, draw] = SCENES[name], ic = (n, x, y, s) => `<use href="${up}${file}#${n}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
  return `<svg class="scene" viewBox="0 0 356 170" width="356" height="170" role="img" aria-label="${label}">${draw(ic)}</svg>`;
}

const WINDOW = '<rect class="w o" x="24" y="10" width="192" height="110" rx="9"/><path class="o f" d="M24 34h192"/><circle class="c" cx="38" cy="22" r="3.5"/><circle class="c" cx="50" cy="22" r="3.5"/>';
const POINTER = (x, y) => `<path class="k" d="M${x} ${y}l0 26 7-6 5 11 6-3-5-11 9-1z"/>`;
const STEPS = [
  `${WINDOW}<path class="l" d="M120 42v24M110 57l10 10 10-10"/><rect class="c" x="70" y="78" width="100" height="28" rx="6"/>${T(120, 97, 'Node.js LTS', 'tw')}`,
  `${sheet(22, 24, 62, 78, 0)}<path class="g" d="M53 24v44"/><path class="g d" d="M53 24v44"/>${T(53, 90, 'ZIP', 'big')}${arrow(96, 64, 128, 64)}<path class="c" d="M142 34a6 6 0 0 1 6-6h20l9 10h35a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6h-64a6 6 0 0 1-6-6z"/><path class="lw" d="M142 52h76"/>`,
  `<rect class="w o" x="24" y="38" width="176" height="52" rx="9"/><rect class="c" x="36" y="50" width="28" height="28" rx="6"/><path class="lw" d="m45 57 10 7-10 7z"/>${T(74, 69, 'start-windows', '', 'start')}${POINTER(182, 76)}<path class="l" d="M176 66l-5-6M185 63v-8M194 67l6-6"/>`,
];
export const stepArt = (i) => `<svg class="scene" viewBox="0 0 240 128" width="240" height="128" aria-hidden="true">${STEPS[i]}</svg>`;

/** A numbered flow for the manual: [{ title, text }] as already rendered HTML. */
export const flow = (items, colour) => `<ol class="flow c-${colour}">${items.map(([t, x]) => `<li><b>${t}</b><span>${x}</span></li>`).join('')}</ol>`;
