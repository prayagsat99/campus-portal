// The site works without this file. It adds search, larger screenshots, copy buttons and the donation message.
const root = new URL(document.querySelector('script[data-root]').dataset.root, location.href), $ = (s) => document.querySelector(s);

const menu = $('.menu'); if (menu && matchMedia('(max-width: 900px)').matches) menu.open = false;

const q = $('#q'), found = $('#found');
if (q) {
  let index, hits = [];
  const load = async () => index ??= await (await fetch(new URL('search.json', root))).json();
  const find = async () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean); found.replaceChildren(); found.hidden = !words.length; if (!words.length) return;
    const pages = await load(), typed = q.value.toLowerCase().trim();
    hits = pages.map((p) => {
      const t = p.t.toLowerCase(), x = p.x.toLowerCase(), head = p.h.find(([, h]) => words.every((w) => h.toLowerCase().includes(w)));
      if (!words.every((w) => t.includes(w) || x.includes(w))) return null;
      const at = Math.max(0, x.indexOf(typed) >= 0 ? x.indexOf(typed) : x.indexOf(words[0]));
      return { p, head, at, score: (words.every((w) => t.includes(w)) ? 10 : 0) + (head ? 5 : 0) + (x.includes(typed) ? 2 : 0) };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
    for (const { p, head, at } of hits) {
      const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('small');
      a.href = new URL(p.p + (head ? `#${head[0]}` : ''), root); b.textContent = head ? `${p.t}: ${head[1]}` : p.t; s.textContent = `${at > 30 ? '… ' : ''}${p.x.slice(Math.max(0, at - 30), at + 70)} …`; a.append(b, s); li.append(a); found.append(li);
    }
    if (!hits.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = 'Nothing found. Try another word.'; found.append(li); }
  };
  q.addEventListener('focus', load, { once: true }); q.addEventListener('input', find);
  q.addEventListener('keydown', (e) => { if (e.key === 'Escape') { q.value = ''; find(); } if (e.key === 'Enter') found.querySelector('a')?.click(); });
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-zoom]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault(); const d = document.createElement('dialog'), img = new Image(), close = document.createElement('button');
  d.className = 'zoom'; d.setAttribute('aria-label', 'Larger screenshot'); img.src = a.href; img.alt = a.querySelector('img').alt; close.textContent = 'Close'; close.className = 'btn small';
  d.append(close, img); document.body.append(d); d.addEventListener('click', () => d.close()); d.addEventListener('close', () => { d.remove(); a.focus(); }); d.showModal();
});

for (const pre of document.querySelectorAll('pre')) {
  const b = document.createElement('button'); b.className = 'copy'; b.type = 'button'; b.textContent = 'Copy';
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(pre.querySelector('code').textContent.trimEnd()); b.textContent = 'Copied'; } catch { b.textContent = 'Press Ctrl+C'; getSelection().selectAllChildren(pre.querySelector('code')); } setTimeout(() => { b.textContent = 'Copy'; }, 1500); });
  const box = document.createElement('div'); box.className = 'code'; pre.replaceWith(box); box.append(pre, b);
}

document.addEventListener('click', async (e) => { const b = e.target.closest('[data-copy]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.addr')); } });

// The campus drawing: a pause button, and no movement at all for visitors who asked their device for less motion.
const campus = $('.campus');
if (campus) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { campus.setCurrentTime(3); campus.pauseAnimations(); } else {
    const b = document.createElement('button'), box = campus.parentElement; b.type = 'button'; b.className = 'still'; b.textContent = 'Pause'; b.setAttribute('aria-label', 'Pause the moving picture');
    b.addEventListener('click', () => { const on = box.classList.toggle('paused'); campus[on ? 'pauseAnimations' : 'unpauseAnimations'](); b.textContent = on ? 'Play' : 'Pause'; b.setAttribute('aria-label', `${b.textContent} the moving picture`); }); box.append(b);
    new IntersectionObserver(([x]) => { if (!box.classList.contains('paused')) campus[x.isIntersecting ? 'unpauseAnimations' : 'pauseAnimations'](); }).observe(campus);
  }
}

// "Make it your own": the typed name appears in the preview. Colours and modules are plain CSS. The name never leaves the page.
$('#mk-name')?.addEventListener('input', (e) => {
  const name = e.target.value.trim() || 'Your College', words = name.split(/\s+/).filter((w) => !/^(of|the|and|for)$/i.test(w));
  $('#mk-out').textContent = $('#mk-hi').textContent = name; $('#mk-logo').textContent = (words.length ? words : [name]).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
});

// "Back to top" appears after one screen of scrolling.
const toTop = $('.to-top'), nearTop = () => toTop.classList.toggle('show', scrollY > innerHeight * 0.9);
addEventListener('scroll', nearTop, { passive: true }); nearTop();
toTop.addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0 }); $('.brand').focus({ preventScroll: true }); });

// The header menu closes when you click elsewhere, choose a link or press Escape.
const mega = $('.mega');
document.addEventListener('click', (e) => { if (mega.open && (!mega.contains(e.target) || e.target.closest('.panel a'))) mega.open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mega.open) { mega.open = false; mega.querySelector('summary').focus(); } });
mega.addEventListener('focusout', (e) => { if (e.relatedTarget && !mega.contains(e.relatedTarget)) mega.open = false; });

// Links about a topic choose it in the contact form.
const topic = $('#w-topic');
if (topic) {
  const pick = (n) => { if (topic.options[n]) topic.selectedIndex = n; };
  pick(new URLSearchParams(location.search).get('topic') ?? 0);
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-topic]'); if (a) { e.preventDefault(); pick(a.dataset.topic); $('#write').scrollIntoView(); $('#w-name').focus({ preventScroll: true }); } });
}

// The donation message opens by itself once in each visit, a few seconds after someone arrives. After a click on Donate
// it stays away for a year. Both are remembered in the visitor's own browser, and nothing is sent anywhere.
const ask = $('#ask');
if (ask) {
  const WAIT = 10e3, YEAR = 365 * 864e5, read = (box, k) => { try { return Number(box()[k]) || 0; } catch { return 0; } }, keep = (box, k, v) => { try { box()[k] = v; } catch { /* storage is switched off */ } };
  const visit = () => sessionStorage, always = () => localStorage;
  let shown = read(visit, 'asked') > 0; const began = read(visit, 'began') || Date.now(); keep(visit, 'began', began);
  const writing = () => [...document.querySelectorAll('.write [required]')].some((x) => x.value);
  const open = (title) => { if (title) $('#ask-t').textContent = title; shown = true; keep(visit, 'asked', 1); if (!ask.open) ask.showModal(); };
  const offer = (title) => {
    if (shown || Date.now() < read(always, 'gave-until')) return;
    // Wait while someone is typing, has begun a message, reads the menu or looks at a larger picture.
    if (document.hidden || $('dialog[open]') || mega.open || document.activeElement?.matches('input,textarea,select') || writing()) return void setTimeout(offer, 4000, title);
    open(title);
  };
  setTimeout(offer, Math.max(1500, began + WAIT - Date.now()));
  ask.addEventListener('click', (e) => { if (e.target === ask) ask.close(); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-paid]')) { keep(always, 'gave-until', Date.now() + YEAR); ask.close(); } else if (e.target.closest('[data-got]')) setTimeout(offer, 2500, 'Your download has started');
    else if (e.target.closest('[data-donate]') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); mega.open = false; open('Keep it free for the next student'); }
  });
  $('[data-share]').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(root.href); e.target.textContent = 'Link copied'; } catch { e.target.textContent = root.href; } });
}
