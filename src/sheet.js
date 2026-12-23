import { inflateRawSync } from 'node:zlib';

/** Reads the first sheet of an .xlsx, or a .csv, into rows of strings. */
export const readSheet = (buf) => buf[0] === 0x50 && buf[1] === 0x4b ? readXlsx(buf) : readCsv(buf.toString('utf8'));

export function readCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split('\n', 1)[0], sep = first.split(';').length > first.split(',').length ? ';' : first.includes('\t') ? '\t' : ',';
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === sep) { rows.at(-1).push(cell.trim()); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows.filter((r) => r.some(Boolean));
}

// Text beginning with these characters would run as a formula when opened in a spreadsheet.
const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
export const writeCsv = (rows) => `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

function unzip(buf, wanted) {
  const eocd = buf.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  if (eocd < 0) throw new Error('not a zip file');
  const out = {}; let budget = 30 * 1024 * 1024, p = buf.readUInt32LE(eocd + 16);
  for (let n = buf.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    if (wanted.test(name)) {
      const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), data = buf.subarray(start, start + packed);
      if (budget <= 0) throw new Error('spreadsheet too large');
      const body = method ? inflateRawSync(data, { maxOutputLength: budget }) : data;
      budget -= body.length; out[name] = body.toString('utf8');
    }
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
const unxml = (s) => s.replace(/<[^>]+>/g, '').replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e.toLowerCase()] ?? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)));
function readXlsx(buf) {
  const parts = unzip(buf, /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/);
  const sheet = parts[Object.keys(parts).filter((k) => k.includes('worksheets')).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0]];
  if (!sheet) throw new Error('no worksheet found');
  const shared = [...(parts['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unxml(m[1]));
  return [...sheet.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(([, row]) => {
    const cells = [];
    for (const [, attrs, body = ''] of row.matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = [...(/r="([A-Z]+)/.exec(attrs)?.[1] || 'A')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      if (col > 100) continue;
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '';
      cells[col] = (/t="s"/.test(attrs) ? shared[+v] ?? '' : /t="inlineStr"/.test(attrs) ? unxml(body) : unxml(v)).trim();
    }
    return Array.from(cells, (c) => c ?? '');
  }).filter((r) => r.some(Boolean));
}

/** Accepts 2004-08-21, 21/08/2004, 21-08-2004 or an Excel day number. Returns YYYY-MM-DD or null. */
export function parseDate(s) {
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5).toISOString().slice(0, 10);
  const a = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), b = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  const [y, m, d] = a ? a.slice(1) : b ? [b[3], b[2], b[1]] : [];
  if (!y) return null;
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, t = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(+t) && t.toISOString().startsWith(iso) ? iso : null;
}
