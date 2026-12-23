import { route, notFound } from '../http.js';
import { html } from '../html.js';
import { val, saveSettings, moduleOn } from '../db.js';
import { page, head, post, badge, icon } from '../ui.js';
import { plural } from '../format.js';

const ADMIN = { roles: ['admin'] };
/** Everything that can be switched off. `open` counts work that people would lose sight of. */
const MODULES = {
  notes: { name: 'Notes', ic: 'book-open', about: 'Lecturers share files with their classes and students download them.', who: 'Students, lecturers, heads of department' },
  printing: { name: 'Printing', ic: 'printer', about: 'Students order printed copies of notes and collect them from the print desk.', who: 'Students, print desk', needs: 'notes', open: () => [val("SELECT count(*) FROM print_orders WHERE status IN ('unpaid','queued','ready')"), 'unfinished print order'] },
  canteen: { name: 'Canteen', ic: 'utensils', about: 'Menu, cart, pickup codes and the kitchen queue.', who: 'Students, staff, canteen', open: () => [val("SELECT count(*) FROM food_orders WHERE status IN ('unpaid','queued','ready')"), 'unfinished food order'] },
  complaints: { name: 'Complaints', ic: 'message-square', about: 'Students raise problems, by name or anonymously, and follow the reply.', who: 'Students, heads of department, principal, facilities', open: () => [val("SELECT count(*) FROM complaints WHERE status <> 'resolved'"), 'unresolved complaint'] },
  elections: { name: 'Elections', ic: 'vote', about: 'Nominations, secret voting and results for class representatives.', who: 'Students, class guides, heads of department', open: () => [val('SELECT count(*) FROM elections WHERE ends_at > ?', Date.now()), 'election still running or planned', 'elections still running or planned'] },
};

route('GET', '/modules', ADMIN, (ctx) => page(ctx, 'Modules', html`${head('Modules', { sub: 'Turn parts of the portal on or off. Nothing is deleted: turn a module back on and everything is still there.' })}<ul class="modules">${Object.entries(MODULES).map(([key, m]) => {
  const wanted = ctx.settings[`mod_${key}`] === '1', on = moduleOn(key), [n, one, many] = m.open?.() ?? [0];
  const ask = `Turn off ${m.name}? It disappears from the menu for everyone.${key === 'notes' && moduleOn('printing') ? ' Printing stops too, because it needs Notes.' : ''}${n ? ` There ${n === 1 ? 'is' : 'are'} ${plural(n, one, many)}, hidden until you turn it back on.` : ''}`;
  return html`<li class="card${on ? '' : ' is-off'}"><div class="card-head"><h2>${icon(m.ic)}${m.name}</h2>${on ? badge('On', 'good') : wanted ? badge(`Needs ${MODULES[m.needs].name}`, 'warn') : badge('Off')}</div><p>${m.about}</p><p class="soft">Used by: ${m.who.toLowerCase()}.</p>
${post(`/modules/${key}`, html`<button class="switch" name="to" value="${wanted ? 'off' : 'on'}" role="switch" aria-checked="${wanted ? 'true' : 'false'}" aria-label="${m.name}"${wanted && html` data-confirm="${ask}" data-yes="Turn off"`}><span aria-hidden="true"></span>${wanted ? 'Turn off' : 'Turn on'}</button>`)}</li>`; })}</ul>
<p class="soft after">Students, staff, classes and subjects are always on, because every module relies on them.</p>`));
route('POST', '/modules/:key', ADMIN, (ctx) => {
  if (!Object.hasOwn(MODULES, ctx.params.key)) notFound();
  const on = ctx.f('to') === 'on', { name } = MODULES[ctx.params.key];
  saveSettings({ [`mod_${ctx.params.key}`]: on ? '1' : '0' });
  return ctx.go('/modules', `${name} is ${on ? 'on' : 'off'}.`);
});
