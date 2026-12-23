class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => MAP[c]);
const show = (v) => v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(show).join('') : esc(v);

/** Tagged template: everything interpolated is HTML-escaped unless it is itself html`...`. */
export const html = (parts, ...vals) => {
  let out = parts[0];
  for (let i = 0; i < vals.length; i++) out += show(vals[i]) + parts[i + 1];
  return new Safe(out);
};
export const raw = (s) => new Safe(s);
export const isSafe = (v) => v instanceof Safe;
