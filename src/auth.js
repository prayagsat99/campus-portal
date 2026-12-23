import { scrypt, randomBytes, randomInt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { get, run } from './db.js';

const scryptAsync = promisify(scrypt);
const COST = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const SESSION_MS = 12 * 3600e3;
export const sha = (s) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, 32, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}
// Checked when the username is unknown, so response time does not reveal which usernames exist.
let decoy;
export async function verifyPassword(password, stored) {
  const [, N, r, p, salt, key] = (stored || (decoy ??= await hashPassword(randomBytes(8).toString('hex')))).split('$');
  const want = Buffer.from(key, 'base64');
  const got = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), want.length, { N: +N, r: +r, p: +p, maxmem: COST.maxmem });
  return timingSafeEqual(want, got) && Boolean(stored);
}
export const passwordProblem = (p, user = {}) =>
  p.length < 8 ? 'Use at least 8 characters.' : p.length > 200 ? 'Use at most 200 characters.'
  : [user.username, user.regno].some((x) => x && p.toLowerCase() === String(x).toLowerCase()) ? 'Your password can’t be your username or register number.' : null;

export function createSession(userId) {
  const token = randomBytes(32).toString('base64url');
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  run('INSERT INTO sessions VALUES (?, ?, ?)', sha(token), userId, Date.now() + SESSION_MS);
  return token;
}
export function findSession(token) {
  if (!token) return null;
  const hash = sha(token), now = Date.now();
  const user = get(`SELECT u.*, s.expires_at AS session_expires, c.name AS class_name, c.year AS class_year, c.section AS class_section
    FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN classes c ON c.id = u.class_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`, hash, now);
  if (user && user.session_expires - now < SESSION_MS - 600e3) run('UPDATE sessions SET expires_at = ? WHERE token_hash = ?', now + SESSION_MS, hash);
  return user ?? null;
}
export const endSession = (token) => token && run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
export const endAllSessions = (userId, exceptToken) => run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, exceptToken ? sha(exceptToken) : '');

// No 0/O, 1/I/L, 5/S or vowels: easy to read aloud and never spells a word.
const ALPHABET = 'BCDFGHJKMNPQRTVWXYZ2346789';
export const randomCode = (n) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
/** A short pickup/reference code that is not yet used in the given table. */
export function uniqueCode(table) {
  for (;;) { const c = randomCode(6); if (!get(`SELECT 1 FROM ${table} WHERE code = ?`, c)) return c; }
}
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Fixed-window limiter kept in memory. */
export function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.until < now) hits.delete(k); }, windowMs).unref();
  const live = (k) => { const v = hits.get(k); return v && v.until > Date.now() ? v : null; };
  return {
    blocked: (k) => (live(k)?.n ?? 0) >= max,
    hit: (k) => { const v = live(k); if (v) v.n++; else hits.set(k, { n: 1, until: Date.now() + windowMs }); },
    undo: (k) => { const v = live(k); if (v) v.n--; },
    clear: (k) => hits.delete(k),
  };
}
