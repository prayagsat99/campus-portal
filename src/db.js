import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

// Times are epoch milliseconds, dates are YYYY-MM-DD, money is in minor units (e.g. paise, cents).
const SCHEMA = `
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;

CREATE TABLE departments (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL
);
CREATE TABLE classes (
  id INTEGER PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  name TEXT NOT NULL, year INTEGER NOT NULL, section TEXT NOT NULL,
  guide_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (name, year, section)
);
CREATE INDEX classes_department ON classes(department_id);
CREATE INDEX classes_guide ON classes(guide_id);

CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin','staff','student','canteen','print')),
  username TEXT UNIQUE COLLATE NOCASE, password_hash TEXT,
  name TEXT NOT NULL, email TEXT, phone TEXT, address TEXT, photo TEXT,
  position TEXT CHECK (position IN ('lecturer','hod','principal','facilities')),
  department_id INTEGER REFERENCES departments(id),
  class_id INTEGER REFERENCES classes(id),
  regno TEXT UNIQUE COLLATE NOCASE, gender TEXT, dob TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  must_change INTEGER NOT NULL DEFAULT 0,
  activation_hash TEXT, activation_expires INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX users_class ON users(class_id, name) WHERE class_id IS NOT NULL;
CREATE INDEX users_role ON users(role, name);
CREATE INDEX users_department ON users(department_id) WHERE department_id IS NOT NULL;

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE subjects (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  code TEXT NOT NULL, name TEXT NOT NULL,
  staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (class_id, code)
);
CREATE INDEX subjects_staff ON subjects(staff_id);

CREATE TABLE notes (
  id INTEGER PRIMARY KEY,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  uploader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '',
  file_key TEXT NOT NULL, file_name TEXT NOT NULL, size INTEGER NOT NULL, pages INTEGER NOT NULL,
  closes_at INTEGER NOT NULL, downloads INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX notes_subject ON notes(subject_id, created_at DESC);
CREATE INDEX notes_created ON notes(created_at DESC);

CREATE TABLE print_orders (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  note_id INTEGER REFERENCES notes(id) ON DELETE SET NULL, title TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pages INTEGER NOT NULL, copies INTEGER NOT NULL,
  color INTEGER NOT NULL, layout TEXT NOT NULL CHECK (layout IN ('single','double','compact')),
  amount INTEGER NOT NULL,
  pay_method TEXT NOT NULL CHECK (pay_method IN ('cash','online')), paid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('unpaid','queued','ready','collected','cancelled')),
  created_at INTEGER NOT NULL
);
CREATE INDEX print_orders_user ON print_orders(user_id, created_at DESC);
CREATE INDEX print_orders_status ON print_orders(status, note_id);
CREATE INDEX print_orders_note ON print_orders(note_id);

CREATE TABLE menu_items (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
  veg INTEGER NOT NULL, price INTEGER NOT NULL, image TEXT, available INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE cart_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL, PRIMARY KEY (user_id, item_id)
) WITHOUT ROWID;
CREATE TABLE food_orders (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  pay_method TEXT NOT NULL CHECK (pay_method IN ('cash','online')), paid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('unpaid','queued','ready','collected','cancelled')),
  created_at INTEGER NOT NULL
);
CREATE INDEX food_orders_user ON food_orders(user_id, created_at DESC);
CREATE INDEX food_orders_status ON food_orders(status, created_at);
CREATE INDEX food_orders_created ON food_orders(created_at);
CREATE TABLE food_order_items (
  order_id INTEGER NOT NULL REFERENCES food_orders(id) ON DELETE CASCADE,
  line INTEGER NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL,
  PRIMARY KEY (order_id, line)
) WITHOUT ROWID;

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('food','print')), order_id INTEGER NOT NULL,
  amount INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','failed','paid')),
  created_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX payments_order ON payments(kind, order_id);
CREATE INDEX payments_user ON payments(user_id);

CREATE TABLE complaints (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  anonymous INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL CHECK (type IN ('staff','facilities','other')),
  staff_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  department_id INTEGER REFERENCES departments(id),
  subject TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','review','resolved')),
  response TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX complaints_status ON complaints(status, created_at DESC);
CREATE INDEX complaints_student ON complaints(student_id, created_at DESC);

CREATE TABLE elections (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX elections_class ON elections(class_id, ends_at DESC);
CREATE TABLE candidates (
  id INTEGER PRIMARY KEY,
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  statement TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0, votes INTEGER NOT NULL DEFAULT 0,
  UNIQUE (election_id, student_id)
);
-- Records who has voted, never whom they voted for.
CREATE TABLE ballots (
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (election_id, student_id)
) WITHOUT ROWID;
`;

/** Opens (and if needed creates) the database in a folder. */
export function openStore(dir, cacheKb = 16000) {
  mkdirSync(join(dir, 'uploads'), { recursive: true });
  const db = new DatabaseSync(join(dir, 'portal.db'));
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA temp_store = MEMORY; PRAGMA cache_size = -${cacheKb};`);
  const isNew = db.prepare('PRAGMA user_version').get().user_version === 0;
  if (isNew) db.exec(`BEGIN; ${SCHEMA} PRAGMA user_version = 1; COMMIT;`);
  return { db, dir, isNew, cache: new Map(), settings: undefined };
}
// Normally everything uses the main store. The public demo (src/demo.js) runs each
// visitor's requests inside their own copy, so visitors never see each other's changes.
const main = openStore(config.dataDir), scope = new AsyncLocalStorage();
export const { db, isNew } = main;
export const store = () => scope.getStore() ?? main;
export const withStore = (s, fn) => scope.run(s, fn);

const stmt = (sql) => {
  const { db, cache } = store();
  let s = cache.get(sql);
  if (!s) cache.set(sql, (s = db.prepare(sql)));
  return s;
};
export const all = (sql, ...args) => stmt(sql).all(...args);
export const get = (sql, ...args) => stmt(sql).get(...args);
export const run = (sql, ...args) => stmt(sql).run(...args);
export const val = (sql, ...args) => { const r = get(sql, ...args); return r && Object.values(r)[0]; };

/** Runs a synchronous function inside one transaction. */
export function tx(fn) {
  const { db } = store();
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

/** Escapes a user's text for use inside LIKE ... ESCAPE '\\'. */
export const like = (s) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

const DEFAULTS = {
  name: 'Campus Portal', tagline: 'Notes, prints, meals and campus life in one place',
  contact_email: 'office@example.com', contact_phone: '', logo: '', accent: '#0b6b57',
  currency: 'INR', locale: 'en-IN', timezone: 'Asia/Kolkata',
  mod_notes: '1', mod_printing: '1', mod_canteen: '1', mod_complaints: '1', mod_elections: '1',
  staff_edit_students: '1', online_payments: 'demo', demo: '0', setup_hash: '',
  term: '', term_start: '', term_end: '',
  mono_single: '100', mono_double: '200', color_single: '1000', color_double: '1500',
};
export function settings() {
  return store().settings ??= { ...DEFAULTS, ...Object.fromEntries(all('SELECT key, value FROM settings').map((r) => [r.key, r.value])) };
}
/** Is a module switched on? Printing works from shared notes, so it needs Notes as well. */
export const moduleOn = (m, s = settings()) => s[`mod_${m}`] === '1' && (m !== 'printing' || s.mod_notes === '1');
export function saveSettings(values) {
  for (const [k, v] of Object.entries(values)) {
    if (!(k in DEFAULTS)) throw new Error(`Unknown setting ${k}`);
    run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', k, String(v));
  }
  store().settings = undefined;
}

/** Empties every table. */
export function wipe() {
  const { db } = store();
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    tx(() => {
      for (const { name } of all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")) db.exec(`DELETE FROM "${name}"`);
    });
  } finally { db.exec('PRAGMA foreign_keys = ON'); store().settings = undefined; }
}
