import { settings } from './db.js';

// Intl formatters are slow to build, so each is made once per locale/timezone/currency.
const cache = new Map();
const memo = (key, make) => { let f = cache.get(key); if (!f) cache.set(key, (f = make())); return f; };
const dtf = (opts) => { const s = settings(); return memo(`d${s.locale}${s.timezone}${JSON.stringify(opts)}`, () => new Intl.DateTimeFormat(s.locale, { timeZone: s.timezone, ...opts })); };
const nf = () => { const s = settings(); return memo(`c${s.locale}${s.currency}`, () => new Intl.NumberFormat(s.locale, { style: 'currency', currency: s.currency, trailingZeroDisplay: 'stripIfInteger' })); };

export const minorDigits = () => nf().resolvedOptions().maximumFractionDigits;
export const money = (minor) => nf().format(minor / 10 ** minorDigits());
export const toMajor = (minor) => (minor / 10 ** minorDigits()).toFixed(minorDigits());
export function toMinor(text) {
  if (!/^\d{1,7}(\.\d+)?$/.test(String(text).trim())) return NaN;
  return Math.round(Number(text) * 10 ** minorDigits());
}
export const dateTime = (ms) => dtf({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(ms);
export const date = (ms) => dtf({ day: 'numeric', month: 'short', year: 'numeric' }).format(ms);
export const weekday = (ms) => dtf({ weekday: 'short' }).format(ms);
export const plainDate = (d) => d ? date(fromLocal(`${d}T12:00`)) : '';
export const size = (b) => b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`;
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const initials = (n) => n.split(/\s+/).filter(Boolean).map((w) => [...w][0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();

function parts(ms) {
  const { timezone } = settings();
  const f = memo(`p${timezone}`, () => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  return Object.fromEntries(f.formatToParts(ms).map((p) => [p.type, p.value]));
}
/** Epoch ms -> "YYYY-MM-DDTHH:mm" in the portal's timezone, for datetime-local inputs. */
export function toLocal(ms) { const p = parts(ms); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; }
export const today = () => toLocal(Date.now()).slice(0, 10);
/** The reverse of toLocal. Returns NaN for anything malformed. */
export function fromLocal(text) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(text || '')) return NaN;
  const utc = Date.parse(`${text}:00Z`);
  const offset = (t) => { const p = parts(t); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
  if (Number.isNaN(utc)) return NaN;
  const guess = utc - offset(utc);
  return utc - offset(guess);
}
export const startOfDay = (ms = Date.now()) => fromLocal(`${toLocal(ms).slice(0, 10)}T00:00`);
