import { createReadStream, statSync, readdirSync } from 'node:fs';
import { writeFile, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join, extname } from 'node:path';
import { store } from './db.js';
import { TYPES, notFound } from './http.js';

const file = (key) => join(store().dir, 'uploads', key);
const KEY = /^[a-f0-9]{32}\.(webp|png|jpg|pdf|zip|docx)$/;

/** Saves under a random name, so nothing a user types ever becomes a file path. */
export async function save(buffer, ext) {
  store().allow?.(buffer.length); // the public demo limits how much a visitor can store
  const key = randomBytes(16).toString('hex') + ext;
  await writeFile(file(key), buffer, { flag: 'wx' });
  return key;
}
export const remove = (key) => key && KEY.test(key) ? unlink(file(key)).catch(() => {}) : undefined;
export const removeAll = () => Promise.all(readdirSync(file('')).filter((f) => KEY.test(f)).map(remove));

export function open(key, headers, cache) {
  if (!KEY.test(key)) notFound();
  const path = file(key);
  let size; try { size = statSync(path).size; } catch { notFound('That file is no longer available.'); }
  return { stream: createReadStream(path), size, type: TYPES[extname(key)], headers, cache };
}
export const attachment = (name) => ({ 'content-disposition': `attachment; filename="${name.replace(/[^\w.\- ]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}` });

const starts = (b, ...bytes) => bytes.every((x, i) => b[i] === x);
/** Trusts the file's own first bytes, not its name. */
export function imageType(b) {
  if (starts(b, 0x89, 0x50, 0x4e, 0x47)) return '.png';
  if (starts(b, 0xff, 0xd8, 0xff)) return '.jpg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return null;
}
export function documentType(b, name) {
  const ext = extname(name).toLowerCase();
  if (ext === '.pdf' && b.subarray(0, 1024).includes('%PDF-')) return ext;
  if ((ext === '.docx' || ext === '.zip') && starts(b, 0x50, 0x4b)) return ext;
  return null;
}
/** Reads an optional uploaded picture. Returns { key } , { error } or {}. */
export async function saveImage(file) {
  if (!file || typeof file === 'string' || !file.size) return {};
  if (file.size > 2 * 1024 * 1024) return { error: 'Choose a picture smaller than 2 MB.' };
  const b = Buffer.from(await file.arrayBuffer()), ext = imageType(b);
  return ext ? { key: await save(b, ext) } : { error: 'Choose a JPG, PNG or WebP picture.' };
}
