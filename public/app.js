// Everything works without this file; it only smooths the edges.
const $ = (s, el = document) => el.querySelector(s);

// Ask before anything destructive, and stop double submits.
let approved;
document.addEventListener('submit', async (e) => {
  const form = e.target, btn = e.submitter, ask = btn?.dataset.confirm;
  if (ask && approved !== btn) {
    e.preventDefault();
    const d = document.createElement('dialog');
    d.innerHTML = '<p></p><form method="dialog" class="actions"><button class="btn" value="">Cancel</button><button class="btn primary" value="yes"></button></form>';
    $('p', d).textContent = ask;
    $('[value=yes]', d).textContent = btn.dataset.yes || btn.textContent.trim() || 'Continue';
    if (btn.classList.contains('danger')) $('[value=yes]', d).classList.add('danger');
    d.addEventListener('close', () => {
      d.remove();
      if (d.returnValue === 'yes') { approved = btn; form.requestSubmit(btn); approved = undefined; } else btn.focus();
    });
    document.body.append(d);
    d.showModal();
    return;
  }
  if (form.method !== 'post') return;
  if (form.dataset.sent) return e.preventDefault();
  form.dataset.sent = '1';
  btn?.setAttribute('aria-busy', 'true');
});
// Coming back with the browser's Back button must leave forms usable.
addEventListener('pageshow', (e) => { if (e.persisted) for (const f of document.forms) { delete f.dataset.sent; $('[aria-busy]', f)?.removeAttribute('aria-busy'); } });

document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.matches('[data-submit]')) return el.form.requestSubmit();
  if (el.matches('[data-all]')) for (const c of document.querySelectorAll('input[name=ids]')) c.checked = el.checked;
  if (el.matches('[data-shrink]') && el.files[0]) {
    // Shrink pictures in the browser: faster uploads, smaller pages.
    const max = +el.dataset.shrink;
    try {
      const bmp = await createImageBitmap(el.files[0]), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8));
      if (blob && blob.size < el.files[0].size) { const t = new DataTransfer(); t.items.add(new File([blob], 'picture.webp', { type: blob.type })); el.files = t.files; }
    } catch { /* the server checks the original instead */ }
  }
});
document.addEventListener('click', (e) => { if (e.target.closest('[data-print]')) print(); });

// Live price on the print order form.
const pf = $('form[data-prices]');
if (pf) {
  const prices = JSON.parse(pf.dataset.prices), fmt = new Intl.NumberFormat(pf.dataset.locale, { style: 'currency', currency: pf.dataset.currency, trailingZeroDisplay: 'stripIfInteger' });
  const update = () => { const d = new FormData(pf); $('output', pf).value = fmt.format(prices[d.get('spec')] * Math.max(1, d.get('copies') || 1) / pf.dataset.unit); };
  pf.addEventListener('input', update); update();
}
$('[aria-invalid=true]')?.focus();
