import { route, notFound } from '../http.js';
import { html } from '../html.js';
import { get, run } from '../db.js';
import { page, head, button, post, note, icon } from '../ui.js';
import { settlePayment, orderOf, onlineEnabled } from '../payments.js';
import { money } from '../format.js';

const mine = (ctx) => get('SELECT * FROM payments WHERE id = ? AND user_id = ?', ctx.params.id, ctx.user.id) ?? notFound('We couldn’t find that payment.');
const back = (p, o) => p.kind === 'food' ? `/orders/${o.code}` : '/prints';

route('GET', '/pay/:id', {}, (ctx) => {
  const p = mine(ctx), o = orderOf(p) ?? notFound();
  if (o.status !== 'unpaid') return ctx.go(back(p, o));
  if (!onlineEnabled()) return ctx.go(back(p, o), 'Online payment is switched off. Cancel this order and choose cash instead.', 'error');
  return page(ctx, 'Demo payment', html`<div class="pay">${head('Payment', { back: [back(p, o), 'Back to order'] })}
<section class="pay-demo" aria-label="Demo notice"><h2>${icon('circle-alert')}This is a demo payment</h2><p>It isn’t connected to a real payment gateway and no money will move. Don’t enter card or bank details anywhere in this demo.</p><p><b>Before going live</b>, this screen must be replaced with a proper payment integration.</p></section>
${p.status === 'failed' && note('bad', html`<p>The simulated payment failed. You can try again.</p>`)}
<section class="card stack"><div><p class="soft">${p.kind === 'food' ? 'Canteen' : 'Print'} order <span class="code">${o.code}</span></p><p class="amount">${money(p.amount)}</p></div>
${post(`/pay/${p.id}`, html`<div class="stack">${button('Simulate successful payment', { name: 'result', value: 'ok', kind: 'primary wide', ic: 'check' })}${button('Simulate failed payment', { name: 'result', value: 'fail', kind: 'wide', ic: 'x' })}</div>`)}</section></div>`);
});
route('POST', '/pay/:id', {}, (ctx) => {
  const p = mine(ctx), o = orderOf(p) ?? notFound();
  if (!onlineEnabled()) return ctx.go(back(p, o), 'Online payment is switched off.', 'error');
  if (ctx.f('result') !== 'ok') { run("UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'", p.id); return ctx.go(`/pay/${p.id}`); }
  return settlePayment(p.id) ? ctx.go(back(p, o), 'Demo payment successful. Your order is placed.') : ctx.go(back(p, o), 'That order can no longer be paid for.', 'error');
});
