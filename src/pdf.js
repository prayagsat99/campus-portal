import { inflateSync } from 'node:zlib';

/** Counts the pages of a PDF. Returns 0 when it can't tell (e.g. encrypted files). */
export function countPages(buf) {
  const re = /\/Type\s*\/Page(?![A-Za-z])/g;
  const text = buf.toString('latin1');
  let n = (text.match(re) || []).length;
  if (n) return n;
  // Newer PDFs keep page objects inside compressed object streams.
  const obj = /\/Type\s*\/ObjStm[\s\S]{0,400}?stream\r?\n/g;
  let budget = 64 * 1024 * 1024;
  for (let m; (m = obj.exec(text)) && budget > 0;) {
    const start = m.index + m[0].length, end = text.indexOf('endstream', start);
    try { const out = inflateSync(buf.subarray(start, end), { maxOutputLength: Math.min(budget, 16 * 1024 * 1024), finishFlush: 2 }); budget -= out.length; n += (out.toString('latin1').match(re) || []).length; } catch { /* not a deflate stream */ }
  }
  return n;
}

/** Writes a small, valid text-only PDF. Used for the demo notes. */
export function makePdf(title, pages) {
  const clean = (s) => s.replace(/[^\x20-\x7e]/g, '-').replace(/[\\()]/g, '\\$&');
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]/Count ${pages.length}>>`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>'];
  pages.forEach((lines, i) => {
    const body = `BT /B 20 Tf 60 770 Td (${clean(title)}) Tj /F 12 Tf 0 -34 Td 18 TL ${lines.map((l) => `(${clean(l)}) Tj T*`).join(' ')} ET BT /F 10 Tf 60 40 Td (Page ${i + 1} of ${pages.length}) Tj ET`;
    objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R/B 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${body.length}>>stream\n${body}\nendstream`);
  });
  let out = '%PDF-1.4\n'; const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
