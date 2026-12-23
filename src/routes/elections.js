import { route, forbidden, notFound } from '../http.js';
import { html } from '../html.js';
import { all, get, run, tx } from '../db.js';
import { page, head, field, button, link, errorNote, post, table, empty, badge, className, note, avatar } from '../ui.js';
import { visibleClasses, canRunElection, classById } from '../access.js';
import { dateTime, toLocal, fromLocal, plural } from '../format.js';

const ANY = { roles: ['admin', 'staff', 'student'], module: 'elections' }, STAFFSIDE = { roles: ['admin', 'staff'], module: 'elections' }, STUDENT = { roles: ['student'], module: 'elections' };
export const phase = (e, now = Date.now()) => now < e.starts_at ? 'soon' : now < e.ends_at ? 'open' : 'over';
const phaseBadge = (e) => ({ soon: badge('Nominations open', 'info'), open: badge('Voting open', 'good'), over: badge('Finished', 'mute') })[phase(e)];

route('GET', '/elections', ANY, (ctx) => {
  const classes = new Map(visibleClasses(ctx.user).map((c) => [c.id, c])), rows = all('SELECT e.*, (SELECT count(*) FROM candidates WHERE election_id = e.id AND approved = 1) AS n FROM elections e WHERE class_id IN (SELECT value FROM json_each(?)) ORDER BY ends_at DESC LIMIT 100', JSON.stringify([...classes.keys()])), can = ctx.user.role !== 'student' && [...classes.values()].some((c) => canRunElection(ctx.user, c));
  return page(ctx, 'Elections', html`${head('Elections', { sub: 'Class representative elections. One student, one secret vote.', actions: can && link('/elections/new', 'New election', { kind: 'primary', ic: 'plus' }) })}${rows.length ? table([['Election', (e) => html`<a href="/elections/${e.id}">${e.title}</a>`, { main: true }], ['Class', (e) => className(classes.get(e.class_id))], ['Candidates', (e) => e.n, { num: true }], ['Voting', (e) => html`${dateTime(e.starts_at)}<small>until ${dateTime(e.ends_at)}</small>`], ['Status', phaseBadge]], rows, 'Elections') : empty('vote', 'No elections', ctx.user.role === 'student' ? 'Your class guide will announce the next election here.' : 'Create an election for one of your classes.', can && link('/elections/new', 'New election', { kind: 'primary' }))}`);
});
const form = (ctx, v, errors, id) => page(ctx, id ? 'Edit election' : 'New election', html`${head(id ? 'Edit election' : 'New election', { back: id ? [`/elections/${id}`, 'Election'] : ['/elections', 'Elections'] })}${errorNote(errors)}<form method="post" action="${id ? `/elections/${id}/edit` : '/elections/new'}" class="card form">${field({ name: 'title', label: 'Title', value: v.title, error: errors?.title, attrs: { required: true, maxlength: 80 } })}${!id && field({ name: 'class_id', label: 'Class', value: v.class_id, error: errors?.class_id, options: visibleClasses(ctx.user).filter((c) => canRunElection(ctx.user, c)).map((c) => [c.id, className(c)]) })}<div class="grid2">${field({ name: 'starts', label: 'Voting opens', type: 'datetime-local', value: v.starts, error: errors?.starts, hint: 'Students can stand until this time.', attrs: { required: true } })}${field({ name: 'ends', label: 'Voting closes', type: 'datetime-local', value: v.ends, error: errors?.ends, attrs: { required: true } })}</div><div class="actions">${button(id ? 'Save changes' : 'Create election', { kind: 'primary' })}</div></form>`);
function read(ctx) {
  const v = { title: ctx.f('title', 80), class_id: Number(ctx.f('class_id')), starts: ctx.f('starts', 16), ends: ctx.f('ends', 16) }, e = {}, a = fromLocal(v.starts), b = fromLocal(v.ends);
  if (!v.title) e.title = 'Enter a title.'; if (!(a > Date.now())) e.starts = 'Choose a time in the future.'; if (!(b > a)) e.ends = 'Voting must close after it opens.';
  return { v, e, a, b };
}
route('GET', '/elections/new', STAFFSIDE, (ctx) => visibleClasses(ctx.user).some((c) => canRunElection(ctx.user, c)) ? form(ctx, { title: 'Class representative', starts: toLocal(Date.now() + 7 * 864e5).slice(0, 11) + '09:00', ends: toLocal(Date.now() + 7 * 864e5).slice(0, 11) + '17:00' }) : forbidden());
route('POST', '/elections/new', STAFFSIDE, (ctx) => {
  const { v, e, a, b } = read(ctx);
  if (!visibleClasses(ctx.user).some((c) => c.id === v.class_id && canRunElection(ctx.user, c))) e.class_id = 'Choose one of your classes.';
  if (Object.keys(e).length) return { status: 422, body: form(ctx, v, e) };
  return ctx.go(`/elections/${run('INSERT INTO elections (title, class_id, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?)', v.title, v.class_id, a, b, Date.now()).lastInsertRowid}`, 'Election created. Students in the class can now stand.');
});
function find(ctx, manage) {
  const e = get('SELECT * FROM elections WHERE id = ?', Number(ctx.params.id) || 0) ?? notFound('We couldn’t find that election.'), c = classById(e.class_id);
  if (!visibleClasses(ctx.user).some((x) => x.id === c.id) || (manage && !canRunElection(ctx.user, c))) forbidden();
  return { e, c, can: ctx.user.role !== 'student' && canRunElection(ctx.user, c) };
}
route('GET', '/elections/:id/edit', STAFFSIDE, (ctx) => { const { e } = find(ctx, true); return phase(e) === 'soon' ? form(ctx, { ...e, starts: toLocal(e.starts_at), ends: toLocal(e.ends_at) }, null, e.id) : ctx.go(`/elections/${e.id}`, 'Voting has started, so this election can’t be changed.', 'error'); });
route('POST', '/elections/:id/edit', STAFFSIDE, (ctx) => {
  const { e: el } = find(ctx, true), { v, e, a, b } = read(ctx); if (phase(el) !== 'soon') forbidden('Voting has started, so this election can’t be changed.');
  if (Object.keys(e).length) return { status: 422, body: form(ctx, v, e, el.id) };
  run('UPDATE elections SET title = ?, starts_at = ?, ends_at = ? WHERE id = ?', v.title, a, b, el.id); return ctx.go(`/elections/${el.id}`, 'Changes saved.');
});
route('POST', '/elections/:id/delete', STAFFSIDE, (ctx) => { const { e } = find(ctx, true); run('DELETE FROM elections WHERE id = ?', e.id); return ctx.go('/elections', 'Election deleted.'); });

route('GET', '/elections/:id', ANY, (ctx) => {
  const { e, c, can } = find(ctx), now = phase(e), u = ctx.user, student = u.role === 'student';
  const cands = all(`SELECT k.*, u.name, u.photo FROM candidates k JOIN users u ON u.id = k.student_id WHERE k.election_id = ? ORDER BY ${now === 'over' ? 'k.votes DESC, u.name' : 'u.name'}`, e.id), live = cands.filter((k) => k.approved), mine = cands.find((k) => k.student_id === u.id);
  const voted = student && get('SELECT 1 FROM ballots WHERE election_id = ? AND student_id = ?', e.id, u.id), turnout = get("SELECT (SELECT count(*) FROM ballots WHERE election_id = ?) AS voted, (SELECT count(*) FROM users WHERE class_id = ? AND role = 'student' AND active = 1) AS total", e.id, e.class_id);
  const top = Math.max(0, ...live.map((k) => k.votes)), sum = live.reduce((a, k) => a + k.votes, 0), winners = live.filter((k) => top > 0 && k.votes === top);
  const who = (k, extra) => html`<li><div class="person">${avatar(k)}<div><b>${k.name}</b><small>${k.statement}</small></div></div>${extra}</li>`;
  const body = now === 'over' ? html`<section class="card"><h2>${!winners.length ? 'No votes were cast' : winners.length > 1 ? `Tie: ${winners.map((w) => w.name).join(' and ')}` : `${winners[0].name} won`}</h2><ul class="result">${live.map((k) => html`<li class="${winners.includes(k) ? 'win' : ''}"><div class="line"><b>${k.name}</b><span class="num">${plural(k.votes, 'vote')}, ${sum ? Math.round(k.votes / sum * 100) : 0}%</span></div><svg class="bar" aria-hidden="true"><rect width="${sum ? (k.votes / sum * 100).toFixed(1) : 0}%" height="100%"/></svg></li>`)}</ul></section>`
    : now === 'open' && student && !voted && live.length ? html`<form method="post" action="/elections/${e.id}/vote" class="card form"><fieldset class="choices"><legend>Choose one candidate</legend>${live.map((k) => html`<label class="choice"><input type="radio" name="candidate" value="${k.id}" required>${avatar(k)}<span>${k.name}<small>${k.statement}</small></span></label>`)}</fieldset>${button('Cast my vote', { kind: 'primary', ic: 'vote', confirm: 'Cast your vote? You can’t change it afterwards.' })}</form>`
    : html`<section class="card"><h2>Candidates</h2>${live.length ? html`<ul class="rows">${live.map((k) => who(k))}</ul>` : html`<p class="soft">No approved candidates yet.</p>`}</section>`;
  const pending = cands.filter((k) => !k.approved);
  return page(ctx, e.title, html`${head(e.title, { back: ['/elections', 'Elections'], sub: className(c), actions: can && html`${now === 'soon' && link(`/elections/${e.id}/edit`, 'Edit', { ic: 'pencil' })}${post(`/elections/${e.id}/delete`, button('Delete', { danger: true, ic: 'trash-2', confirm: `Delete “${e.title}” and all its votes? This can’t be undone.` }))}` })}
${voted && now === 'open' && note('good', html`<p>Your vote is in. Results appear here when voting closes.</p>`)}<div class="split"><div class="stack">${body}
${can && now === 'soon' && pending.length > 0 && html`<section class="card"><h2>Waiting for approval</h2><ul class="rows">${pending.map((k) => who(k, html`<div class="actions">${post(`/elections/${e.id}/candidates/${k.id}`, html`${button('Approve', { name: 'do', value: 'yes', kind: 'small primary' })}`)}${post(`/elections/${e.id}/candidates/${k.id}`, button('Decline', { name: 'do', value: 'no', kind: 'small', confirm: `Decline ${k.name}’s nomination?` }))}</div>`))}</ul></section>`}
${student && now === 'soon' && (mine ? html`<section class="card"><h2>Your nomination</h2><p class="prose">${mine.statement}</p><p>${mine.approved ? badge('Approved', 'good') : badge('Waiting for approval', 'warn')}</p>${post(`/elections/${e.id}/withdraw`, button('Withdraw', { confirm: 'Withdraw your nomination?' }))}</section>` : html`<form method="post" action="/elections/${e.id}/stand" class="card form"><h2>Stand for election</h2>${field({ name: 'statement', label: 'Why should your class choose you?', type: 'textarea', rows: 3, attrs: { required: true, maxlength: 300 } })}<div class="actions">${button('Send nomination', { kind: 'primary' })}</div></form>`)}</div>
<section class="card"><dl class="facts"><div><dt>Status</dt><dd>${phaseBadge(e)}</dd></div><div><dt>Voting opens</dt><dd>${dateTime(e.starts_at)}</dd></div><div><dt>Voting closes</dt><dd>${dateTime(e.ends_at)}</dd></div>${now !== 'soon' && html`<div><dt>Turnout</dt><dd>${turnout.voted} of ${turnout.total}</dd></div>`}</dl></section></div>`);
});
route('POST', '/elections/:id/stand', STUDENT, (ctx) => {
  const { e } = find(ctx), s = ctx.f('statement', 300), to = `/elections/${e.id}`;
  if (phase(e) !== 'soon') return ctx.go(to, 'Nominations have closed.', 'error'); if (!s) return ctx.go(to, 'Write a short statement.', 'error');
  run('INSERT INTO candidates (election_id, student_id, statement) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', e.id, ctx.user.id, s); return ctx.go(to, 'Nomination sent. Your class guide will review it.');
});
route('POST', '/elections/:id/withdraw', STUDENT, (ctx) => { const { e } = find(ctx); if (phase(e) !== 'soon') return ctx.go(`/elections/${e.id}`, 'Voting has started, so you can’t withdraw.', 'error'); run('DELETE FROM candidates WHERE election_id = ? AND student_id = ?', e.id, ctx.user.id); return ctx.go(`/elections/${e.id}`, 'Nomination withdrawn.'); });
route('POST', '/elections/:id/candidates/:cand', STAFFSIDE, (ctx) => {
  const { e } = find(ctx, true), id = Number(ctx.params.cand) || 0, to = `/elections/${e.id}`; if (phase(e) !== 'soon') return ctx.go(to, 'Voting has started, so candidates can’t change.', 'error');
  if (ctx.f('do') === 'yes') run('UPDATE candidates SET approved = 1 WHERE id = ? AND election_id = ?', id, e.id); else run('DELETE FROM candidates WHERE id = ? AND election_id = ? AND approved = 0', id, e.id);
  return ctx.go(to, ctx.f('do') === 'yes' ? 'Candidate approved.' : 'Nomination declined.');
});
route('POST', '/elections/:id/vote', STUDENT, (ctx) => {
  const { e } = find(ctx), to = `/elections/${e.id}`; if (phase(e) !== 'open') return ctx.go(to, 'Voting isn’t open.', 'error');
  // The ballot row and the vote count change together or not at all; the primary key stops a second vote.
  const ok = tx(() => {
    const k = get('SELECT id FROM candidates WHERE id = ? AND election_id = ? AND approved = 1', Number(ctx.f('candidate')) || 0, e.id);
    if (!k || !run('INSERT INTO ballots VALUES (?, ?) ON CONFLICT DO NOTHING', e.id, ctx.user.id).changes) return false;
    return run('UPDATE candidates SET votes = votes + 1 WHERE id = ?', k.id).changes === 1;
  });
  return ok ? ctx.go(to, 'Thank you. Your vote is counted.') : ctx.go(to, 'Your vote wasn’t counted. You may have voted already.', 'error');
});
