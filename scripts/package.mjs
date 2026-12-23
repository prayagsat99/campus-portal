// Builds the download: dist/campus-portal-<version>.zip and its SHA-256 checksum.
// The one dependency is included, so people don't need npm or an internet connection to start.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';

const root = join(import.meta.dirname, '..'), { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
// An explicit list: data, .env and anything else private can never slip in.
const INCLUDE = ['server.js', 'package.json', 'package-lock.json', 'README.md', 'LICENSE', 'CREDITS.md', '.env.example', 'Dockerfile', '.dockerignore', 'start-windows.bat', 'start-mac-linux.command', 'src', 'public', 'scripts', 'test', 'node_modules/qrcode-generator'];
if (!existsSync(join(root, 'node_modules/qrcode-generator'))) throw new Error('Run npm install first.');
const files = INCLUDE.flatMap((p) => statSync(join(root, p)).isDirectory() ? readdirSync(join(root, p), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(root.length + 1).replaceAll('\\', '/')) : [p]).sort();

const local = [], central = []; let at = 0;
for (const f of files) {
  let raw = readFileSync(join(root, f));
  if (f.endsWith('.command')) raw = Buffer.from(raw.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
  const name = Buffer.from(`campus-portal/${f}`), small = deflateRawSync(raw, { level: 9 }), packed = small.length < raw.length ? small : raw;
  const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(packed === small ? 8 : 0, 4); h.writeUInt16LE(((2026 - 1980) << 9) | (1 << 5) | 1, 8); h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(packed.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
  local.push(Buffer.from('PK\x03\x04', 'latin1'), h, name, packed);
  const tail = Buffer.alloc(14); tail.writeUInt32LE(((f.endsWith('.command') ? 0o100755 : 0o100644) << 16) >>> 0, 6); tail.writeUInt32LE(at, 10);
  central.push(Buffer.from('PK\x01\x02\x14\x03', 'latin1'), h, tail, name);
  at += 30 + name.length + packed.length;
}
const dir = Buffer.concat(central), end = Buffer.alloc(22); end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
const zip = Buffer.concat([...local, dir, end]), name = `campus-portal-${version}.zip`, sha = createHash('sha256').update(zip).digest('hex');
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', name), zip); writeFileSync(join(root, 'dist', `${name}.sha256`), `${sha}  ${name}\n`);
console.log(`dist/${name}  ${files.length} files, ${(zip.length / 1e6).toFixed(2)} MB\nsha256 ${sha}`);
